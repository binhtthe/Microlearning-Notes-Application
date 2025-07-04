using Common.Requests;
using Common.Responses;
using Common.Models;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
using System.Text;
using System.Net.Http;
using Common.Helpers;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Implementation of Level 3 (Application) review session service
    /// Integrates with the daily session system and uses RAG-based question generation
    /// </summary>
    public class Level3ReviewSessionService : ILevel3ReviewSessionService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly ILevel3QuestionGenerationService _level3QuestionGenerationService;
        private readonly ILevel3EvaluationService _level3EvaluationService;
        private readonly IRAGContextService _ragContextService;
        private readonly string _atomsTableName;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _level3ResponsesTableName;

        public Level3ReviewSessionService(
            IAmazonDynamoDB dynamoDbClient,
            ILevel3QuestionGenerationService level3QuestionGenerationService,
            ILevel3EvaluationService level3EvaluationService,
            IRAGContextService ragContextService)
        {
            _dynamoDbClient = dynamoDbClient;
            _level3QuestionGenerationService = level3QuestionGenerationService;
            _level3EvaluationService = level3EvaluationService;
            _ragContextService = ragContextService;

            // Get table names from environment variables
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _level3ResponsesTableName = Environment.GetEnvironmentVariable("LEVEL3_RESPONSES_TABLE_NAME") ?? "Level3Responses";
        }

        public async Task<StartLevel3ReviewSessionResponse> StartLevel3SessionAsync(
            StartLevel3ReviewSessionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3] Starting Level 3 session for user: {request.UserId}");

            try
            {
                // Check if there's already an active session for today
                var existingSession = await GetTodaysLevel3SessionAsync(request.UserId, context);
                if (existingSession != null)
                {
                    context.Logger.LogInformation($"[Level3] Found existing session for today: {existingSession.SessionId}");
                    return await GetLevel3SessionStatusAsync(request.UserId, context);
                }

                // Get atoms ready for Level 3 review
                var atomsForReview = await GetAtomsForLevel3ReviewAsync(request.UserId, request.MaxAtoms, context);
                
                if (!atomsForReview.Any())
                {
                    context.Logger.LogInformation($"[Level3] No atoms ready for Level 3 review for user: {request.UserId}");
                    return new StartLevel3ReviewSessionResponse
                    {
                        SessionId = "",
                        AtomsToReview = new List<AtomForLevel3Review>(),
                        TotalAtoms = 0,
                        EstimatedTimeMinutes = 0,
                        Message = "No atoms are currently ready for Level 3 review. Complete Level 2 reviews to unlock Level 3.",
                        Progress = new Level3SessionProgress(),
                        Settings = new Level3SessionSettings()
                    };
                }

                // Create new session
                var sessionId = Guid.NewGuid().ToString();
                var session = new Level3ReviewSession
                {
                    SessionId = sessionId,
                    UserId = request.UserId,
                    SessionType = request.SessionType,
                    Status = "active",
                    CreatedAt = DateTime.UtcNow,
                    AtomsToReview = atomsForReview.Select(a => a.AtomId).ToList(),
                    TotalAtoms = atomsForReview.Count,
                    CurrentAtomIndex = 0,
                    CompletedAtoms = 0,
                    Settings = new Level3SessionSettings
                    {
                        ShowHints = request.ShowHints,
                        UseRAGContext = request.UseRAGContext,
                        PreferredQuestionType = request.PreferredQuestionType,
                        DisabledQuestionTypes = request.DisabledQuestionTypes,
                        MaxCharacters = 2000,
                        MinWords = 100,
                        UseAIEvaluation = true
                    }
                };

                // Save session
                await SaveLevel3SessionAsync(session, context);

                // Generate first question
                var firstAtom = atomsForReview.First();
                var currentQuestion = await GenerateLevel3QuestionAsync(firstAtom, session.Settings, request.UserId, context);

                context.Logger.LogInformation($"[Level3] Created new Level 3 session {sessionId} with {atomsForReview.Count} atoms");

                return new StartLevel3ReviewSessionResponse
                {
                    SessionId = sessionId,
                    AtomsToReview = atomsForReview,
                    TotalAtoms = atomsForReview.Count,
                    EstimatedTimeMinutes = atomsForReview.Count * 20, // 20 minutes per atom for Level 3
                    CurrentAtomId = firstAtom.AtomId,
                    CurrentQuestion = currentQuestion,
                    Message = $"Level 3 review session started with {atomsForReview.Count} atoms",
                    Progress = new Level3SessionProgress
                    {
                        TotalAtoms = atomsForReview.Count,
                        CompletedAtoms = 0
                    },
                    Settings = session.Settings
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error starting Level 3 session: {ex.Message}");
                throw;
            }
        }

        public async Task<SubmitLevel3ResponseResponse> SubmitLevel3ResponseAsync(
            SubmitLevel3ResponseRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3] Submitting Level 3 response for atom: {request.AtomId}");

            try
            {
                // SINGLE-ATTEMPT ENFORCEMENT: Check if atom is already completed for Level 3
                var atom = await GetAtomForLevel3ReviewAsync(request.AtomId, context);
                if (atom != null && atom.Level3Status == "completed")
                {
                    context.Logger.LogWarning($"[Level3] Attempt to submit response for already completed atom: {request.AtomId}");
                    throw new InvalidOperationException($"Atom {request.AtomId} has already been completed for Level 3. Level 3 allows only one attempt per atom.");
                }

                // Get unified session and validate (Level 3 uses unified sessions)
                var unifiedSession = await GetUnifiedSessionFromDbAsync(request.SessionId, context);
                if (unifiedSession == null)
                {
                    throw new ArgumentException($"Session {request.SessionId} not found");
                }

                // Extract userId from unified session
                var userId = unifiedSession.UserId;

                // For unified sessions, use direct AI evaluation like Level 2
                context.Logger.LogInformation($"[Level3] Evaluating response using AI service for atom: {request.AtomId}");

                // Call Level 3 AI evaluation service directly (like Level 2 does)
                var evaluation = await CallLevel3EvaluationApiAsync(
                    atom.Content,
                    atom.Title,
                    request.UserAnswer,
                    context);

                // Save the response
                await SaveLevel3ResponseAsync(request, evaluation, context);

                // Update atom progress
                await UpdateAtomLevel3ProgressAsync(request.AtomId, evaluation, context);

                // Update session progress
                var progress = await UpdateSessionProgressAsync(request.SessionId, evaluation, context);

                // Determine next action - use actual AtomsToReview count for bounds checking
                var hasNextAtom = unifiedSession.CurrentAtomIndex < unifiedSession.AtomsToReview.Count - 1;
                var nextAction = evaluation.ShouldProgress && hasNextAtom ? "continue" :
                                evaluation.ShouldRetry ? "retry" : "complete";

                // Generate retry question if needed
                Level3QuestionResponse retryQuestion = null;
                if (evaluation.ShouldRetry && !evaluation.ShouldProgress)
                {
                    var atomForRetry = await GetAtomForLevel3ReviewAsync(request.AtomId, context);
                    if (atomForRetry != null)
                    {
                        // Create default Level 3 settings for unified session
                        var defaultSettings = new Level3SessionSettings
                        {
                            ShowHints = true,
                            UseRAGContext = true,
                            PreferredQuestionType = "scenario",
                            DisabledQuestionTypes = new List<string>(),
                            MaxCharacters = 2000,
                            MinWords = 100,
                            UseAIEvaluation = true
                        };
                        var retryQuestionData = await GenerateLevel3QuestionAsync(atomForRetry, defaultSettings, userId, context);
                        retryQuestion = new Level3QuestionResponse
                        {
                            Question = retryQuestionData,
                            AtomId = request.AtomId,
                            AtomTitle = atomForRetry.Title,
                            AtomContent = atomForRetry.Content,
                            AttemptNumber = 2,
                            MaxAttempts = 2,
                            ShowHint = true,
                            Guidance = "Review the feedback and try to provide a more comprehensive response."
                        };
                    }
                }

                context.Logger.LogInformation($"[Level3] Evaluation complete - Score: {evaluation.Score}, Level: {evaluation.EvaluationLevel}");

                return new SubmitLevel3ResponseResponse
                {
                    IsCorrect = evaluation.IsCorrect,
                    Feedback = evaluation.Feedback,
                    Score = evaluation.Score,
                    EvaluationLevel = evaluation.EvaluationLevel,
                    DetailedFeedback = evaluation.DetailedFeedback,
                    CriterionScores = evaluation.CriterionScores,
                    Strengths = evaluation.Strengths,
                    AreasForImprovement = evaluation.AreasForImprovement,
                    NextSteps = evaluation.NextSteps,
                    NextAction = nextAction,
                    HasNextQuestion = hasNextAtom && evaluation.ShouldProgress,
                    NextAtomId = hasNextAtom && evaluation.ShouldProgress &&
                                (unifiedSession.CurrentAtomIndex + 1) < unifiedSession.AtomsToReview.Count ?
                        unifiedSession.AtomsToReview[unifiedSession.CurrentAtomIndex + 1] : null,
                    RetryQuestion = retryQuestion,
                    HasRetryQuestion = retryQuestion != null,
                    ReviewInterval = evaluation.ReviewIntervalDescription,
                    ReviewIntervalDescription = evaluation.ReviewIntervalDescription,
                    Progress = progress,
                    HasAchievedMastery = evaluation.HasAchievedMastery,
                    ConceptualUnderstanding = evaluation.ConceptualUnderstanding,
                    ApplicationSkill = evaluation.ApplicationSkill,
                    PracticalRelevance = evaluation.PracticalRelevance,
                    ConfidenceScore = evaluation.ConfidenceScore,
                    Performance = new Level3PerformanceMetrics
                    {
                        TotalQuestions = 1,
                        CorrectAnswers = evaluation.IsCorrect ? 1 : 0,
                        OverallAccuracy = evaluation.ConceptualUnderstanding,
                        AverageResponseTime = 0, // TODO: Calculate from actual response time
                        QuestionTypeMetrics = new Dictionary<string, QuestionTypeMetrics>(),
                        HintsUsed = 0,
                        ApplicationMasteryRate = evaluation.ApplicationSkill,
                        ConceptualDepth = evaluation.ConceptualUnderstanding
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error submitting Level 3 response: {ex.Message}");
                throw;
            }
        }

        public async Task<GetLevel3QuestionResponse> GetLevel3QuestionAsync(
            GetLevel3QuestionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3] Getting Level 3 question for atom: {request.AtomId}");
            context.Logger.LogInformation($"[Level3] Request details - sessionId: {request.SessionId}, questionType: {request.QuestionType}, userId: {request.UserId}");

            // Validate userId
            if (string.IsNullOrWhiteSpace(request.UserId))
            {
                context.Logger.LogError($"[Level3] UserId is required for Level 3 question generation");
                throw new ArgumentException("UserId is required for Level 3 question generation");
            }

            try
            {
                // Step 1: Get atom data
                context.Logger.LogInformation($"[Level3] Retrieving atom data for: {request.AtomId}");
                var atom = await GetAtomForLevel3ReviewAsync(request.AtomId, context);
                if (atom == null)
                {
                    context.Logger.LogError($"[Level3] Atom {request.AtomId} not found or not ready for Level 3");
                    throw new ArgumentException($"Atom {request.AtomId} not found or not ready for Level 3");
                }
                context.Logger.LogInformation($"[Level3] Atom retrieved - title: {atom.Title}, noteId: {atom.NoteId}");

                // Step 2: Get session data
                context.Logger.LogInformation($"[Level3] Retrieving session data for: {request.SessionId}");
                var session = await GetLevel3SessionAsync(request.SessionId, context);
                if (session == null)
                {
                    context.Logger.LogWarning($"[Level3] Session {request.SessionId} not found, using default settings");
                }

                // Step 3: Create preferences
                var preferences = CreateQuestionPreferences(session?.Settings, request.QuestionType);
                context.Logger.LogInformation($"[Level3] Question preferences created - difficulty: {preferences.DifficultyLevel}, types: {string.Join(",", preferences.PreferredQuestionTypes)}");

                // Step 4: Generate question
                context.Logger.LogInformation($"[Level3] Starting question generation for atom: {request.AtomId}");
                var questionData = await GenerateLevel3QuestionAsync(atom, session?.Settings ?? new Level3SessionSettings(), request.UserId, context);

                if (questionData == null)
                {
                    context.Logger.LogError($"[Level3] Question generation returned null for atom: {request.AtomId}");
                    throw new InvalidOperationException($"Failed to generate question for atom {request.AtomId}");
                }

                context.Logger.LogInformation($"[Level3] Question generated successfully - type: {questionData.QuestionType}, id: {questionData.QuestionId}");

                return new GetLevel3QuestionResponse
                {
                    Question = questionData,
                    AtomId = request.AtomId,
                    AtomTitle = atom.Title,
                    AtomContent = atom.Content,
                    UsedContext = questionData.UsedContext,
                    IsGenerated = true,
                    Message = "Level 3 question generated successfully"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error getting Level 3 question: {ex.Message}");
                context.Logger.LogError($"[Level3] Full exception details: {ex}");
                context.Logger.LogError($"[Level3] Request context - atomId: {request.AtomId}, sessionId: {request.SessionId}");
                throw;
            }
        }



        public async Task<EndLevel3SessionResponse> EndLevel3SessionAsync(
            string sessionId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3] Ending Level 3 session: {sessionId}");

            try
            {
                var session = await GetLevel3SessionAsync(sessionId, context);
                if (session == null)
                {
                    throw new ArgumentException($"Session {sessionId} not found");
                }

                // Update session status
                session.Status = "completed";
                session.EndedAt = DateTime.UtcNow;
                await SaveLevel3SessionAsync(session, context);

                var finalProgress = await CalculateLevel3SessionProgressAsync(sessionId, context);
                var finalPerformance = await CalculateLevel3PerformanceAsync(sessionId, context);

                return new EndLevel3SessionResponse
                {
                    SessionId = sessionId,
                    FinalProgress = finalProgress,
                    FinalMetrics = finalPerformance,
                    SessionSummary = GenerateSessionSummary(finalProgress, finalPerformance),
                    NextRecommendedSession = DateTime.UtcNow.AddDays(1),
                    NextLevelReadiness = DetermineNextLevelReadiness(finalPerformance)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error ending Level 3 session: {ex.Message}");
                throw;
            }
        }

        public async Task<StartLevel3ReviewSessionResponse> GetLevel3SessionByIdAsync(
            string sessionId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3] Getting Level 3 session by ID: {sessionId}");

            try
            {
                var session = await GetLevel3SessionAsync(sessionId, context);
                if (session == null)
                {
                    context.Logger.LogWarning($"[Level3] Session {sessionId} not found");
                    return new StartLevel3ReviewSessionResponse
                    {
                        SessionId = "",
                        AtomsToReview = new List<AtomForLevel3Review>(),
                        TotalAtoms = 0,
                        Message = "Session not found"
                    };
                }

                // Get atoms for this session using the stored atom IDs
                var atomsForReview = new List<AtomForLevel3Review>();
                context.Logger.LogInformation($"[Level3] Session has {session.AtomsToReview?.Count ?? 0} stored atom IDs");

                if (session.AtomsToReview != null && session.AtomsToReview.Any())
                {
                    context.Logger.LogInformation($"[Level3] Retrieving atoms: {string.Join(", ", session.AtomsToReview)}");

                    foreach (var atomId in session.AtomsToReview)
                    {
                        context.Logger.LogInformation($"[Level3] Attempting to get atom: {atomId}");
                        var atom = await GetAtomForLevel3ReviewAsync(atomId, context);
                        if (atom != null)
                        {
                            atomsForReview.Add(atom);
                            context.Logger.LogInformation($"[Level3] Successfully retrieved atom: {atomId}");
                        }
                        else
                        {
                            context.Logger.LogWarning($"[Level3] Failed to retrieve atom: {atomId}");
                        }
                    }
                }
                else
                {
                    context.Logger.LogWarning($"[Level3] Session has no stored atom IDs - this shouldn't happen for an existing session");
                }

                // Get current progress
                var progress = await CalculateLevel3SessionProgressAsync(sessionId, context);

                // Get current question if there's a current atom
                // For now, we'll leave it null and let the frontend load it separately
                Level3QuestionData currentQuestion = null;

                return new StartLevel3ReviewSessionResponse
                {
                    SessionId = session.SessionId,
                    AtomsToReview = atomsForReview,
                    TotalAtoms = session.TotalAtoms,
                    EstimatedTimeMinutes = (session.TotalAtoms - progress.CompletedAtoms) * 20,
                    CurrentAtomId = session.CurrentAtomIndex < atomsForReview.Count ?
                        atomsForReview[session.CurrentAtomIndex].AtomId : null,
                    CurrentQuestion = currentQuestion,
                    Message = $"Level 3 session retrieved with {progress.CompletedAtoms}/{session.TotalAtoms} atoms completed",
                    Progress = progress,
                    Settings = session.Settings ?? new Level3SessionSettings()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error getting Level 3 session: {ex.Message}");
                throw;
            }
        }

        public async Task<StartLevel3ReviewSessionResponse> GetLevel3SessionStatusAsync(
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3] Getting Level 3 session status for user: {userId}");

            try
            {
                var session = await GetTodaysLevel3SessionAsync(userId, context);
                if (session == null)
                {
                    // No active session, return empty response
                    return new StartLevel3ReviewSessionResponse
                    {
                        SessionId = "",
                        AtomsToReview = new List<AtomForLevel3Review>(),
                        TotalAtoms = 0,
                        Message = "No active Level 3 session found"
                    };
                }

                var atomsForReview = await GetAtomsForLevel3ReviewAsync(userId, session.TotalAtoms, context);
                var progress = await CalculateLevel3SessionProgressAsync(session.SessionId, context);

                // Get current question if session is active
                Level3QuestionData currentQuestion = null;
                if (session.Status == "active" && session.CurrentAtomIndex < atomsForReview.Count)
                {
                    var currentAtom = atomsForReview[session.CurrentAtomIndex];
                    currentQuestion = await GenerateLevel3QuestionAsync(currentAtom, session.Settings, userId, context);
                }

                return new StartLevel3ReviewSessionResponse
                {
                    SessionId = session.SessionId,
                    AtomsToReview = atomsForReview,
                    TotalAtoms = session.TotalAtoms,
                    EstimatedTimeMinutes = (session.TotalAtoms - progress.CompletedAtoms) * 20,
                    CurrentAtomId = session.CurrentAtomIndex < atomsForReview.Count ? 
                        atomsForReview[session.CurrentAtomIndex].AtomId : null,
                    CurrentQuestion = currentQuestion,
                    Message = $"Level 3 session status retrieved with {progress.CompletedAtoms}/{session.TotalAtoms} atoms completed",
                    Progress = progress,
                    Settings = session.Settings
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error getting Level 3 session status: {ex.Message}");
                throw;
            }
        }

        // Private helper methods - Part 1

        /// <summary>
        /// Call Level 3 AI evaluation service directly (like Level 2 does)
        /// </summary>
        private async Task<Level3EvaluationResult> CallLevel3EvaluationApiAsync(
            string atomContent,
            string atomTitle,
            string userAnswer,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level3] Calling Level3EvaluationFunction via HTTP API for AI evaluation");

                // Get the evaluation API URL from environment variables
                var evaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_EVALUATION_API_URL")
                    ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level3/evaluate";

                // Prepare request payload for Python Lambda with proper criteria
                var requestPayload = new
                {
                    question = $"Analyze and provide a comprehensive solution for: {atomTitle}",
                    user_response = userAnswer,
                    atom_content = atomContent,
                    context = "",
                    criteria = new[]
                    {
                        new { name = "Understanding", weight = 0.25, max_score = 4 },
                        new { name = "Application", weight = 0.25, max_score = 4 },
                        new { name = "Analysis", weight = 0.25, max_score = 4 },
                        new { name = "Communication", weight = 0.25, max_score = 4 }
                    },
                    question_type = "scenario",
                    difficulty_level = "intermediate"
                };

                var jsonPayload = JsonSerializer.Serialize(requestPayload);
                context.Logger.LogInformation($"[Level3] Evaluation request payload: {jsonPayload}");

                // Call Level3EvaluationFunction via HTTP API
                using var httpClient = new HttpClient();
                httpClient.Timeout = TimeSpan.FromSeconds(30); // Set timeout
                var httpContent = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"[Level3] Calling evaluation API: {evaluationApiUrl}");
                context.Logger.LogInformation($"[Level3] Request payload size: {jsonPayload.Length} characters");

                var response = await httpClient.PostAsync(evaluationApiUrl, httpContent);

                context.Logger.LogInformation($"[Level3] API response status: {response.StatusCode}");
                context.Logger.LogInformation($"[Level3] Response headers: {string.Join(", ", response.Headers.Select(h => $"{h.Key}={string.Join(",", h.Value)}"))}");

                // Log response content length
                if (response.Content != null)
                {
                    context.Logger.LogInformation($"[Level3] Response content length: {response.Content.Headers.ContentLength}");
                }

                if (response.IsSuccessStatusCode)
                {
                    var responsePayload = await response.Content.ReadAsStringAsync();
                    context.Logger.LogInformation($"[Level3] AI evaluation response: {responsePayload}");

                    // Try to parse the response
                    try
                    {
                        var pythonResult = JsonSerializer.Deserialize<JsonElement>(responsePayload);

                        // Extract percentage score from Python response with better error handling
                        var score = pythonResult.TryGetProperty("overall_score", out var scoreProperty) ?
                            scoreProperty.GetInt32() : 0;
                        var evaluationLevel = pythonResult.TryGetProperty("evaluation_level", out var levelProperty) ?
                            (levelProperty.GetString() ?? "Inadequate") : "Inadequate";
                        var feedback = pythonResult.TryGetProperty("detailed_feedback", out var feedbackProperty) ?
                            (feedbackProperty.GetString() ?? "No feedback available") : "No feedback available";

                        // Ensure feedback is not empty
                        if (string.IsNullOrEmpty(feedback))
                        {
                            feedback = "Evaluation completed. Please review your response.";
                        }

                        // Validate AI service response for obvious errors
                        var isAiServiceMalfunctioning = DetectAiServiceMalfunction(pythonResult, userAnswer, context);

                        if (isAiServiceMalfunctioning)
                        {
                            context.Logger.LogWarning("[Level3] AI service appears to be malfunctioning, using improved fallback evaluation");
                            return CreateImprovedFallbackEvaluation(userAnswer, atomContent, context);
                        }

                        context.Logger.LogInformation($"[Level3] AI evaluation result - Score: {score}%, Level: {evaluationLevel}");

                        // Extract criterion scores from Python response
                        var criterionScores = ExtractCriterionScoresFromJson(pythonResult);

                        // If no criterion scores were extracted, create default ones based on the overall score
                        if (!criterionScores.Any())
                        {
                            context.Logger.LogWarning("[Level3] No criterion scores found in response, creating defaults");
                            criterionScores = CreateDefaultCriterionScores(score);
                        }

                        // Create Level 3 evaluation result with percentage scoring like Level 2
                        return new Level3EvaluationResult
                        {
                            IsCorrect = score >= 70, // 70% threshold like Level 2
                            Score = score, // Percentage score 0-100
                            EvaluationLevel = evaluationLevel,
                            Feedback = feedback,
                            DetailedFeedback = feedback,
                            Strengths = ExtractListFromJson(pythonResult, "strengths"),
                            AreasForImprovement = ExtractListFromJson(pythonResult, "improvements"),
                            NextSteps = ExtractListFromJson(pythonResult, "next_steps"),
                            NextAction = score >= 70 ? "continue" : "retry",
                            ShouldRetry = score < 70,
                            ShouldProgress = score >= 70,
                            HasAchievedMastery = score >= 90,
                            ConceptualUnderstanding = score / 100.0,
                            ApplicationSkill = score / 100.0,
                            PracticalRelevance = score / 100.0,
                            ReviewIntervalDays = DetermineReviewInterval(score),
                            ReviewIntervalDescription = GetReviewIntervalDescription(score),
                            CriterionScores = criterionScores,
                            ConfidenceScore = 0.8 // High confidence for successful AI evaluation
                        };
                    }
                    catch (JsonException jsonEx)
                    {
                        context.Logger.LogError($"[Level3] Failed to parse AI evaluation response: {jsonEx.Message}");
                        context.Logger.LogError($"[Level3] Response content: {responsePayload}");
                        return CreateFallbackEvaluation(context);
                    }
                }
                else
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    context.Logger.LogError($"[Level3] Level3EvaluationFunction returned status code: {response.StatusCode}, Error: {errorContent}");

                    // Use fallback evaluation with default criterion scores
                    return CreateFallbackEvaluationWithScores(context);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error calling AI evaluation service: {ex.Message}");
                context.Logger.LogError($"[Level3] Exception details: {ex}");

                // Use fallback evaluation with default criterion scores
                return CreateFallbackEvaluationWithScores(context);
            }
        }

        private List<string> ExtractListFromJson(JsonElement json, string propertyName)
        {
            try
            {
                if (json.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.Array)
                {
                    return property.EnumerateArray().Select(item => item.GetString()).ToList();
                }
            }
            catch { }
            return new List<string>();
        }

        private List<CriterionScore> ExtractCriterionScoresFromJson(JsonElement jsonElement)
        {
            var criterionScores = new List<CriterionScore>();

            try
            {
                if (jsonElement.TryGetProperty("criterion_scores", out var scoresProperty) && scoresProperty.ValueKind == JsonValueKind.Array)
                {
                    foreach (var scoreElement in scoresProperty.EnumerateArray())
                    {
                        var criterionScore = new CriterionScore
                        {
                            CriterionName = scoreElement.TryGetProperty("criterion_name", out var nameProperty) ?
                                (nameProperty.GetString() ?? "Unknown Criterion") : "Unknown Criterion",
                            Score = scoreElement.TryGetProperty("score", out var scoreProperty) ? scoreProperty.GetInt32() : 0,
                            MaxScore = 4, // Default max score for Level 3
                            WeightedScore = scoreElement.TryGetProperty("weighted_score", out var weightedProperty) ? weightedProperty.GetDouble() : 0.0,
                            Weight = scoreElement.TryGetProperty("weight", out var weightProperty) ? weightProperty.GetDouble() : 0.0,
                            Feedback = scoreElement.TryGetProperty("feedback", out var feedbackProperty) ?
                                (feedbackProperty.GetString() ?? "No feedback available") : "No feedback available",
                            Met = scoreElement.TryGetProperty("met", out var metProperty) ? metProperty.GetBoolean() : false,
                            EvidenceFound = ExtractListFromJson(scoreElement, "evidence_found"),
                            MissingElements = ExtractListFromJson(scoreElement, "missing_elements")
                        };

                        criterionScores.Add(criterionScore);
                    }
                }
            }
            catch (Exception ex)
            {
                // Log error but don't fail the entire evaluation
                Console.WriteLine($"Error extracting criterion scores: {ex.Message}");
            }

            return criterionScores;
        }

        private List<CriterionScore> CreateDefaultCriterionScores(int overallScore)
        {
            // Create default criterion scores based on overall score
            var baseScore = Math.Max(1, Math.Min(4, (int)Math.Round(overallScore / 25.0))); // Convert 0-100 to 1-4 scale

            return new List<CriterionScore>
            {
                new CriterionScore
                {
                    CriterionName = "Understanding",
                    Score = baseScore,
                    MaxScore = 4,
                    WeightedScore = baseScore * 0.25,
                    Weight = 0.25,
                    Feedback = GenerateCriterionFeedback(baseScore, "Understanding"),
                    Met = baseScore >= 3,
                    EvidenceFound = new List<string>(),
                    MissingElements = new List<string>()
                },
                new CriterionScore
                {
                    CriterionName = "Application",
                    Score = baseScore,
                    MaxScore = 4,
                    WeightedScore = baseScore * 0.25,
                    Weight = 0.25,
                    Feedback = GenerateCriterionFeedback(baseScore, "Application"),
                    Met = baseScore >= 3,
                    EvidenceFound = new List<string>(),
                    MissingElements = new List<string>()
                },
                new CriterionScore
                {
                    CriterionName = "Analysis",
                    Score = baseScore,
                    MaxScore = 4,
                    WeightedScore = baseScore * 0.25,
                    Weight = 0.25,
                    Feedback = GenerateCriterionFeedback(baseScore, "Analysis"),
                    Met = baseScore >= 3,
                    EvidenceFound = new List<string>(),
                    MissingElements = new List<string>()
                },
                new CriterionScore
                {
                    CriterionName = "Communication",
                    Score = baseScore,
                    MaxScore = 4,
                    WeightedScore = baseScore * 0.25,
                    Weight = 0.25,
                    Feedback = GenerateCriterionFeedback(baseScore, "Communication"),
                    Met = baseScore >= 3,
                    EvidenceFound = new List<string>(),
                    MissingElements = new List<string>()
                }
            };
        }

        private string GenerateCriterionFeedback(int score, string criterionName)
        {
            return score switch
            {
                4 => $"Excellent {criterionName.ToLower()}",
                3 => $"Good {criterionName.ToLower()}",
                2 => $"Adequate {criterionName.ToLower()}",
                1 => $"Needs improvement in {criterionName.ToLower()}",
                _ => $"Insufficient {criterionName.ToLower()}"
            };
        }

        private Level3EvaluationResult CreateFallbackEvaluation(ILambdaContext context)
        {
            context.Logger.LogWarning("[Level3] Creating fallback evaluation due to AI service error");
            return new Level3EvaluationResult
            {
                IsCorrect = false,
                Score = 50, // Default 50% score
                EvaluationLevel = "NeedsImprovement",
                Feedback = "Unable to complete AI evaluation. Please try again.",
                DetailedFeedback = "Technical error occurred during evaluation. Your response has been saved.",
                Strengths = new List<string>(),
                AreasForImprovement = new List<string> { "Please try submitting your response again" },
                NextSteps = new List<string> { "Review the concept and resubmit" },
                NextAction = "retry",
                ShouldRetry = true,
                ShouldProgress = false,
                HasAchievedMastery = false,
                CriterionScores = new List<CriterionScore>(),
                ConceptualUnderstanding = 0.5,
                ApplicationSkill = 0.5,
                PracticalRelevance = 0.5,
                ReviewIntervalDays = 1,
                ReviewIntervalDescription = "1 day"
            };
        }

        private Level3EvaluationResult CreateFallbackEvaluationWithScores(ILambdaContext context)
        {
            context.Logger.LogWarning("[Level3] Creating fallback evaluation with default criterion scores");

            // Create default criterion scores to prevent 0% display
            var defaultScores = CreateDefaultCriterionScores(50); // 50% default score

            return new Level3EvaluationResult
            {
                IsCorrect = false,
                Score = 50, // Default 50% score
                EvaluationLevel = "NeedsImprovement",
                Feedback = "AI evaluation service temporarily unavailable. Your response has been saved and will be re-evaluated.",
                DetailedFeedback = "Technical issue with evaluation service. Please try submitting again or contact support if the issue persists.",
                Strengths = new List<string> { "Response submitted successfully" },
                AreasForImprovement = new List<string> { "Please try submitting your response again" },
                NextSteps = new List<string> { "Review the concept and resubmit", "Contact support if issue persists" },
                NextAction = "retry",
                ShouldRetry = true,
                ShouldProgress = false,
                HasAchievedMastery = false,
                CriterionScores = defaultScores, // Include criterion scores to prevent 0% display
                ConceptualUnderstanding = 0.5,
                ApplicationSkill = 0.5,
                PracticalRelevance = 0.5,
                ReviewIntervalDays = 1,
                ReviewIntervalDescription = "1 day",
                ConfidenceScore = 0.3 // Low confidence for fallback
            };
        }



        private int DetermineReviewInterval(int score)
        {
            return score switch
            {
                >= 90 => 7,  // 1 week for excellent
                >= 75 => 3,  // 3 days for good
                >= 50 => 1,  // 1 day for needs improvement
                _ => 0       // Same day for inadequate
            };
        }

        private string GetReviewIntervalDescription(int score)
        {
            return score switch
            {
                >= 90 => "1 week",
                >= 75 => "3 days",
                >= 50 => "1 day",
                _ => "12 hours"
            };
        }

        private bool DetectAiServiceMalfunction(JsonElement pythonResult, string userAnswer, ILambdaContext context)
        {
            try
            {
                // Check if user provided a substantial response
                var userWordCount = userAnswer?.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length ?? 0;

                // Get AI's analysis of the response
                var aiWordCount = 0;
                var aiCharCount = 0;

                if (pythonResult.TryGetProperty("analysis", out var analysisProperty))
                {
                    if (analysisProperty.TryGetProperty("word_count", out var wordCountProperty))
                    {
                        aiWordCount = wordCountProperty.GetInt32();
                    }
                    if (analysisProperty.TryGetProperty("character_count", out var charCountProperty))
                    {
                        aiCharCount = charCountProperty.GetInt32();
                    }
                }

                var overallScore = pythonResult.TryGetProperty("overall_score", out var scoreProperty) ?
                    scoreProperty.GetInt32() : 0;

                // Detect malfunction: User provided substantial response (>50 words) but AI reports 0 words/chars and 0% score
                var isMalfunctioning = userWordCount > 50 && aiWordCount == 0 && aiCharCount == 0 && overallScore == 0;

                if (isMalfunctioning)
                {
                    context.Logger.LogWarning($"[Level3] AI service malfunction detected - User words: {userWordCount}, AI detected words: {aiWordCount}, AI score: {overallScore}%");
                }

                return isMalfunctioning;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error detecting AI service malfunction: {ex.Message}");
                return false; // If we can't detect, assume it's working
            }
        }

        private Level3EvaluationResult CreateImprovedFallbackEvaluation(string userResponse, string atomContent, ILambdaContext context)
        {
            context.Logger.LogWarning("[Level3] Creating improved fallback evaluation with response analysis");

            // Analyze the response to provide meaningful scores
            var wordCount = userResponse?.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length ?? 0;
            var charCount = userResponse?.Length ?? 0;

            // Calculate a reasonable score based on response length and structure
            var score = CalculateResponseScore(userResponse, atomContent);
            var evaluationLevel = DetermineFallbackEvaluationLevel(score);

            // Create meaningful criterion scores
            var criterionScores = CreateDefaultCriterionScores(score);

            context.Logger.LogInformation($"[Level3] Fallback evaluation - Words: {wordCount}, Score: {score}%, Level: {evaluationLevel}");

            return new Level3EvaluationResult
            {
                IsCorrect = score >= 70,
                Score = score,
                EvaluationLevel = evaluationLevel,
                Feedback = GenerateFallbackFeedback(score, wordCount),
                DetailedFeedback = GenerateDetailedFallbackFeedback(score, wordCount, charCount),
                Strengths = GenerateFallbackStrengths(score),
                AreasForImprovement = GenerateFallbackImprovements(score),
                NextSteps = GenerateFallbackNextSteps(score),
                NextAction = score >= 70 ? "continue" : "retry",
                ShouldRetry = score < 70,
                ShouldProgress = score >= 70,
                HasAchievedMastery = score >= 85,
                CriterionScores = criterionScores,
                ConceptualUnderstanding = Math.Max(0.3, score / 100.0),
                ApplicationSkill = Math.Max(0.3, score / 100.0),
                PracticalRelevance = Math.Max(0.3, score / 100.0),
                ReviewIntervalDays = DetermineReviewInterval(score),
                ReviewIntervalDescription = GetReviewIntervalDescription(score),
                ConfidenceScore = 0.6 // Lower confidence for fallback evaluation
            };
        }

        private int CalculateResponseScore(string userResponse, string atomContent)
        {
            if (string.IsNullOrWhiteSpace(userResponse))
                return 0;

            var wordCount = userResponse.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length;
            var charCount = userResponse.Length;

            // Base score on response length and structure
            var score = 30; // Base score for any response

            // Add points for word count (up to 30 points)
            if (wordCount >= 200) score += 30;
            else if (wordCount >= 100) score += 20;
            else if (wordCount >= 50) score += 15;
            else if (wordCount >= 20) score += 10;

            // Add points for structure indicators (up to 20 points)
            if (userResponse.Contains("1.") || userResponse.Contains("•") || userResponse.Contains("-")) score += 10; // Lists
            if (userResponse.Split('\n').Length > 3) score += 5; // Multiple paragraphs
            if (userResponse.Contains("because") || userResponse.Contains("therefore") || userResponse.Contains("however")) score += 5; // Reasoning

            // Add points for technical content (up to 20 points)
            if (ContainsTechnicalTerms(userResponse)) score += 10;
            if (ContainsExamples(userResponse)) score += 10;

            return Math.Min(85, score); // Cap at 85% for fallback evaluation
        }

        private bool ContainsTechnicalTerms(string response)
        {
            var technicalTerms = new[] { "implement", "algorithm", "function", "method", "class", "variable",
                                       "database", "API", "framework", "architecture", "design", "pattern",
                                       "performance", "scalability", "security", "optimization" };

            return technicalTerms.Any(term => response.ToLower().Contains(term.ToLower()));
        }

        private bool ContainsExamples(string response)
        {
            return response.ToLower().Contains("example") ||
                   response.ToLower().Contains("for instance") ||
                   response.ToLower().Contains("such as") ||
                   response.Contains("```") || // Code examples
                   response.Contains("e.g.");
        }

        private string DetermineFallbackEvaluationLevel(int score)
        {
            return score switch
            {
                >= 80 => "Proficient",
                >= 60 => "Developing",
                >= 40 => "Beginning",
                _ => "Needs Support"
            };
        }

        private string GenerateFallbackFeedback(int score, int wordCount)
        {
            return score switch
            {
                >= 80 => $"Good comprehensive response with {wordCount} words. Shows strong understanding of the concepts.",
                >= 60 => $"Solid response with {wordCount} words. Demonstrates good grasp of key concepts with room for more detail.",
                >= 40 => $"Basic response with {wordCount} words. Shows some understanding but could benefit from more depth and examples.",
                _ => $"Brief response with {wordCount} words. Consider expanding with more details, examples, and explanations."
            };
        }

        private string GenerateDetailedFallbackFeedback(int score, int wordCount, int charCount)
        {
            var feedback = $"Response Analysis: {wordCount} words, {charCount} characters. ";

            feedback += score switch
            {
                >= 80 => "Your response demonstrates comprehensive understanding with good structure and detail. " +
                        "You've provided substantial content that addresses the key concepts effectively.",
                >= 60 => "Your response shows good understanding of the main concepts. " +
                        "Consider adding more specific examples or deeper analysis to strengthen your answer.",
                >= 40 => "Your response covers some important points but could benefit from more elaboration. " +
                        "Try to provide more detailed explanations and concrete examples.",
                _ => "Your response is quite brief. Consider expanding with more detailed explanations, " +
                     "specific examples, and step-by-step reasoning to demonstrate deeper understanding."
            };

            return feedback;
        }

        private List<string> GenerateFallbackStrengths(int score)
        {
            var strengths = new List<string> { "Response submitted successfully" };

            if (score >= 60)
            {
                strengths.Add("Shows understanding of key concepts");
                strengths.Add("Provides relevant content");
            }

            if (score >= 80)
            {
                strengths.Add("Comprehensive and well-structured response");
                strengths.Add("Demonstrates strong analytical thinking");
            }

            return strengths;
        }

        private List<string> GenerateFallbackImprovements(int score)
        {
            var improvements = new List<string>();

            if (score < 80)
            {
                improvements.Add("Consider providing more detailed explanations");
                improvements.Add("Include specific examples to illustrate points");
            }

            if (score < 60)
            {
                improvements.Add("Expand on key concepts with deeper analysis");
                improvements.Add("Structure response with clear sections or bullet points");
            }

            if (score < 40)
            {
                improvements.Add("Provide more comprehensive coverage of the topic");
                improvements.Add("Include step-by-step reasoning for your approach");
            }

            return improvements.Any() ? improvements : new List<string> { "Continue developing your analytical skills" };
        }

        private List<string> GenerateFallbackNextSteps(int score)
        {
            return score switch
            {
                >= 80 => new List<string> { "Continue to the next topic", "Apply these concepts in practice" },
                >= 60 => new List<string> { "Review the feedback and consider improvements", "Practice with similar scenarios" },
                >= 40 => new List<string> { "Expand your response with more details", "Review the learning materials again" },
                _ => new List<string> { "Revisit the core concepts", "Try providing a more comprehensive response" }
            };
        }

        /// <summary>
        /// Helper method to get unified session from database for Level 3 integration
        /// </summary>
        private async Task<Common.Models.UnifiedReviewSession> GetUnifiedSessionFromDbAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var getRequest = new GetItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "SessionId", new AttributeValue { S = sessionId } }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (!response.IsItemSet)
                {
                    return null;
                }

                var item = response.Item;
                return new Common.Models.UnifiedReviewSession
                {
                    SessionId = item["SessionId"].S,
                    UserId = item["UserId"].S,
                    SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "unified_mixed_levels",
                    Status = item.ContainsKey("Status") ? item["Status"].S : "active",
                    CreatedAt = DateTime.Parse(item["CreatedAt"].S),
                    EndedAt = item.ContainsKey("EndedAt") && !string.IsNullOrEmpty(item["EndedAt"].S) ? DateTime.Parse(item["EndedAt"].S) : null,
                    AtomsToReview = item.ContainsKey("AtomsToReview") && !string.IsNullOrEmpty(item["AtomsToReview"].S) ?
                        JsonHelper.Deserialize<List<string>>(item["AtomsToReview"].S) ?? new List<string>() :
                        new List<string>(),
                    TotalAtoms = item.ContainsKey("TotalAtoms") ? int.Parse(item["TotalAtoms"].N) : 0,
                    CurrentAtomIndex = item.ContainsKey("CurrentAtomIndex") ? int.Parse(item["CurrentAtomIndex"].N) : 0,
                    CompletedAtoms = item.ContainsKey("CompletedAtoms") ? int.Parse(item["CompletedAtoms"].N) : 0,
                    SessionDate = item.ContainsKey("SessionDate") ? item["SessionDate"].S : DateTime.UtcNow.ToString("yyyy-MM-dd"),
                    EstimatedTimeMinutes = item.ContainsKey("EstimatedTimeMinutes") ? int.Parse(item["EstimatedTimeMinutes"].N) : 0,
                    ActualTimeMinutes = item.ContainsKey("ActualTimeMinutes") ? int.Parse(item["ActualTimeMinutes"].N) : 0
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error getting unified session from DB: {ex.Message}");
                return null;
            }
        }

        private async Task<Level3ReviewSession> GetLevel3SessionAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var getRequest = new GetItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item.Any())
                {
                    var item = response.Item;
                    return new Level3ReviewSession
                    {
                        SessionId = item["SessionId"].S,
                        UserId = item["UserId"].S,
                        SessionType = item["SessionType"].S,
                        Status = item["Status"].S,
                        CreatedAt = DateTime.Parse(item["CreatedAt"].S),
                        EndedAt = item.ContainsKey("EndedAt") ? DateTime.Parse(item["EndedAt"].S) : null,
                        AtomsToReview = item.ContainsKey("AtomsToReview") && !string.IsNullOrEmpty(item["AtomsToReview"].S) ?
                            JsonSerializer.Deserialize<List<string>>(item["AtomsToReview"].S) : new List<string>(),
                        TotalAtoms = item.ContainsKey("TotalAtoms") ? int.Parse(item["TotalAtoms"].N) : 0,
                        CurrentAtomIndex = item.ContainsKey("CurrentAtomIndex") ? int.Parse(item["CurrentAtomIndex"].N) : 0,
                        CompletedAtoms = item.ContainsKey("CompletedAtoms") ? int.Parse(item["CompletedAtoms"].N) : 0,
                        Settings = item.ContainsKey("Settings") && !string.IsNullOrEmpty(item["Settings"].S) ?
                            JsonSerializer.Deserialize<Level3SessionSettings>(item["Settings"].S) : new Level3SessionSettings()
                    };
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error getting Level 3 session: {ex.Message}");
                return null;
            }
        }

        private async Task<Level3QuestionData> GenerateLevel3QuestionAsync(
            AtomForLevel3Review atom,
            Level3SessionSettings settings,
            string userId,
            ILambdaContext context)
        {
            try
            {
                var preferences = new Level3QuestionPreferences
                {
                    LastQuestionType = atom.LastLevel3QuestionType,
                    PreferredQuestionTypes = new List<string> { settings.PreferredQuestionType },
                    DisabledQuestionTypes = settings.DisabledQuestionTypes,
                    DifficultyLevel = "intermediate",
                    IncludeRealWorldContext = true,
                    RequireMultiStepSolution = false,
                    MaxContextLength = settings.MaxCharacters,
                    IndustryFocus = "general"
                };

                context.Logger.LogInformation($"[Level3] Using userId: {userId} for question generation");

                var questionData = await _level3QuestionGenerationService.GenerateLevel3QuestionAsync(
                    atom.AtomId, atom.Content, atom.NoteId, userId, preferences, context);

                return questionData;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error generating Level 3 question: {ex.Message}");

                // Return fallback question
                return new Level3QuestionData
                {
                    QuestionId = Guid.NewGuid().ToString(),
                    AtomId = atom.AtomId,
                    QuestionType = "application",
                    Scenario = "You are working on a project that requires applying this concept.",
                    Task = $"Explain how you would use '{atom.Content}' in a practical situation and provide a detailed implementation approach.",
                    Constraints = new List<string> { "Be specific and practical", "Consider real-world limitations" },
                    ExpectedOutput = "A comprehensive response demonstrating practical understanding",
                    EvaluationCriteria = new List<EvaluationCriterion>(),
                    DifficultyLevel = "intermediate",
                    EstimatedTimeMinutes = 15,
                    Hints = new List<string> { "Think about specific use cases", "Consider implementation details" },
                    SampleAnswerOutline = "1. Concept explanation 2. Practical application 3. Implementation steps"
                };
            }
        }

        private Level3QuestionPreferences CreateQuestionPreferences(Level3SessionSettings settings, string questionType)
        {
            return new Level3QuestionPreferences
            {
                LastQuestionType = "",
                PreferredQuestionTypes = !string.IsNullOrEmpty(questionType) ?
                    new List<string> { questionType } :
                    new List<string> { settings?.PreferredQuestionType ?? "scenario" },
                DisabledQuestionTypes = settings?.DisabledQuestionTypes ?? new List<string>(),
                DifficultyLevel = "intermediate",
                IncludeRealWorldContext = true,
                RequireMultiStepSolution = false,
                MaxContextLength = settings?.MaxCharacters ?? 1500,
                IndustryFocus = "general"
            };
        }

        private async Task<Level3QuestionData> GetLevel3QuestionDataAsync(string questionId, ILambdaContext context)
        {
            // TODO: In a real implementation, this would retrieve stored question data
            // For now, return null to trigger question regeneration
            return null;
        }

        private async Task SaveLevel3ResponseAsync(
            SubmitLevel3ResponseRequest request,
            Level3EvaluationResult evaluation,
            ILambdaContext context)
        {
            try
            {
                // Ensure no empty strings are passed to DynamoDB
                var feedback = string.IsNullOrEmpty(evaluation.Feedback) ? "No feedback available" : evaluation.Feedback;
                var detailedFeedback = string.IsNullOrEmpty(evaluation.DetailedFeedback) ? "No detailed feedback available" : evaluation.DetailedFeedback;
                var evaluationLevel = string.IsNullOrEmpty(evaluation.EvaluationLevel) ? "Inadequate" : evaluation.EvaluationLevel;
                var userAnswer = string.IsNullOrEmpty(request.UserAnswer) ? "No response provided" : request.UserAnswer;
                var questionId = string.IsNullOrEmpty(request.QuestionId) ? "unknown" : request.QuestionId;

                var putRequest = new PutItemRequest
                {
                    TableName = _level3ResponsesTableName,
                    Item = new Dictionary<string, AttributeValue>
                    {
                        ["ResponseId"] = new AttributeValue { S = Guid.NewGuid().ToString() },
                        ["SessionId"] = new AttributeValue { S = request.SessionId },
                        ["AtomId"] = new AttributeValue { S = request.AtomId },
                        ["QuestionId"] = new AttributeValue { S = questionId },
                        ["UserAnswer"] = new AttributeValue { S = userAnswer },
                        ["Score"] = new AttributeValue { N = evaluation.Score.ToString() },
                        ["EvaluationLevel"] = new AttributeValue { S = evaluationLevel },
                        ["IsCorrect"] = new AttributeValue { BOOL = evaluation.IsCorrect },
                        ["ResponseTimeMs"] = new AttributeValue { N = request.ResponseTimeMs.ToString() },
                        ["Feedback"] = new AttributeValue { S = feedback },
                        ["DetailedFeedback"] = new AttributeValue { S = detailedFeedback },
                        ["CreatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                    }
                };

                context.Logger.LogInformation($"[Level3] Saving Level 3 response with feedback length: {feedback.Length}, detailed feedback length: {detailedFeedback.Length}");
                await _dynamoDbClient.PutItemAsync(putRequest);
                context.Logger.LogInformation($"[Level3] Saved Level 3 response for atom: {request.AtomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error saving Level 3 response: {ex.Message}");
                throw;
            }
        }

        // Additional helper methods for session management
        private async Task UpdateAtomLevel3ProgressAsync(string atomId, Level3EvaluationResult evaluation, ILambdaContext context)
        {
            try
            {
                // Calculate new priority based on Level 3 performance
                var newPriority = CalculateNewPriorityAfterLevel3Review(evaluation.Score, context);

                var updateRequest = new UpdateItemRequest
                {
                    TableName = _atomsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                    },
                    UpdateExpression = "SET LastLevel3Date = :date, " +
                                     "BestLevel3Score = :score, " +
                                     "Level3Mastered = :mastered, " +
                                     "LastReviewDate = :lastReviewDate, " +
                                     "Priority = :priority, " +
                                     "Level3Mastery = :level3Mastery",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":date"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                        [":score"] = new AttributeValue { N = evaluation.Score.ToString() },
                        [":mastered"] = new AttributeValue { BOOL = evaluation.HasAchievedMastery },
                        [":lastReviewDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                        [":priority"] = new AttributeValue { N = newPriority.ToString("F3") },
                        [":level3Mastery"] = new AttributeValue { N = (evaluation.Score / 100.0).ToString("F3") }
                    }
                };

                // Level 3 is single-attempt only - no attempt counting needed

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                context.Logger.LogInformation($"[Level3] Updated atom progress for: {atomId} with new priority: {newPriority:F3}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error updating atom progress: {ex.Message}");
                throw;
            }
        }

        private double CalculateNewPriorityAfterLevel3Review(int score, ILambdaContext context)
        {
            double newPriority;

            if (score >= 70) // Passed Level 3
            {
                // Priority based on score quality - Level 3 has lower priorities since it's the final level
                if (score >= 90)
                {
                    newPriority = 0.02; // Excellent - very low priority for review
                }
                else if (score >= 80)
                {
                    newPriority = 0.05; // Good - low priority
                }
                else
                {
                    newPriority = 0.1; // Passed but needs some review
                }
            }
            else // Failed Level 3
            {
                // Higher priority based on how badly they failed
                if (score >= 50)
                {
                    newPriority = 0.7; // Close to passing - moderate priority
                }
                else if (score >= 30)
                {
                    newPriority = 1.0; // Poor performance - high priority
                }
                else
                {
                    newPriority = 1.3; // Very poor - highest priority
                }
            }

            context.Logger.LogInformation($"[Level3Priority] Calculated new priority: {newPriority:F3} (score: {score})");
            return newPriority;
        }

        private async Task<Level3SessionProgress> UpdateSessionProgressAsync(string sessionId, Level3EvaluationResult evaluation, ILambdaContext context)
        {
            try
            {
                var highScoreCount = evaluation.Score >= 90 ? 1 : 0;
                var mediumScoreCount = evaluation.Score >= 70 && evaluation.Score < 90 ? 1 : 0;
                var lowScoreCount = evaluation.Score < 70 ? 1 : 0;

                return new Level3SessionProgress
                {
                    TotalAnswers = 1,
                    CorrectAnswers = evaluation.IsCorrect ? 1 : 0,
                    PartialAnswers = evaluation.Score >= 50 && evaluation.Score < 70 ? 1 : 0,
                    IncorrectAnswers = evaluation.Score < 50 ? 1 : 0,
                    AverageScore = evaluation.Score,
                    CompletedAtoms = 1,
                    TotalAtoms = 1,
                    HighScoreCount = highScoreCount,
                    MediumScoreCount = mediumScoreCount,
                    LowScoreCount = lowScoreCount,
                    AtomsAchievingMastery = evaluation.HasAchievedMastery ? 1 : 0
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error updating session progress: {ex.Message}");
                return new Level3SessionProgress();
            }
        }

        private async Task<Level3SessionProgress> CalculateLevel3SessionProgressAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                // Get session data to populate progress
                var session = await GetLevel3SessionAsync(sessionId, context);

                // TODO: In a real implementation, this would aggregate all responses for the session
                return new Level3SessionProgress
                {
                    CurrentAtomIndex = session?.CurrentAtomIndex ?? 0,
                    TotalAtoms = session?.TotalAtoms ?? 0,
                    CompletedAtoms = session?.CompletedAtoms ?? 0,
                    TotalAnswers = 0,
                    CorrectAnswers = 0,
                    PartialAnswers = 0,
                    IncorrectAnswers = 0,
                    AverageScore = 0,
                    HighScoreCount = 0,
                    MediumScoreCount = 0,
                    LowScoreCount = 0,
                    AtomsAchievingMastery = 0
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error calculating session progress: {ex.Message}");
                return new Level3SessionProgress();
            }
        }

        private async Task<Level3PerformanceMetrics> CalculateLevel3PerformanceAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                // TODO: In a real implementation, this would calculate detailed performance metrics
                return new Level3PerformanceMetrics
                {
                    TotalQuestions = 0,
                    CorrectAnswers = 0,
                    OverallAccuracy = 0,
                    AverageResponseTime = 0,
                    QuestionTypeMetrics = new Dictionary<string, QuestionTypeMetrics>(),
                    HintsUsed = 0,
                    ApplicationMasteryRate = 0,
                    ConceptualDepth = 0
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error calculating performance metrics: {ex.Message}");
                return new Level3PerformanceMetrics();
            }
        }

        private string GenerateSessionSummary(Level3SessionProgress progress, Level3PerformanceMetrics performance)
        {
            var accuracyRate = progress.TotalAnswers > 0 ? (double)progress.CorrectAnswers / progress.TotalAnswers : 0;
            return $"Completed {progress.CompletedAtoms}/{progress.TotalAtoms} atoms with {progress.CorrectAnswers}/{progress.TotalAnswers} correct answers ({accuracyRate:P0} accuracy)";
        }

        private string DetermineNextLevelReadiness(Level3PerformanceMetrics performance)
        {
            if (performance.OverallAccuracy >= 0.8)
                return "Ready for advanced challenges";
            else if (performance.OverallAccuracy >= 0.6)
                return "Continue practicing Level 3";
            else
                return "Review Level 2 concepts";
        }

        // Helper methods for Level 3 session management
        private async Task<Level3ReviewSession> GetTodaysLevel3SessionAsync(string userId, ILambdaContext context)
        {
            try
            {
                var today = DateTime.UtcNow.Date.ToString("yyyy-MM-dd");
                var response = await _dynamoDbClient.QueryAsync(new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    IndexName = "UserIdIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "SessionType = :sessionType AND begins_with(SessionId, :datePrefix)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":sessionType", new AttributeValue { S = "level3" } },
                        { ":datePrefix", new AttributeValue { S = $"level3-{today}" } }
                    }
                });

                if (response.Items.Any())
                {
                    var item = response.Items.First();
                    return new Level3ReviewSession
                    {
                        SessionId = item["SessionId"].S,
                        UserId = item["UserId"].S,
                        SessionType = item["SessionType"].S,
                        Status = item["Status"].S,
                        CreatedAt = DateTime.Parse(item["CreatedAt"].S),
                        EndedAt = item.ContainsKey("EndedAt") ? DateTime.Parse(item["EndedAt"].S) : null,
                        TotalAtoms = int.Parse(item["TotalAtoms"].N),
                        CurrentAtomIndex = int.Parse(item["CurrentAtomIndex"].N),
                        CompletedAtoms = int.Parse(item["CompletedAtoms"].N)
                    };
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting today's Level 3 session: {ex.Message}");
                return null;
            }
        }

        private async Task<List<AtomForLevel3Review>> GetAtomsForLevel3ReviewAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            try
            {
                // Query atoms that are ready for Level 3 review
                var response = await _dynamoDbClient.QueryAsync(new QueryRequest
                {
                    TableName = _atomsTableName,
                    IndexName = "UserId-CreatedAt-index",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "Level2Status = :level2Status AND (attribute_not_exists(Level3Status) OR Level3Status = :notStarted OR Level3Status = :locked)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":level2Status", new AttributeValue { S = "Completed" } },
                        { ":notStarted", new AttributeValue { S = "not_started" } },
                        { ":locked", new AttributeValue { S = "Locked" } }
                    },
                    Limit = maxAtoms
                });

                var atoms = new List<AtomForLevel3Review>();
                foreach (var item in response.Items)
                {
                    atoms.Add(new AtomForLevel3Review
                    {
                        AtomId = item["AtomId"].S,
                        Title = item["Title"].S,
                        Content = item["Content"].S,
                        NoteId = item.ContainsKey("NoteId") ? item["NoteId"].S : "",
                        Level3Status = item.ContainsKey("Level3Status") ? item["Level3Status"].S : "not_started",
                        LastLevel3QuestionType = item.ContainsKey("LastLevel3QuestionType") ? item["LastLevel3QuestionType"].S : "",
                        LastLevel3Date = item.ContainsKey("LastLevel3Date") ? item["LastLevel3Date"].S : "",
                        LastLevel3Score = item.ContainsKey("BestLevel3Score") ? int.Parse(item["BestLevel3Score"].N) : 0,
                        Level3Mastered = item.ContainsKey("Level3Mastered") && item["Level3Mastered"].BOOL == true
                    });
                }

                return atoms;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting atoms for Level 3 review: {ex.Message}");
                return new List<AtomForLevel3Review>();
            }
        }

        private async Task SaveLevel3SessionAsync(Level3ReviewSession session, ILambdaContext context)
        {
            try
            {
                var item = new Dictionary<string, AttributeValue>
                {
                    { "SessionId", new AttributeValue { S = session.SessionId } },
                    { "UserId", new AttributeValue { S = session.UserId } },
                    { "SessionType", new AttributeValue { S = session.SessionType } },
                    { "Status", new AttributeValue { S = session.Status } },
                    { "CreatedAt", new AttributeValue { S = session.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") } },
                    { "TotalAtoms", new AttributeValue { N = session.TotalAtoms.ToString() } },
                    { "CurrentAtomIndex", new AttributeValue { N = session.CurrentAtomIndex.ToString() } },
                    { "CompletedAtoms", new AttributeValue { N = session.CompletedAtoms.ToString() } }
                };

                if (session.EndedAt.HasValue)
                {
                    item["EndedAt"] = new AttributeValue { S = session.EndedAt.Value.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
                }

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Item = item
                });
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error saving Level 3 session: {ex.Message}");
                throw;
            }
        }

        private async Task<AtomForLevel3Review> GetAtomForLevel3ReviewAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level3] Getting atom {atomId} from table {_atomsTableName}");

                var response = await _dynamoDbClient.GetItemAsync(new GetItemRequest
                {
                    TableName = _atomsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "AtomId", new AttributeValue { S = atomId } }
                    }
                });

                if (response.Item != null && response.Item.Any())
                {
                    var item = response.Item;
                    return new AtomForLevel3Review
                    {
                        AtomId = item["AtomId"].S,
                        Title = item["Title"].S,
                        Content = item["Content"].S,
                        NoteId = item.ContainsKey("NoteId") ? item["NoteId"].S : "",
                        Level3Status = item.ContainsKey("Level3Status") ? item["Level3Status"].S : "not_started",
                        LastLevel3QuestionType = item.ContainsKey("LastLevel3QuestionType") ? item["LastLevel3QuestionType"].S : "",
                        LastLevel3Date = item.ContainsKey("LastLevel3Date") ? item["LastLevel3Date"].S : "",
                        LastLevel3Score = item.ContainsKey("BestLevel3Score") ? int.Parse(item["BestLevel3Score"].N) : 0,
                        Level3Mastered = item.ContainsKey("Level3Mastered") && item["Level3Mastered"].BOOL == true,

                        // Additional fields expected by frontend
                        CurrentLevel = item.ContainsKey("Level") ? int.Parse(item["Level"].N) : 3,
                        MaxLevel = 3,
                        KeyConcepts = new List<string>(), // TODO: Extract from content or store separately
                        Level3CompletionDate = item.ContainsKey("Level3CompletionDate") ? item["Level3CompletionDate"].S : null
                    };
                }

                context.Logger.LogWarning($"[Level3] Atom {atomId} not found in table {_atomsTableName}");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3] Error getting atom {atomId} for Level 3 review: {ex.Message}");
                context.Logger.LogError($"[Level3] Exception details: {ex}");
                return null;
            }
        }
    }
}
