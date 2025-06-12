using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using Common.Models;
using Common.Enums;
using Common.Repositories;
using Newtonsoft.Json;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Services.Level1;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;

namespace ReviewSystemFunction.Handlers
{
    /// <summary>
    /// Level 1 (Basic Recognition) review session handler
    /// Implements Level1Idea requirements: 100% accuracy goal, 5 question types, anti-repetition
    ///
    /// REFACTORING NOTE: This handler is being simplified to focus ONLY on Level 1 functionality.
    /// Level 2 and Level 3 will have their own dedicated handlers for easier maintenance and expansion.
    /// </summary>
    public class Level1ReviewSessionHandler : ILevel1ReviewSessionHandler
    {
        private readonly ILevelReviewSessionService _levelReviewSessionService;
        private readonly IQuestionGenerationService _questionGenerationService;
        private readonly IAtomRepository _atomRepository;
        private readonly IReviewSessionRepository _reviewSessionRepository;
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _questionHistoryTableName;
        private readonly string _atomsTableName;

        // Question type weights for randomization
        private readonly Dictionary<string, int> _questionTypeWeights = new Dictionary<string, int>
        {
            { "multiple_choice", 30 },
            { "true_false", 25 },
            { "fill_in_blank", 20 },
            { "flashcard", 15 },
            { "matching", 10 }
        };

        // Level1Idea compliant properties - question types supported
        private readonly List<string> _level1QuestionTypes = new List<string>
        {
            "multiple_choice",
            "true_false",
            "fill_in_blank",
            "flashcard",
            "matching"
        };

        public Level1ReviewSessionHandler(
            ILevelReviewSessionService levelReviewSessionService,
            IQuestionGenerationService questionGenerationService,
            IAtomRepository atomRepository,
            IReviewSessionRepository reviewSessionRepository,
            IAmazonDynamoDB dynamoDbClient)
        {
            _levelReviewSessionService = levelReviewSessionService ?? throw new ArgumentNullException(nameof(levelReviewSessionService));
            _questionGenerationService = questionGenerationService ?? throw new ArgumentNullException(nameof(questionGenerationService));
            _atomRepository = atomRepository ?? throw new ArgumentNullException(nameof(atomRepository));
            _reviewSessionRepository = reviewSessionRepository ?? throw new ArgumentNullException(nameof(reviewSessionRepository));
            _dynamoDbClient = dynamoDbClient ?? throw new ArgumentNullException(nameof(dynamoDbClient));

            // Get table names from environment variables
            _questionHistoryTableName = Environment.GetEnvironmentVariable("QUESTION_HISTORY_TABLE_NAME") ?? "QuestionHistory";
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"Level1ReviewSessionHandler: Processing {method} {path}");

                // Extract session ID from path if present
                var sessionId = ExtractSessionIdFromPath(path);

                return method switch
                {
                    "POST" when path == "/reviews/level1/sessions" => await HandleStartLevel1Session(request, context),
                    "GET" when !string.IsNullOrEmpty(sessionId) => await HandleGetLevel1Session(sessionId, context),
                    "POST" when path.Contains("/responses") => await HandleSubmitLevel1Response(sessionId, request, context),
                    "POST" when path.Contains("/questions/next") => await HandleGetNextQuestion(sessionId, request, context),
                    "POST" when path.Contains("/questions/regenerate") => await HandleRegenerateQuestion(sessionId, request, context),
                    "GET" when path.Contains("/analytics") => await HandleGetAnalytics(sessionId, request, context),
                    "PUT" when path.Contains("/end") => await HandleEndSession(sessionId, context),
                    _ => CreateErrorResponse(404, "Level 1 endpoint not found")
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Level1ReviewSessionHandler error: {ex}");
                return CreateErrorResponse(500, "Internal server error");
            }
        }

        public async Task<StartLevel1ReviewSessionResponse> StartLevel1SessionAsync(StartLevel1ReviewSessionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Starting Level 1 session for user: {request.UserId}");

            // Convert to level review session request
            var levelRequest = new StartLevelReviewSessionRequest
            {
                UserId = request.UserId,
                SessionType = request.SessionType,
                MaxAtoms = request.MaxAtoms,
                ShuffleOrder = request.ShuffleOrder,
                ShowHints = request.ShowHints
            };

            var levelResponse = await _levelReviewSessionService.StartLevelReviewSessionAsync(levelRequest, context);

            // Generate and save the first Level 1 question if we have a current atom
            LevelQuestionData currentQuestion = null;
            if (!string.IsNullOrEmpty(levelResponse.CurrentAtomId))
            {
                try
                {
                    context.Logger.LogInformation($"[Level1Idea] Generating initial question for atom: {levelResponse.CurrentAtomId}");

                    // Create preferences from request
                    var preferences = new Level1QuestionPreferencesRequest
                    {
                        PreferredQuestionTypes = request.PreferredQuestionTypes,
                        DisabledQuestionTypes = request.DisabledQuestionTypes,
                        ShowHints = request.ShowHints
                    };

                    // Generate the first question and save to QuestionHistory
                    var level1Question = await GetLevel1QuestionAsync(levelResponse.SessionId, levelResponse.CurrentAtomId, preferences, context);

                    // Convert Level1QuestionResponse to LevelQuestionData for compatibility
                    currentQuestion = new LevelQuestionData
                    {
                        Level = 1,
                        AtomId = level1Question.AtomId,
                        QuestionType = level1Question.QuestionType,
                        Question = level1Question.QuestionText,
                        CorrectAnswer = level1Question.CorrectAnswer,
                        Options = level1Question.Options,
                        Hint = level1Question.Hint,
                        Guidance = level1Question.Explanation,
                        Front = level1Question.Front,
                        Back = level1Question.Back,
                        Pairs = level1Question.Pairs
                    };

                    context.Logger.LogInformation($"[Level1Idea] Successfully generated and saved initial {level1Question.QuestionType} question for atom {levelResponse.CurrentAtomId}");
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[Level1Idea] Error generating initial question for atom {levelResponse.CurrentAtomId}: {ex.Message}");
                    // Fall back to the original question from levelResponse if available
                    currentQuestion = levelResponse.CurrentQuestion;
                }
            }
            else
            {
                // No current atom, use the original question from levelResponse
                currentQuestion = levelResponse.CurrentQuestion;
            }

            // Convert to Level 1 specific response
            return new StartLevel1ReviewSessionResponse
            {
                SessionId = levelResponse.SessionId,
                AtomsToReview = levelResponse.AtomsToReview,
                TotalAtoms = levelResponse.TotalAtoms,
                EstimatedTimeMinutes = levelResponse.EstimatedTimeMinutes,
                CurrentAtomId = levelResponse.CurrentAtomId,
                CurrentQuestion = currentQuestion,
                Message = levelResponse.Message,
                Progress = new Level1SessionProgress
                {
                    CompletedAtoms = 0,
                    TotalAtoms = levelResponse.TotalAtoms,
                    CurrentAtomIndex = 0,
                    CorrectAnswers = 0,
                    TotalAnswers = 0
                },
                Settings = new Level1SessionSettings
                {
                    ShowHints = request.ShowHints,
                    PreferredQuestionTypes = request.PreferredQuestionTypes,
                    DisabledQuestionTypes = request.DisabledQuestionTypes
                }
            };
        }

        public async Task<Level1QuestionResponse> GetLevel1QuestionAsync(string sessionId, string atomId, Level1QuestionPreferencesRequest preferences, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Idea] Getting enhanced Level 1 question for session: {sessionId}, atom: {atomId}");

            try
            {
                // Get atom content (from atom, not notes - per idea4.md)
                var atomContent = await GetAtomContentAsync(atomId, context);
                if (string.IsNullOrEmpty(atomContent))
                {
                    throw new InvalidOperationException($"No content found for atom {atomId}");
                }

                // Get last question type to avoid repetition (idea2.md)
                var lastQuestionType = await GetLastQuestionTypeAsync(atomId, context);
                
                // Generate NEW question for each review session (idea3.md)
                var question = await GenerateLevel1QuestionFromAtom(atomId, atomContent, lastQuestionType, preferences, context);
                
                // Save question history to prevent repetition (idea2.md)
                await SaveQuestionHistory(atomId, 1, question.QuestionType, question.QuestionText, context);
                
                context.Logger.LogInformation($"[Level1Idea] Generated {question.QuestionType} question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error generating Level 1 question: {ex}");
                throw;
            }
        }

        public async Task<SubmitLevel1ResponseResponse> SubmitLevel1ResponseAsync(string sessionId, SubmitLevel1ResponseRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Idea] Submitting Level 1 response for session: {sessionId}, atom: {request.AtomId}");

            try
            {
                // Validate inputs
                if (string.IsNullOrEmpty(sessionId))
                {
                    throw new ArgumentException("SessionId cannot be null or empty");
                }

                if (request == null)
                {
                    throw new ArgumentException("Request cannot be null");
                }

                if (string.IsNullOrEmpty(request.AtomId))
                {
                    throw new ArgumentException("AtomId cannot be null or empty");
                }

                context.Logger.LogInformation($"[Level1Idea] Validation passed. Saving response...");

                // Save the Level 1 response data using repository
                await _reviewSessionRepository.SaveLevel1ResponseAsync(sessionId, request.AtomId, request, context);

                context.Logger.LogInformation($"[Level1Idea] Response saved. Creating level request...");

                // Convert to level response request
                var levelRequest = new SubmitLevelResponseRequest
                {
                    AtomId = request.AtomId,
                    Level = 1,
                    ResponseData = new LevelResponseData
                    {
                        ResponseTimeMs = request.ResponseTimeMs,
                        UserAnswer = request.UserAnswer,
                        SelectedOption = request.SelectedOption,
                        RequestedHint = request.RequestedHint,
                        Notes = request.Notes
                    }
                };

                context.Logger.LogInformation($"[Level1Idea] Calling level review session service...");

                var levelResponse = await _levelReviewSessionService.SubmitLevelResponseAsync(sessionId, levelRequest, context);

                context.Logger.LogInformation($"[Level1Idea] Level response received. IsCorrect: {levelResponse.IsCorrect}, Score: {levelResponse.Score}");

                // Update session progress
                var currentProgress = await CalculateSessionProgress(sessionId, context);
                currentProgress.TotalAnswers++;
                if (levelResponse.IsCorrect)
                {
                    currentProgress.CorrectAnswers++;
                }
                await _reviewSessionRepository.UpdateLevel1SessionProgressAsync(sessionId, currentProgress, context);

                return new SubmitLevel1ResponseResponse
                {
                    IsCorrect = levelResponse.IsCorrect,
                    Feedback = levelResponse.Feedback,
                    Score = (int)levelResponse.Score,
                    CorrectAnswer = levelResponse.NextQuestion?.CorrectAnswer ?? "Answer not available",
                    Explanation = levelResponse.Feedback,
                    NextAction = levelResponse.NextAction?.Action ?? "continue",
                    HasNextQuestion = levelResponse.NextQuestion != null,
                    NextAtomId = levelResponse.NextQuestion?.AtomId,
                    Performance = new Level1PerformanceMetrics
                    {
                        TotalQuestions = currentProgress.TotalAnswers,
                        CorrectAnswers = currentProgress.CorrectAnswers,
                        AverageResponseTime = request.ResponseTimeMs
                    },
                    NextReviewDate = DateTime.TryParse(levelResponse.Result?.NextReviewDate, out var nextDate) ? nextDate : DateTime.UtcNow.AddDays(1),
                    ReviewInterval = CalculateReviewInterval(levelResponse.Result?.NextReviewDate),
                    Progress = currentProgress
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error submitting Level 1 response: {ex.Message}");
                context.Logger.LogError($"[Level1Idea] Stack trace: {ex.StackTrace}");
                context.Logger.LogError($"[Level1Idea] Inner exception: {ex.InnerException?.Message}");
                throw;
            }
        }

        public async Task<Level1QuestionResponse> GetNextLevel1QuestionAsync(string sessionId, NextLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Getting next Level 1 question for session: {sessionId}");

            // Get next atom from session
            var sessionStatus = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);

            if (sessionStatus == null)
            {
                return null; // Session completed
            }

            // Get the current atom ID from session
            var currentAtomId = sessionStatus.SessionId; // Use sessionId as placeholder for now
            if (string.IsNullOrEmpty(currentAtomId))
            {
                return null; // No current atom
            }

            var preferences = new Level1QuestionPreferencesRequest
            {
                PreferredQuestionTypes = new List<string> { request.PreferredQuestionType ?? "multiple_choice" }
            };

            return await GetLevel1QuestionAsync(sessionId, currentAtomId, preferences, context);
        }

        public async Task<Level1QuestionResponse> RegenerateLevel1QuestionAsync(string sessionId, RegenerateLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Regenerating Level 1 question for session: {sessionId}, atom: {request.AtomId}");

            var preferences = new Level1QuestionPreferencesRequest
            {
                PreferredQuestionTypes = request.PreferredQuestionTypes,
                DisabledQuestionTypes = new List<string> { request.AvoidQuestionType }
            };

            return await GetLevel1QuestionAsync(sessionId, request.AtomId, preferences, context);
        }

        public async Task<EndLevel1SessionResponse> EndLevel1SessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"Ending Level 1 session: {sessionId}");

            var endResponse = await _levelReviewSessionService.EndLevelReviewSessionAsync(sessionId, context);

            return new EndLevel1SessionResponse
            {
                SessionId = sessionId,
                FinalProgress = new Level1SessionProgress(),
                FinalMetrics = new Level1PerformanceMetrics(),
                Results = new List<Level1AtomResult>(),
                SessionSummary = "Level 1 session completed successfully",
                Achievements = new List<string>(),
                AreasForImprovement = new List<string>(),
                NextRecommendedSession = DateTime.UtcNow.AddDays(1),
                RecommendedAtoms = new List<string>(),
                NextLevelReadiness = "ready"
            };
        }

        public async Task<Level1SessionAnalyticsResponse> GetLevel1SessionAnalyticsAsync(string sessionId, Level1SessionAnalyticsRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Idea] Getting Level 1 analytics for session: {sessionId}");

            try
            {
                // Use repository to get comprehensive analytics
                var analytics = await _reviewSessionRepository.GetLevel1SessionAnalyticsAsync(sessionId, context);

                context.Logger.LogInformation($"[Level1Idea] Retrieved analytics for session {sessionId}");
                return analytics;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error getting analytics for session {sessionId}: {ex.Message}");

                // Return basic analytics on error
                return new Level1SessionAnalyticsResponse
                {
                    SessionId = sessionId,
                    Progress = await CalculateSessionProgress(sessionId, context),
                    Performance = new Level1PerformanceMetrics(),
                    AtomResults = new List<Level1AtomResult>(),
                    TimingAnalysis = new Dictionary<string, object>(),
                    AccuracyTrends = new Dictionary<string, object>(),
                    Insights = new List<string> { "Analytics temporarily unavailable" },
                    Recommendations = new List<string> { "Continue practicing" },
                    OverallAssessment = "Session in progress"
                };
            }
        }

        public async Task<StartLevel1ReviewSessionResponse> GetLevel1SessionStatusAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"Getting Level 1 session status: {sessionId}");

            try
            {
                var sessionStatus = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);

                if (sessionStatus == null)
                {
                    throw new KeyNotFoundException($"Session {sessionId} not found");
                }

                // Get current progress
                var progress = await CalculateSessionProgress(sessionId, context);

                return new StartLevel1ReviewSessionResponse
                {
                    SessionId = sessionId,
                    AtomsToReview = new List<AtomForLevelReview>(), // Will be populated from session data
                    TotalAtoms = sessionStatus.TotalAtoms,
                    CurrentAtomId = "", // Will be determined from current progress
                    EstimatedTimeMinutes = sessionStatus.TotalAtoms * 6, // 6 minutes per atom estimate
                    Message = $"Session in progress: {sessionStatus.CompletedAtoms}/{sessionStatus.TotalAtoms} atoms completed",
                    Progress = new Level1SessionProgress
                    {
                        CurrentAtomIndex = progress.CurrentAtomIndex,
                        TotalAtoms = sessionStatus.TotalAtoms,
                        CompletedAtoms = sessionStatus.CompletedAtoms,
                        CorrectAnswers = progress.CorrectAnswers,
                        TotalAnswers = progress.TotalAnswers,

                    },
                    Settings = new Level1SessionSettings
                    {
                        ShowHints = sessionStatus.SessionSettings?.ShowHints ?? true,
                        AllowQuestionRegeneration = true,
                        AvoidRepeatingQuestionTypes = true,
                        PreferredQuestionTypes = new List<string> { "multiple_choice", "true_false" },
                        DisabledQuestionTypes = new List<string>(),
                        MaxAttemptsPerAtom = 3,
                        TimeoutPerQuestionMs = 120000,
                        AutoProgressOnCorrect = true,
                        ShowExplanations = true
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 1 session status for {sessionId}: {ex.Message}");
                throw;
            }
        }

        // Helper methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartLevel1Session(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var startRequest = JsonHelper.Deserialize<StartLevel1ReviewSessionRequest>(request.Body);

            // Extract user ID from JWT token
            var userId = ExtractUserIdFromJwt(request, context);
            if (string.IsNullOrEmpty(userId))
            {
                context.Logger.LogError("Unable to extract user ID from request");
                return CreateErrorResponse(401, "Authentication required");
            }

            // Set the user ID in the request
            startRequest.UserId = userId;

            var response = await StartLevel1SessionAsync(startRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel1Session(string sessionId, ILambdaContext context)
        {
            var response = await GetLevel1SessionStatusAsync(sessionId, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel1Response(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] HandleSubmitLevel1Response - SessionId: {sessionId}");
                context.Logger.LogInformation($"[Level1Idea] Request Body: {request.Body}");

                if (string.IsNullOrEmpty(sessionId))
                {
                    context.Logger.LogError("[Level1Idea] SessionId is null or empty");
                    return CreateErrorResponse(400, "Session ID is required");
                }

                if (string.IsNullOrEmpty(request.Body))
                {
                    context.Logger.LogError("[Level1Idea] Request body is null or empty");
                    return CreateErrorResponse(400, "Request body is required");
                }

                var submitRequest = JsonHelper.Deserialize<SubmitLevel1ResponseRequest>(request.Body);

                if (submitRequest == null)
                {
                    context.Logger.LogError("[Level1Idea] Failed to deserialize request body");
                    return CreateErrorResponse(400, "Invalid request format");
                }

                context.Logger.LogInformation($"[Level1Idea] Deserialized request - AtomId: {submitRequest.AtomId}, UserAnswer: {submitRequest.UserAnswer}");

                var response = await SubmitLevel1ResponseAsync(sessionId, submitRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error in HandleSubmitLevel1Response: {ex.Message}");
                context.Logger.LogError($"[Level1Idea] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextQuestion(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var nextRequest = JsonHelper.Deserialize<NextLevel1QuestionRequest>(request.Body);
            var response = await GetNextLevel1QuestionAsync(sessionId, nextRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateQuestion(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var regenRequest = JsonHelper.Deserialize<RegenerateLevel1QuestionRequest>(request.Body);
            var response = await RegenerateLevel1QuestionAsync(sessionId, regenRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAnalytics(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var analyticsRequest = JsonHelper.Deserialize<Level1SessionAnalyticsRequest>(request.Body);
            var response = await GetLevel1SessionAnalyticsAsync(sessionId, analyticsRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndSession(string sessionId, ILambdaContext context)
        {
            var response = await EndLevel1SessionAsync(sessionId, context);
            return CreateSuccessResponse(response);
        }

        private string ExtractSessionIdFromPath(string path)
        {
            // Extract session ID from paths like "/reviews/level1/sessions/{sessionId}"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (segments.Length >= 4 && segments[0] == "reviews" && segments[1] == "level1" && segments[2] == "sessions")
            {
                return segments[3];
            }
            return null;
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*"
                },
                Body = JsonHelper.Serialize(new { Success = true, Data = data, Timestamp = DateTime.UtcNow })
            };
        }

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*"
                },
                Body = JsonHelper.Serialize(new { Success = false, Error = message, Timestamp = DateTime.UtcNow })
            };
        }

        // Enhanced Level1Idea question generation methods

        /// <summary>
        /// Generate Level 1 question from atom content with variety and anti-repetition (Level1Idea compliant)
        /// </summary>
        private async Task<Level1QuestionResponse> GenerateLevel1QuestionFromAtom(string atomId, string atomContent, string lastQuestionType, Level1QuestionPreferencesRequest preferences, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Generating Level 1 question for atom {atomId} using QuestionGenerationService");

                // Try to call the Python-based QuestionGenerationService (idea3.md & idea4.md)
                if (_questionGenerationService != null)
                {
                    var generatedQuestion = await _questionGenerationService.GenerateLevel1QuestionAsync(
                        atomId,
                        atomContent,
                        lastQuestionType,
                        context);

                    // Convert GeneratedQuestionData to Level1QuestionResponse
                    var level1Question = ConvertToLevel1QuestionResponse(generatedQuestion, context);

                    context.Logger.LogInformation($"[Level1Idea] Generated {generatedQuestion.QuestionType} question with variety for atom {atomId}");
                    return level1Question;
                }
                else
                {
                    context.Logger.LogWarning($"[Level1Idea] QuestionGenerationService not available, using local generation");
                    return await GenerateLocalLevel1Question(atomId, atomContent, lastQuestionType, preferences, context);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error calling QuestionGenerationService: {ex}");

                // Fallback to local generation if service fails
                context.Logger.LogInformation($"[Level1Idea] Falling back to local question generation for atom {atomId}");
                return await GenerateLocalLevel1Question(atomId, atomContent, lastQuestionType, preferences, context);
            }
        }

        /// <summary>
        /// Convert GeneratedQuestionData to Level1QuestionResponse
        /// </summary>
        private Level1QuestionResponse ConvertToLevel1QuestionResponse(GeneratedQuestionData generatedQuestion, ILambdaContext context)
        {
            try
            {
                var response = new Level1QuestionResponse
                {
                    AtomId = generatedQuestion.AtomId,
                    QuestionType = generatedQuestion.QuestionType,
                    QuestionText = generatedQuestion.Text,
                    CorrectAnswer = generatedQuestion.CorrectAnswer,
                    Options = generatedQuestion.Options ?? new List<string>(),
                    Explanation = $"🎯 {(string.IsNullOrEmpty(generatedQuestion.Guidance) ? "Great job!" : generatedQuestion.Guidance)}",
                    Hint = generatedQuestion.Hint ?? "Think about the key concepts in the content."
                };

                // Handle flashcard-specific fields
                if (generatedQuestion.QuestionType == "flashcard")
                {
                    response.Front = generatedQuestion.Front ?? generatedQuestion.Text;
                    response.Back = generatedQuestion.Back ?? generatedQuestion.CorrectAnswer;
                    response.QuestionText = response.Front;
                    response.CorrectAnswer = response.Back;
                }

                // Handle matching-specific fields
                if (generatedQuestion.QuestionType == "matching" && generatedQuestion.Pairs?.Any() == true)
                {
                    var pairs = new Dictionary<string, string>();
                    foreach (var pair in generatedQuestion.Pairs)
                    {
                        pairs[pair.Term] = pair.Description;
                    }
                    response.CorrectAnswer = JsonConvert.SerializeObject(pairs);
                    response.Options = generatedQuestion.Pairs.Select(p => p.Term).Concat(generatedQuestion.Pairs.Select(p => p.Description)).ToList();

                    // Convert pairs to response format
                    response.Pairs = generatedQuestion.Pairs.Select(p => new Common.Responses.QuestionPair
                    {
                        Term = p.Term,
                        Description = p.Description
                    }).ToList();
                }

                return response;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error converting GeneratedQuestionData: {ex.Message}");
                // Return a basic fallback question
                return GenerateBasicFallbackQuestion(generatedQuestion?.AtomId ?? "unknown", "Default content");
            }
        }

        /// <summary>
        /// Fallback local question generation when service fails - uses generic content-based approach
        /// </summary>
        private async Task<Level1QuestionResponse> GenerateLocalLevel1Question(string atomId, string atomContent, string lastQuestionType, Level1QuestionPreferencesRequest preferences, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Generating fallback question for atom {atomId}");

                // Extract keywords from atom content using generic patterns
                var keywords = ExtractKeywordsFromContent(atomContent);

                // Select question type avoiding repetition (idea2.md)
                var questionType = SelectQuestionTypeAvoidingRepetition(lastQuestionType, preferences?.PreferredQuestionTypes);

                // Generate basic question based on content analysis
                var question = questionType switch
                {
                    "multiple_choice" => GenerateGenericMultipleChoice(atomId, atomContent, keywords),
                    "true_false" => GenerateGenericTrueFalse(atomId, atomContent, keywords),
                    "fill_in_blank" => GenerateGenericFillInBlank(atomId, atomContent, keywords),
                    "flashcard" => GenerateGenericFlashcard(atomId, atomContent, keywords),
                    "matching" => GenerateGenericMatching(atomId, atomContent, keywords),
                    _ => GenerateGenericMultipleChoice(atomId, atomContent, keywords) // Default fallback
                };

                context.Logger.LogInformation($"[Level1Idea] Generated fallback {questionType} question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error in fallback question generation: {ex}");
                return GenerateBasicFallbackQuestion(atomId, atomContent);
            }
        }

        /// <summary>
        /// Select question type avoiding repetition (idea2.md)
        /// </summary>
        private string SelectQuestionTypeAvoidingRepetition(string lastQuestionType, List<string> preferredTypes)
        {
            var availableTypes = _level1QuestionTypes.ToList();
            
            // Apply preferences if specified
            if (preferredTypes?.Any() == true)
            {
                availableTypes = availableTypes.Intersect(preferredTypes).ToList();
                if (!availableTypes.Any())
                    availableTypes = _level1QuestionTypes.ToList(); // Fallback
            }
            
            // Remove last used type to avoid repetition (key Level1Idea requirement)
            if (!string.IsNullOrEmpty(lastQuestionType) && availableTypes.Contains(lastQuestionType))
            {
                availableTypes.Remove(lastQuestionType);
                if (!availableTypes.Any())
                    availableTypes = _level1QuestionTypes.ToList(); // Fallback if only one type
            }
            
            // Random selection from available types
            var random = new Random();
            return availableTypes[random.Next(availableTypes.Count)];
        }
        
        /// <summary>
        /// Extract keywords from atom content using generic patterns (profession-agnostic)
        /// </summary>
        private List<string> ExtractKeywordsFromContent(string content)
        {
            var keywords = new List<string>();

            try
            {
                // Extract terms in backticks (common for technical terms across professions)
                var backtickPattern = @"`([^`]+)`";
                var backtickMatches = System.Text.RegularExpressions.Regex.Matches(content, backtickPattern);
                foreach (System.Text.RegularExpressions.Match match in backtickMatches)
                {
                    keywords.Add(match.Groups[1].Value);
                }

                // Extract quoted terms (definitions, specific terms)
                var quotedPattern = @"[""']([^""']+)[""']";
                var quotedMatches = System.Text.RegularExpressions.Regex.Matches(content, quotedPattern);
                foreach (System.Text.RegularExpressions.Match match in quotedMatches)
                {
                    keywords.Add(match.Groups[1].Value);
                }

                // Extract capitalized terms (proper nouns, specific concepts)
                var capitalizedPattern = @"\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b";
                var capitalizedMatches = System.Text.RegularExpressions.Regex.Matches(content, capitalizedPattern);
                foreach (System.Text.RegularExpressions.Match match in capitalizedMatches)
                {
                    keywords.Add(match.Value);
                }

                // Extract terms that appear to be definitions (X is Y pattern)
                var definitionPattern = @"(\w+(?:\s+\w+)*)\s+(?:is|are|refers to|means|involves)\s+";
                var definitionMatches = System.Text.RegularExpressions.Regex.Matches(content, definitionPattern, System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                foreach (System.Text.RegularExpressions.Match match in definitionMatches)
                {
                    keywords.Add(match.Groups[1].Value);
                }

                // Clean and filter keywords
                var cleanedKeywords = new List<string>();
                foreach (var keyword in keywords)
                {
                    var cleaned = keyword.Trim();
                    if (cleaned.Length > 2 && cleaned.Length < 50) // Reasonable length
                    {
                        cleanedKeywords.Add(cleaned);
                    }
                }

                return cleanedKeywords.Distinct().ToList();
            }
            catch (Exception)
            {
                // If regex fails, return simple word extraction
                return content.Split(new[] { ' ', '\t', '\n', '\r', '.', ',', ';', ':', '!', '?' }, StringSplitOptions.RemoveEmptyEntries)
                    .Where(word => word.Length > 3 && word.Length < 30)
                    .Take(5)
                    .ToList();
            }
        }
        
        /// <summary>
        /// Extract main keyword from content using generic patterns
        /// </summary>
        private string ExtractMainKeyword(string content, List<string> keywords)
        {
            // Use the first extracted keyword if available
            if (keywords?.Any() == true)
            {
                return keywords.First();
            }

            // Fallback: extract first significant word from content
            var words = content.Split(new[] { ' ', '\t', '\n', '\r', '.', ',', ';', ':', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
            var significantWord = words.FirstOrDefault(w => w.Length > 3 && !IsCommonWord(w));

            return significantWord ?? "concept";
        }

        /// <summary>
        /// Check if a word is a common word that shouldn't be used as a main keyword
        /// </summary>
        private bool IsCommonWord(string word)
        {
            var commonWords = new[] { "the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her", "was", "one", "our", "out", "day", "get", "has", "him", "his", "how", "its", "may", "new", "now", "old", "see", "two", "who", "boy", "did", "man", "men", "put", "say", "she", "too", "use" };
            return commonWords.Contains(word.ToLower());
        }

        /// <summary>
        /// Generate generic distractors for multiple choice questions based on content analysis
        /// </summary>
        private List<string> GenerateGenericDistractors(string content, List<string> keywords, string correctAnswer, int count)
        {
            var distractors = new List<string>();

            try
            {
                // Use other keywords as distractors if available
                if (keywords?.Any() == true)
                {
                    var otherKeywords = keywords.Where(k => k != correctAnswer).Take(count).ToList();
                    distractors.AddRange(otherKeywords);
                }

                // Add generic distractors if we need more
                while (distractors.Count < count)
                {
                    var genericDistractors = new[]
                    {
                        "Alternative concept",
                        "Different approach",
                        "Unrelated topic",
                        "Secondary idea",
                        "Opposite principle",
                        "Similar concept",
                        "Related method",
                        "Different technique"
                    };

                    var availableDistractors = genericDistractors.Where(d => !distractors.Contains(d) && d != correctAnswer).ToList();
                    if (availableDistractors.Any())
                    {
                        var random = new Random();
                        distractors.Add(availableDistractors[random.Next(availableDistractors.Count)]);
                    }
                    else
                    {
                        break; // Avoid infinite loop
                    }
                }

                return distractors.Take(count).ToList();
            }
            catch (Exception)
            {
                // Fallback to simple generic distractors
                return new List<string> { "Alternative option", "Different choice", "Other concept" }.Take(count).ToList();
            }
        }
        private async Task<string> GetAtomContentAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Getting content for atom: {atomId}");

                // Use AtomRepository to get atom data (idea4.md - use atom content for Level 1)
                var atom = await _atomRepository.GetByIdAsync(atomId);

                if (atom != null && !string.IsNullOrEmpty(atom.Content))
                {
                    context.Logger.LogInformation($"[Level1Idea] Retrieved atom content: {atom.Content.Length} characters");
                    return atom.Content;
                }

                context.Logger.LogWarning($"[Level1Idea] Atom {atomId} not found or has no content");
                return "Default learning content for question generation";
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error getting atom content for {atomId}: {ex.Message}");
                return "Default learning content for question generation";
            }
        }

        private async Task<string> GetLastQuestionTypeAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Getting last question type for atom: {atomId}");

                // Use repository to get the last question type for this atom at Level 1 (idea2.md)
                var lastQuestionType = await _reviewSessionRepository.GetLastQuestionTypeAsync(atomId, 1, context);

                if (!string.IsNullOrEmpty(lastQuestionType))
                {
                    context.Logger.LogInformation($"[Level1Idea] Found last question type for atom {atomId}: {lastQuestionType}");
                    return lastQuestionType;
                }

                context.Logger.LogInformation($"[Level1Idea] No question history found for atom {atomId}");
                return null; // No previous questions, allow any type
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error getting last question type for {atomId}: {ex.Message}");
                return null; // Return null on error to allow any question type
            }
        }

        private string CalculateReviewInterval(string nextReviewDate)
        {
            if (DateTime.TryParse(nextReviewDate, out var nextDate))
            {
                var interval = nextDate - DateTime.UtcNow;
                if (interval.TotalDays >= 1)
                    return $"{(int)interval.TotalDays} day(s)";
                else if (interval.TotalHours >= 1)
                    return $"{(int)interval.TotalHours} hour(s)";
                else
                    return "Less than 1 hour";
            }
            return "1 day";
        }

        private string ExtractUserIdFromJwt(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Extracting user ID from JWT token");

                if (request.Headers?.ContainsKey("authorization") == true)
                {
                    var authHeader = request.Headers["authorization"];
                    if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                    {
                        var token = authHeader.Substring(7);
                        var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";

                        var principal = JwtHelper.ValidateToken(token, jwtSecret);
                        if (principal != null)
                        {
                            // Try multiple claim types in order of preference (userId first for easier extraction)
                            var possibleUserIdClaims = new[]
                            {
                                "userId", // Added to JwtHelper for easier extraction
                                "sub",
                                "nameid",
                                System.Security.Claims.ClaimTypes.NameIdentifier,
                                "Email",
                                "email",
                                System.Security.Claims.ClaimTypes.Email,
                                "user_id",
                                "id",
                                "username",
                                "cognito_username"
                            };

                            foreach (var claimType in possibleUserIdClaims)
                            {
                                var claim = principal.Claims.FirstOrDefault(c => c.Type == claimType);
                                if (claim != null && !string.IsNullOrEmpty(claim.Value))
                                {
                                    context.Logger.LogInformation($"Using user ID from claim '{claimType}': {claim.Value}");
                                    return claim.Value;
                                }
                            }

                            context.Logger.LogWarning("No valid user ID claim found in JWT");
                        }
                        else
                        {
                            context.Logger.LogWarning("JWT validation failed");
                        }
                    }
                }

                // Check for custom user header (fallback)
                if (request.Headers?.ContainsKey("x-user-id") == true)
                {
                    context.Logger.LogInformation($"Found x-user-id header: {request.Headers["x-user-id"]}");
                    return request.Headers["x-user-id"];
                }

                // Default fallback for development/testing
                var fallbackUserId = "user-123"; // Use the test user ID from the JWT token
                context.Logger.LogInformation($"No authentication found, using fallback: {fallbackUserId}");
                return fallbackUserId;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error extracting user ID from JWT: {ex.Message}");
                // Use fallback on error
                var fallbackUserId = "user-123";
                context.Logger.LogInformation($"Using fallback userId: {fallbackUserId}");
                return fallbackUserId;
            }
        }

        private async Task<Level1SessionProgress> CalculateSessionProgress(string sessionId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Calculating session progress for session: {sessionId}");

                // First try to get progress from repository
                var progress = await _reviewSessionRepository.GetLevel1SessionProgressAsync(sessionId, context);

                // If no progress found in repository, try to get from level review session service
                if (progress.TotalAtoms == 0)
                {
                    var sessionResponse = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);
                    if (sessionResponse != null)
                    {
                        // Extract session data from the response and update progress
                        progress = new Level1SessionProgress
                        {
                            CurrentAtomIndex = 0, // Default value since GetSessionResponse doesn't have this
                            TotalAtoms = sessionResponse.TotalAtoms,
                            CompletedAtoms = sessionResponse.CompletedAtoms,
                            CorrectAnswers = 0, // Default value since GetSessionResponse doesn't have this
                            TotalAnswers = 0 // Default value since GetSessionResponse doesn't have this
                        };

                        // Save the progress to repository for future use
                        await _reviewSessionRepository.UpdateLevel1SessionProgressAsync(sessionId, progress, context);
                    }
                }

                return progress;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Error calculating session progress: {ex.Message}");

                // Return default progress if error occurred
                return new Level1SessionProgress
                {
                    CurrentAtomIndex = 0,
                    TotalAtoms = 1,
                    CompletedAtoms = 0,
                    CorrectAnswers = 0,
                    TotalAnswers = 0
                };
            }
        }

        // Generic question generation methods (profession-agnostic)

        /// <summary>
        /// Generate generic multiple choice question based on content analysis
        /// </summary>
        private Level1QuestionResponse GenerateGenericMultipleChoice(string atomId, string atomContent, List<string> keywords)
        {
            var mainKeyword = ExtractMainKeyword(atomContent, keywords);

            // Create generic question templates
            var questionTemplates = new[]
            {
                $"What is the main concept related to {mainKeyword}?",
                $"Which term best describes {mainKeyword}?",
                $"What is the primary focus of this content about {mainKeyword}?",
                $"Which concept is most closely associated with {mainKeyword}?",
                $"What is the key idea involving {mainKeyword}?"
            };

            var random = new Random();
            var question = questionTemplates[random.Next(questionTemplates.Length)];
            var correctAnswer = mainKeyword;

            // Generate generic distractors based on content analysis
            var distractors = GenerateGenericDistractors(atomContent, keywords, correctAnswer, 3);

            var options = new List<string> { correctAnswer };
            options.AddRange(distractors);
            options = options.OrderBy(x => Guid.NewGuid()).ToList();

            return new Level1QuestionResponse
            {
                QuestionType = "multiple_choice",
                QuestionText = question,
                CorrectAnswer = correctAnswer,
                Options = options,
                Explanation = $"🎯 Correct! {correctAnswer} is the key concept in this content.",
                Hint = "Look for the main concept or term mentioned in the content 💡"
            };
        }
        
        /// <summary>
        /// Generate generic true/false question based on content analysis
        /// </summary>
        private Level1QuestionResponse GenerateGenericTrueFalse(string atomId, string atomContent, List<string> keywords)
        {
            var mainKeyword = ExtractMainKeyword(atomContent, keywords);
            var random = new Random();
            var isTrue = random.Next(2) == 0;

            string statement;
            if (isTrue)
            {
                // Create true statements based on content
                var trueTemplates = new[]
                {
                    $"{mainKeyword} is an important concept in this context",
                    $"This content describes {mainKeyword} and its applications",
                    $"Understanding {mainKeyword} is relevant to this topic",
                    $"{mainKeyword} is a key element discussed in this material",
                    $"The content focuses on explaining {mainKeyword}"
                };
                statement = trueTemplates[random.Next(trueTemplates.Length)];
            }
            else
            {
                // Create false statements
                var falseTemplates = new[]
                {
                    $"{mainKeyword} is not mentioned in this content",
                    $"This content is unrelated to {mainKeyword}",
                    $"{mainKeyword} contradicts the main ideas presented",
                    $"The content argues against using {mainKeyword}",
                    $"{mainKeyword} is considered outdated according to this material"
                };
                statement = falseTemplates[random.Next(falseTemplates.Length)];
            }

            return new Level1QuestionResponse
            {
                QuestionType = "true_false",
                QuestionText = statement,
                CorrectAnswer = isTrue.ToString().ToLower(),
                Options = new List<string> { "True", "False" },
                Explanation = isTrue ?
                    $"✅ Correct! The content does discuss {mainKeyword}." :
                    $"❌ False! The statement doesn't accurately reflect the content about {mainKeyword}.",
                Hint = "Consider what the content actually states about this concept 💡"
            };
        }
        
        /// <summary>
        /// Generate generic fill-in-blank question based on content analysis
        /// </summary>
        private Level1QuestionResponse GenerateGenericFillInBlank(string atomId, string atomContent, List<string> keywords)
        {
            var mainKeyword = ExtractMainKeyword(atomContent, keywords);

            var templates = new[]
            {
                $"The main concept discussed in this content is ______.",
                $"This material focuses on explaining ______.",
                $"The key term that best describes this topic is ______.",
                $"According to this content, ______ is an important concept.",
                $"The primary subject of this material is ______."
            };

            var random = new Random();
            var template = templates[random.Next(templates.Length)];

            // Generate options including the correct answer
            var distractors = GenerateGenericDistractors(atomContent, keywords, mainKeyword, 2);
            var options = new List<string> { mainKeyword };
            options.AddRange(distractors);
            options = options.OrderBy(x => Guid.NewGuid()).ToList();

            return new Level1QuestionResponse
            {
                QuestionType = "fill_in_blank",
                QuestionText = template,
                CorrectAnswer = mainKeyword,
                Options = options,
                Explanation = $"🎯 Perfect! {mainKeyword} is the key concept discussed in this content.",
                Hint = "Look for the main term or concept that the content focuses on 🤔"
            };
        }
        
        /// <summary>
        /// Generate generic flashcard question based on content analysis
        /// </summary>
        private Level1QuestionResponse GenerateGenericFlashcard(string atomId, string atomContent, List<string> keywords)
        {
            var mainKeyword = ExtractMainKeyword(atomContent, keywords);

            var frontTemplates = new[]
            {
                $"What is {mainKeyword}?",
                $"Define {mainKeyword} in this context.",
                $"Explain the concept of {mainKeyword}.",
                $"What does {mainKeyword} refer to?",
                $"Describe {mainKeyword} as discussed in this content."
            };

            var random = new Random();
            var front = frontTemplates[random.Next(frontTemplates.Length)];

            // Use a portion of the content as the back, or create a simple definition
            var back = atomContent.Length > 100 ?
                atomContent.Substring(0, 100) + "..." :
                atomContent;

            return new Level1QuestionResponse
            {
                QuestionType = "flashcard",
                QuestionText = front,
                CorrectAnswer = back,
                Options = new List<string>(), // No options for flashcards
                Explanation = $"💡 Remember: {mainKeyword} is a key concept in this material!",
                Hint = "Click to reveal the answer 👆"
            };
        }
        
        /// <summary>
        /// Generate generic matching question based on content analysis
        /// </summary>
        private Level1QuestionResponse GenerateGenericMatching(string atomId, string atomContent, List<string> keywords)
        {
            var mainKeyword = ExtractMainKeyword(atomContent, keywords);

            // Create pairs based on available keywords or generic concepts
            var pairs = new Dictionary<string, string>();

            if (keywords?.Count >= 2)
            {
                // Use actual keywords from content
                for (int i = 0; i < Math.Min(keywords.Count, 3); i++)
                {
                    pairs[keywords[i]] = $"Concept related to {keywords[i]}";
                }
            }
            else
            {
                // Fallback to generic pairs
                pairs[mainKeyword] = "Main concept in this content";
                pairs["Alternative concept"] = "Secondary idea";
                pairs["Related term"] = "Supporting concept";
            }

            var shuffledKeys = pairs.Keys.ToList();
            var shuffledValues = pairs.Values.OrderBy(x => Guid.NewGuid()).ToList();

            return new Level1QuestionResponse
            {
                QuestionType = "matching",
                QuestionText = "Match each concept with its description:",
                CorrectAnswer = JsonConvert.SerializeObject(pairs),
                Options = shuffledKeys.Concat(shuffledValues).ToList(),
                Explanation = $"🎯 Great matching! {mainKeyword} is the main concept, while others are related ideas.",
                Hint = "Think about how each concept relates to the content 🤔"
            };
        }
        
        /// <summary>
        /// Generate basic fallback question when all else fails
        /// </summary>
        private Level1QuestionResponse GenerateBasicFallbackQuestion(string atomId, string atomContent)
        {
            return new Level1QuestionResponse
            {
                AtomId = atomId,
                QuestionType = "multiple_choice",
                QuestionText = "What is the main topic of this content?",
                CorrectAnswer = "The primary concept explained",
                Options = new List<string> { "The primary concept explained", "A secondary topic", "An unrelated subject", "None of the above" },
                Explanation = "🎯 Correct! This content focuses on explaining the primary concept.",
                Hint = "Look for the main idea or concept in the content 💡"
            };
        }
        
        /// <summary>
        /// Save question history for anti-repetition tracking (Level1Idea)
        /// </summary>
        private async Task SaveQuestionHistory(string atomId, int level, string questionType, string questionText, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Saving question history: {questionType} for atom {atomId}");

                var timestamp = DateTime.UtcNow;
                var historyId = $"{atomId}#{level}#{timestamp:yyyyMMddHHmmss}";

                // Create question history object (idea2.md)
                var questionHistory = new QuestionHistory
                {
                    AtomId = atomId,
                    HistoryId = historyId,
                    Level = level,
                    QuestionType = questionType,
                    QuestionText = questionText,
                    Timestamp = timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                    SessionDate = timestamp.ToString("yyyy-MM-dd"),
                    TTL = ((DateTimeOffset)timestamp.AddDays(30)).ToUnixTimeSeconds() // Keep for 30 days
                };

                // Save using repository
                await _reviewSessionRepository.SaveQuestionHistoryAsync(questionHistory, context);

                context.Logger.LogInformation($"[Level1Idea] Successfully saved question history: {questionType} for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Failed to save question history: {ex.Message}");
                // Continue execution - history tracking is not critical for core functionality
            }
        }

        /// <summary>
        /// Get question history for anti-repetition (Level1Idea)
        /// </summary>
        private async Task<List<string>> GetQuestionHistoryAsync(string atomId, int level, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Idea] Getting question history for atom {atomId}, level {level}");

                // Use repository to get recent question types for this atom and level (idea2.md)
                var questionTypes = await _reviewSessionRepository.GetRecentQuestionTypesAsync(atomId, level, 5, context);

                context.Logger.LogInformation($"[Level1Idea] Found {questionTypes.Count} recent question types for atom {atomId}");
                return questionTypes;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Idea] Failed to get question history: {ex.Message}");
                return new List<string>(); // Return empty list on error
            }
        }
        
        /// <summary>
        /// Generate Level1Idea compliant feedback with emojis and encouragement
        /// </summary>
        private string GenerateLevel1Feedback(bool isCorrect, string correctAnswer, string questionType)
        {
            var random = new Random();
            
            if (isCorrect)
            {
                var positiveMessages = new[]
                {
                    "🎯 Excellent! You've got it!",
                    "✅ Perfect! Well done!",
                    "🌟 Outstanding! You're learning fast!",
                    "👏 Brilliant! Keep it up!",
                    "🚀 Amazing! You're on fire!",
                    "🎉 Fantastic! You nailed it!",
                    "💪 Strong work! You're getting the hang of this!"
                };
                return positiveMessages[random.Next(positiveMessages.Length)];
            }
            else
            {
                var encouragingMessages = new[]
                {
                    $"❌ Not quite! The answer is: {correctAnswer}. You'll get it next time! 💪",
                    $"🤔 Close! The correct answer is: {correctAnswer}. Keep practicing!",
                    $"📚 Learning opportunity! It's: {correctAnswer}. You're improving!",
                    $"💡 Almost there! The answer is: {correctAnswer}. Try again!",
                    $"🎯 Good effort! The right answer is: {correctAnswer}. You're learning!",
                    $"🚀 Don't worry! It's: {correctAnswer}. Every mistake is progress!"
                };
                return encouragingMessages[random.Next(encouragingMessages.Length)];
            }
        }
    }
}
