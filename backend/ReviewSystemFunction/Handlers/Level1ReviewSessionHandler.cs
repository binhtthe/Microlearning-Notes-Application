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
        private readonly string _sessionProgressTableName;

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
            _sessionProgressTableName = Environment.GetEnvironmentVariable("SESSION_PROGRESS_TABLE_NAME") ?? "SessionProgress";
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

            // Session start no longer generates questions automatically
            // Questions will be generated via separate POST /reviews/level1/sessions/{sessionId}/questions endpoint
            LevelQuestionData currentQuestion = null;
            context.Logger.LogInformation($"[Level1Enhanced] Session started successfully. Questions will be generated via separate endpoint.");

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

                // Strategy 3: Check current attempt count for this atom
                var currentAttempts = await GetAtomAttemptCount(sessionId, atomId, context);

                // Check if there are remaining attempts from a previous session
                var remainingAttempts = await GetRemainingAttempts(sessionId, atomId, context);
                if (remainingAttempts.HasValue)
                {
                    // Use remaining attempts instead of starting fresh
                    currentAttempts = 3 - remainingAttempts.Value;
                    context.Logger.LogInformation($"[Level1Strategy3] Found {remainingAttempts.Value} remaining attempts for atom {atomId}, treating as {currentAttempts} completed attempts");
                }
                else
                {
                    context.Logger.LogInformation($"[Level1Strategy3] Current attempts for atom {atomId}: {currentAttempts}");
                }

                // Get last question type to avoid repetition (idea2.md)
                var lastQuestionType = await GetLastQuestionTypeAsync(atomId, context);

                // Generate NEW question for each review session (idea3.md)
                // Strategy 3: Use specific question type if provided in preferences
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
            context.Logger.LogInformation($"[Level1Strategy3] Submitting Level 1 response for session: {sessionId}, atom: {request.AtomId}");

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

                // Strategy 3: Check current attempt count and implement 3-attempt limit
                var currentAttempts = await GetAtomAttemptCount(sessionId, request.AtomId, context);
                var maxAttempts = 3;

                context.Logger.LogInformation($"[Level1Strategy3] Current attempts for atom {request.AtomId}: {currentAttempts}/{maxAttempts}");

                // Check if max attempts exceeded
                if (currentAttempts >= maxAttempts)
                {
                    context.Logger.LogWarning($"[Level1Strategy3] Max attempts ({maxAttempts}) exceeded for atom {request.AtomId}");

                    // Schedule next review for Level 1 and move to next atom
                    var nextReviewDate = DateTime.UtcNow.AddHours(12);
                    await ScheduleLevel1Review(request.AtomId, nextReviewDate, context);

                    return new SubmitLevel1ResponseResponse
                    {
                        IsCorrect = false,
                        Feedback = "Maximum attempts reached. Moving to next atom.",
                        Score = 0,
                        CorrectAnswer = "Review needed",
                        Explanation = "You have used all 3 attempts for this atom. It will be reviewed again in 12 hours.",
                        NextAction = "continue", // Continue to next atom instead of skip
                        HasNextQuestion = true, // Allow moving to next atom
                        NextReviewDate = nextReviewDate,
                        ReviewInterval = "12 hours",
                        Progress = await CalculateSessionProgress(sessionId, context)
                    };
                }

                context.Logger.LogInformation($"[Level1Strategy3] Validation passed. Saving response...");

                // Save the Level 1 response data using repository
                await _reviewSessionRepository.SaveLevel1ResponseAsync(sessionId, request.AtomId, request, context);

                // Strategy 3: Record this attempt
                await RecordAttempt(sessionId, request.AtomId, request.UserAnswer, context);

                context.Logger.LogInformation($"[Level1Strategy3] Response saved. Creating level request...");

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

                context.Logger.LogInformation($"[Level1Strategy3] Calling level review session service...");

                var levelResponse = await _levelReviewSessionService.SubmitLevelResponseAsync(sessionId, levelRequest, context);

                context.Logger.LogInformation($"[Level1Strategy3] Level response received. IsCorrect: {levelResponse.IsCorrect}, Score: {levelResponse.Score}");

                // Strategy 3: Determine next action based on correctness and attempt count
                var newAttemptCount = currentAttempts + 1;
                var nextAction = DetermineStrategy3NextAction(levelResponse.IsCorrect, newAttemptCount, maxAttempts);
                var reviewInterval = CalculateStrategy3ReviewInterval(levelResponse.IsCorrect, newAttemptCount);

                // No automatic retry question generation - user will choose question type manually
                Level1QuestionResponse retryQuestion = null;
                bool hasRetryQuestion = false;

                // Handle incorrect answers with remaining attempts
                if (!levelResponse.IsCorrect && newAttemptCount < maxAttempts)
                {
                    var remainingAttempts = maxAttempts - newAttemptCount;
                    context.Logger.LogInformation($"[Level1Strategy3] Incorrect answer for atom {request.AtomId}, attempt {newAttemptCount}. {remainingAttempts} attempts remaining.");

                    // Store remaining attempts for this atom (will be used if user exits session)
                    await StoreRemainingAttempts(sessionId, request.AtomId, remainingAttempts, context);
                }
                else if (!levelResponse.IsCorrect)
                {
                    context.Logger.LogInformation($"[Level1Strategy3] Incorrect answer for atom {request.AtomId}, attempt {newAttemptCount}. No attempts remaining.");

                    // Clear any remaining attempts record since all attempts are used
                    await ClearRemainingAttempts(sessionId, request.AtomId, context);
                }
                else if (levelResponse.IsCorrect)
                {
                    // Clear any remaining attempts record since the atom is now correct
                    await ClearRemainingAttempts(sessionId, request.AtomId, context);

                    // Update next review date for Level 1 and unlock Level 2
                    await UpdateAtomForCorrectLevel1Answer(request.AtomId, context);
                }

                // Update session progress
                var currentProgress = await CalculateSessionProgress(sessionId, context);
                currentProgress.TotalAnswers++;
                if (levelResponse.IsCorrect)
                {
                    currentProgress.CorrectAnswers++;
                }
                await _reviewSessionRepository.UpdateLevel1SessionProgressAsync(sessionId, currentProgress, context);

                var response = new SubmitLevel1ResponseResponse
                {
                    IsCorrect = levelResponse.IsCorrect,
                    Feedback = GenerateStrategy3Feedback(levelResponse.IsCorrect, newAttemptCount, maxAttempts),
                    Score = (int)levelResponse.Score,
                    CorrectAnswer = levelResponse.NextQuestion?.CorrectAnswer ?? "Answer not available",
                    Explanation = levelResponse.Feedback,
                    NextAction = nextAction,
                    HasNextQuestion = levelResponse.NextQuestion != null && levelResponse.IsCorrect,
                    NextAtomId = levelResponse.NextQuestion?.AtomId,
                    RetryQuestion = retryQuestion,
                    HasRetryQuestion = hasRetryQuestion,
                    Performance = new Level1PerformanceMetrics
                    {
                        TotalQuestions = currentProgress.TotalAnswers,
                        CorrectAnswers = currentProgress.CorrectAnswers,
                        AverageResponseTime = request.ResponseTimeMs
                    },
                    NextReviewDate = DateTime.UtcNow.Add(reviewInterval),
                    ReviewInterval = FormatReviewInterval(reviewInterval),
                    Progress = currentProgress
                };

                // For incorrect answers with remaining attempts, just show remaining attempts count
                // No choice modal - user continues in same session
                if (!levelResponse.IsCorrect && newAttemptCount < maxAttempts)
                {
                    var remainingAttempts = maxAttempts - newAttemptCount;
                    response.RemainingAttempts = remainingAttempts;
                    response.ShowContinueChoice = false; // No choice modal for incorrect answers
                }

                return response;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error submitting Level 1 response: {ex.Message}");
                context.Logger.LogError($"[Level1Strategy3] Stack trace: {ex.StackTrace}");
                context.Logger.LogError($"[Level1Strategy3] Inner exception: {ex.InnerException?.Message}");
                throw;
            }
        }











        // HTTP Handler Methods (called from Function.cs)
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartSessionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var startRequest = JsonHelper.Deserialize<StartLevel1ReviewSessionRequest>(request.Body);

                // Extract user ID from JWT token, but allow fallback to request body
                var jwtUserId = ExtractUserIdFromJwt(request, context);

                // Use JWT user ID if available, otherwise use the user ID from request body
                var userId = !string.IsNullOrEmpty(jwtUserId)
                    ? jwtUserId
                    : startRequest.UserId;

                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("Unable to extract user ID from JWT or request body");
                    return CreateErrorResponse(401, "User ID required");
                }

                // Set the final user ID in the request
                startRequest.UserId = userId;
                context.Logger.LogInformation($"Using user ID: {userId}");

                var response = await StartLevel1SessionAsync(startRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error starting Level 1 session: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetSessionAsync(string path, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                var response = await GetLevel1SessionStatusAsync(sessionId, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 1 session: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleGenerateQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                var questionRequest = JsonHelper.Deserialize<GenerateLevel1QuestionRequest>(request.Body);
                if (questionRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await GenerateLevel1QuestionAsync(sessionId, questionRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error generating Level 1 question: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitResponseAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                var submitRequest = JsonHelper.Deserialize<SubmitLevel1ResponseRequest>(request.Body);
                if (submitRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await SubmitLevel1ResponseAsync(sessionId, submitRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error submitting Level 1 response: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                var regenerateRequest = JsonHelper.Deserialize<RegenerateLevel1QuestionRequest>(request.Body);
                if (regenerateRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await RegenerateLevel1QuestionAsync(sessionId, regenerateRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error regenerating Level 1 question: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleContinueChoiceAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                var choiceRequest = JsonHelper.Deserialize<Level1ContinueChoiceRequest>(request.Body);
                if (choiceRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await ProcessContinueChoiceAsync(sessionId, choiceRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error processing Level 1 continue choice: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndSessionAsync(string path, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                var response = await EndLevel1SessionAsync(sessionId, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error ending Level 1 session: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        // Helper methods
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

        private string ExtractUserIdFromJwt(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Check if JWT claims are available in the request context
                if (request.RequestContext?.Authorizer?.Jwt?.Claims != null)
                {
                    var claims = request.RequestContext.Authorizer.Jwt.Claims;
                    context.Logger.LogInformation($"JWT claims available: {string.Join(", ", claims.Keys)}");

                    // Try common claim names for user ID in order of preference
                    if (claims.TryGetValue("userid", out var userid) && !string.IsNullOrEmpty(userid))
                    {
                        context.Logger.LogInformation($"Found userid claim: {userid}");
                        return userid;
                    }
                    if (claims.TryGetValue("sub", out var sub) && !string.IsNullOrEmpty(sub))
                    {
                        context.Logger.LogInformation($"Found sub claim: {sub}");
                        return sub;
                    }
                    if (claims.TryGetValue("user_id", out var userId) && !string.IsNullOrEmpty(userId))
                    {
                        context.Logger.LogInformation($"Found user_id claim: {userId}");
                        return userId;
                    }
                    if (claims.TryGetValue("username", out var username) && !string.IsNullOrEmpty(username))
                    {
                        context.Logger.LogInformation($"Found username claim: {username}");
                        return username;
                    }
                    if (claims.TryGetValue("email", out var email) && !string.IsNullOrEmpty(email))
                    {
                        context.Logger.LogInformation($"Found email claim: {email}");
                        return email;
                    }
                }

                // Check Authorization header for manual JWT parsing
                if (request.Headers?.TryGetValue("Authorization", out var authHeader) == true)
                {
                    if (authHeader.StartsWith("Bearer "))
                    {
                        var token = authHeader.Substring(7);
                        context.Logger.LogInformation($"JWT token found in Authorization header, length: {token.Length}");

                        // Try to decode JWT manually (basic implementation)
                        var userId = TryDecodeJwtUserId(token, context);
                        if (!string.IsNullOrEmpty(userId))
                        {
                            context.Logger.LogInformation($"Extracted user ID from JWT token: {userId}");
                            return userId;
                        }
                    }
                }

                context.Logger.LogWarning("No user ID found in JWT claims or Authorization header");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Error extracting user ID from JWT: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Try to decode user ID from JWT token manually
        /// </summary>
        private string TryDecodeJwtUserId(string token, ILambdaContext context)
        {
            try
            {
                var parts = token.Split('.');
                if (parts.Length != 3)
                {
                    context.Logger.LogWarning("Invalid JWT token format");
                    return null;
                }

                // Decode payload (second part)
                var payload = parts[1];

                // Add padding if needed for base64 decoding
                while (payload.Length % 4 != 0)
                {
                    payload += "=";
                }

                var payloadBytes = Convert.FromBase64String(payload);
                var payloadJson = System.Text.Encoding.UTF8.GetString(payloadBytes);

                context.Logger.LogInformation($"JWT payload: {payloadJson}");

                // Parse JSON to extract user ID
                var payloadObj = JsonConvert.DeserializeObject<Dictionary<string, object>>(payloadJson);

                // Try different claim names
                var claimNames = new[] { "userid", "sub", "user_id", "username", "email" };
                foreach (var claimName in claimNames)
                {
                    if (payloadObj.TryGetValue(claimName, out var value) && value != null)
                    {
                        var userIdValue = value.ToString();
                        if (!string.IsNullOrEmpty(userIdValue))
                        {
                            context.Logger.LogInformation($"Found {claimName} in JWT payload: {userIdValue}");
                            return userIdValue;
                        }
                    }
                }

                context.Logger.LogWarning("No user ID claims found in JWT payload");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Error decoding JWT token: {ex.Message}");
                return null;
            }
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

        /// <summary>
        /// Update atom when user answers Level 1 correctly - schedule next review and unlock Level 2
        /// </summary>
        private async Task UpdateAtomForCorrectLevel1Answer(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Updating atom {atomId} for correct Level 1 answer");

                // Calculate next review date for Level 1 (using spaced repetition)
                var nextLevel1ReviewDate = DateTime.UtcNow.AddDays(1); // Start with 1 day interval

                var updateExpression = "SET NextLevel1ReviewDate = :nextLevel1ReviewDate, Level2Status = :level2Status, UpdatedAt = :updatedAt";
                var expressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":nextLevel1ReviewDate"] = new AttributeValue { S = nextLevel1ReviewDate.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    [":level2Status"] = new AttributeValue { S = "Active" }, // Unlock Level 2
                    [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                };

                var updateRequest = new UpdateItemRequest
                {
                    TableName = _atomsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                    },
                    UpdateExpression = updateExpression,
                    ExpressionAttributeValues = expressionAttributeValues
                };

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                context.Logger.LogInformation($"[Level1Strategy3] Successfully updated atom {atomId}: Level 2 unlocked, next Level 1 review: {nextLevel1ReviewDate}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error updating atom {atomId} for correct Level 1 answer: {ex.Message}");
                throw;
            }
        }





        public async Task<Level1ContinueChoiceResponse> ProcessContinueChoiceAsync(string sessionId, Level1ContinueChoiceRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Strategy3] Processing continue choice for session: {sessionId}, atom: {request.AtomId}, choice: {request.Choice}");

            try
            {
                if (request.Choice == "continue_later")
                {
                    // User wants to save remaining attempts for next time they access the review system
                    context.Logger.LogInformation($"[Level1Strategy3] User chose to continue later for atom {request.AtomId}");

                    var remainingAttempts = await GetRemainingAttempts(sessionId, request.AtomId, context);

                    // Keep the remaining attempts stored - they will be used next time user reviews this atom
                    // Move to next atom in current session

                    return new Level1ContinueChoiceResponse
                    {
                        Success = true,
                        Message = $"Remaining {remainingAttempts} attempt(s) saved for next review session. Moving to next atom.",
                        NextAction = "continue_to_next",
                        RemainingAttempts = remainingAttempts
                    };
                }
                else if (request.Choice == "schedule_review")
                {
                    // User wants to schedule the next review date and move on
                    var scheduledDate = request.ScheduledDate ?? DateTime.UtcNow.AddHours(12);

                    context.Logger.LogInformation($"[Level1Strategy3] User chose to schedule review for atom {request.AtomId} at {scheduledDate}");

                    // Schedule the Level 1 review
                    await ScheduleLevel1Review(request.AtomId, scheduledDate, context);

                    // Clear remaining attempts since we're scheduling for later
                    await ClearRemainingAttempts(sessionId, request.AtomId, context);

                    return new Level1ContinueChoiceResponse
                    {
                        Success = true,
                        Message = $"Atom scheduled for review at {scheduledDate:yyyy-MM-dd HH:mm}. Moving to next atom.",
                        NextAction = "scheduled",
                        NextReviewDate = scheduledDate
                    };
                }
                else
                {
                    context.Logger.LogError($"[Level1Strategy3] Invalid choice: {request.Choice}");
                    return new Level1ContinueChoiceResponse
                    {
                        Success = false,
                        Message = "Invalid choice. Must be 'continue_later' or 'schedule_review'",
                        NextAction = "error"
                    };
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error processing continue choice: {ex.Message}");
                return new Level1ContinueChoiceResponse
                {
                    Success = false,
                    Message = $"Error processing choice: {ex.Message}",
                    NextAction = "error"
                };
            }
        }

        public async Task<Level1QuestionResponse> GenerateLevel1QuestionAsync(string sessionId, GenerateLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Enhanced] Generating Level 1 question for session: {sessionId}, atom: {request.AtomId}");

            try
            {
                // Get atom content
                var atomContent = await GetAtomContentAsync(request.AtomId, context);
                if (string.IsNullOrEmpty(atomContent))
                {
                    throw new InvalidOperationException($"No content found for atom {request.AtomId}");
                }

                // Get last question type to avoid repetition (unless user specifically wants a type)
                var lastQuestionType = await GetLastQuestionTypeAsync(request.AtomId, context);

                // Create preferences based on user's request
                var preferences = new Level1QuestionPreferencesRequest
                {
                    PreferredQuestionTypes = !string.IsNullOrEmpty(request.QuestionType)
                        ? new List<string> { request.QuestionType.ToLower() }
                        : request.PreferredQuestionTypes ?? new List<string>(),
                    DisabledQuestionTypes = request.DisabledQuestionTypes ?? new List<string>(),
                    ShowHints = request.ShowHints ?? true
                };

                context.Logger.LogInformation($"[Level1Enhanced] Request QuestionType: '{request.QuestionType}'");
                context.Logger.LogInformation($"[Level1Enhanced] Preferences PreferredQuestionTypes: [{string.Join(", ", preferences.PreferredQuestionTypes)}]");
                context.Logger.LogInformation($"[Level1Enhanced] Last question type: '{lastQuestionType}'");

                // Generate new question using enhanced system
                var question = await GenerateLevel1QuestionFromAtom(request.AtomId, atomContent, lastQuestionType, preferences, context);

                // Save question history to prevent repetition
                await SaveQuestionHistory(request.AtomId, 1, question.QuestionType, question.QuestionText, context);

                context.Logger.LogInformation($"[Level1Enhanced] Successfully generated {question.QuestionType} question for atom {request.AtomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Enhanced] Error generating Level 1 question: {ex}");
                throw;
            }
        }

        public async Task<Level1QuestionResponse> RegenerateLevel1QuestionAsync(string sessionId, RegenerateLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Regenerating Level 1 question for session: {sessionId}, atom: {request.AtomId}");

            try
            {
                // Get atom content
                var atomContent = await GetAtomContentAsync(request.AtomId, context);
                if (string.IsNullOrEmpty(atomContent))
                {
                    throw new InvalidOperationException($"No content found for atom {request.AtomId}");
                }

                // Get last question type to avoid repetition (unless user specifically wants to avoid it)
                var lastQuestionType = !string.IsNullOrEmpty(request.AvoidQuestionType)
                    ? request.AvoidQuestionType
                    : await GetLastQuestionTypeAsync(request.AtomId, context);

                // Create preferences based on user's request
                var preferences = new Level1QuestionPreferencesRequest
                {
                    PreferredQuestionTypes = request.PreferredQuestionTypes ?? new List<string>(),
                    DisabledQuestionTypes = !string.IsNullOrEmpty(request.AvoidQuestionType)
                        ? new List<string> { request.AvoidQuestionType }
                        : new List<string>(),
                    ShowHints = true
                };

                // Generate new question
                var question = await GenerateLevel1QuestionFromAtom(request.AtomId, atomContent, lastQuestionType, preferences, context);

                // Save question history to prevent repetition
                await SaveQuestionHistory(request.AtomId, 1, question.QuestionType, question.QuestionText, context);

                context.Logger.LogInformation($"[Level1] Successfully regenerated {question.QuestionType} question for atom {request.AtomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error regenerating Level 1 question: {ex}");
                throw;
            }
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
                    context.Logger.LogInformation($"[Level1Enhanced] Calling Python QuestionGenerationService with preferences: [{string.Join(", ", preferences?.PreferredQuestionTypes ?? new List<string>())}]");

                    var generatedQuestion = await _questionGenerationService.GenerateLevel1QuestionAsync(
                        atomId,
                        atomContent,
                        lastQuestionType,
                        preferences?.PreferredQuestionTypes,
                        context);

                    context.Logger.LogInformation($"[Level1Enhanced] Python service returned question type: '{generatedQuestion.QuestionType}'");
                    context.Logger.LogInformation($"[Level1Enhanced] Python service returned question text: '{generatedQuestion.Text?.Substring(0, Math.Min(50, generatedQuestion.Text?.Length ?? 0))}...'");

                    // Convert GeneratedQuestionData to Level1QuestionResponse
                    var level1Question = ConvertToLevel1QuestionResponse(generatedQuestion, context);

                    context.Logger.LogInformation($"[Level1Enhanced] After conversion, question type: '{level1Question.QuestionType}'");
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
                context.Logger.LogInformation($"[Level1Enhanced] Converting question - Input type: '{generatedQuestion.QuestionType}', Input text: '{generatedQuestion.Text?.Substring(0, Math.Min(50, generatedQuestion.Text?.Length ?? 0))}...'");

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

                context.Logger.LogInformation($"[Level1Enhanced] Converted question - Output type: '{response.QuestionType}', Output text: '{response.QuestionText?.Substring(0, Math.Min(50, response.QuestionText?.Length ?? 0))}...'");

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

                // Strategy 3: Select question type based on user preference or avoiding repetition (idea2.md)
                var questionType = SelectQuestionTypeAvoidingRepetition(lastQuestionType, preferences?.PreferredQuestionTypes);

                context.Logger.LogInformation($"[Level1Strategy3] Selected question type: {questionType} for atom {atomId}");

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
        /// Select question type based on user preference or avoiding repetition (Strategy 3 + idea2.md)
        /// </summary>
        private string SelectQuestionTypeAvoidingRepetition(string lastQuestionType, List<string> preferredTypes)
        {
            var availableTypes = _level1QuestionTypes.ToList();

            // Debug logging to help identify the issue
            var preferredTypesStr = preferredTypes != null ? string.Join(", ", preferredTypes) : "null";
            // Note: Using comment instead of logging to avoid performance impact

            // Strategy 3: If user has a specific preference (single type), use it directly
            if (preferredTypes?.Count == 1)
            {
                var userSelectedType = preferredTypes.First();

                // Log debug information to CloudWatch instead of Console
                // Note: This will help us debug the question type selection issue

                if (_level1QuestionTypes.Contains(userSelectedType))
                {
                    // User selection found - use it directly
                    return userSelectedType; // Use exactly what the user selected
                }
                else
                {
                    // User selection not found - this is the bug!
                    // Check if it's a case sensitivity issue
                    var userSelectedLower = userSelectedType.ToLower();
                    var matchingType = _level1QuestionTypes.FirstOrDefault(t => t.ToLower() == userSelectedLower);

                    if (matchingType != null)
                    {
                        // Found case-insensitive match
                        return matchingType;
                    }

                    // No match found - fall through to default logic
                }
            }

            // Apply preferences if specified (multiple types)
            if (preferredTypes?.Any() == true)
            {
                availableTypes = availableTypes.Intersect(preferredTypes).ToList();
                if (!availableTypes.Any())
                    availableTypes = _level1QuestionTypes.ToList(); // Fallback
            }

            // Remove last used type to avoid repetition (key Level1Idea requirement)
            // Only apply this if user hasn't specified a single preferred type
            if (preferredTypes?.Count != 1 && !string.IsNullOrEmpty(lastQuestionType) && availableTypes.Contains(lastQuestionType))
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
        /// Track atom attempt for Level 1 (3 attempts max, 1 correct needed to pass)
        /// </summary>
        private async Task<AtomAttempt> SaveAtomAttempt(string sessionId, string atomId, string userId, bool isCorrect, string questionType, int responseTimeMs, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Attempt] Saving attempt for atom {atomId}, correct: {isCorrect}");

                var attemptId = Guid.NewGuid().ToString();
                var timestamp = DateTime.UtcNow;

                var atomAttempt = new AtomAttempt
                {
                    AttemptId = attemptId,
                    SessionId = sessionId,
                    AtomId = atomId,
                    UserId = userId,
                    Level = 1,
                    QuestionType = questionType,
                    IsCorrect = isCorrect,
                    ResponseTimeMs = responseTimeMs,
                    AttemptNumber = await GetNextAttemptNumber(sessionId, atomId, context),
                    Timestamp = timestamp,
                    SessionDate = timestamp.ToString("yyyy-MM-dd")
                };

                // Save attempt to DynamoDB
                await SaveAttemptToDatabase(atomAttempt, context);

                context.Logger.LogInformation($"[Level1Attempt] Successfully saved attempt {attemptId} for atom {atomId}");
                return atomAttempt;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Failed to save atom attempt: {ex.Message}");
                throw; // This is critical for tracking progress
            }
        }

        /// <summary>
        /// Get the next attempt number for an atom in this session
        /// </summary>
        private async Task<int> GetNextAttemptNumber(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                // Query existing attempts for this atom in this session
                var existingAttempts = await GetAtomAttemptsInSession(sessionId, atomId, context);
                return existingAttempts.Count + 1;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Error getting attempt number: {ex.Message}");
                return 1; // Default to first attempt
            }
        }

        /// <summary>
        /// Get all attempts for an atom in a specific session
        /// </summary>
        private async Task<List<AtomAttempt>> GetAtomAttemptsInSession(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                // This would query the AtomAttempts table
                // For now, return empty list - implement based on your repository pattern
                return new List<AtomAttempt>();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Error getting atom attempts: {ex.Message}");
                return new List<AtomAttempt>();
            }
        }

        /// <summary>
        /// Save attempt to DynamoDB AtomAttempts table
        /// </summary>
        private async Task SaveAttemptToDatabase(AtomAttempt attempt, ILambdaContext context)
        {
            try
            {
                var item = new Dictionary<string, AttributeValue>
                {
                    ["AttemptId"] = new AttributeValue { S = attempt.AttemptId },
                    ["SessionId"] = new AttributeValue { S = attempt.SessionId },
                    ["AtomId"] = new AttributeValue { S = attempt.AtomId },
                    ["UserId"] = new AttributeValue { S = attempt.UserId },
                    ["Level"] = new AttributeValue { N = attempt.Level.ToString() },
                    ["QuestionType"] = new AttributeValue { S = attempt.QuestionType },
                    ["IsCorrect"] = new AttributeValue { BOOL = attempt.IsCorrect },
                    ["ResponseTimeMs"] = new AttributeValue { N = attempt.ResponseTimeMs.ToString() },
                    ["AttemptNumber"] = new AttributeValue { N = attempt.AttemptNumber.ToString() },
                    ["Timestamp"] = new AttributeValue { S = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ") },
                    ["SessionDate"] = new AttributeValue { S = attempt.SessionDate }
                };

                var putRequest = new PutItemRequest
                {
                    TableName = "AtomAttempts",
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(putRequest);
                context.Logger.LogInformation($"[Level1Attempt] Saved attempt {attempt.AttemptId} to database");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Error saving attempt to database: {ex.Message}");
                throw;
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

        // Missing Interface Methods Implementation

        public async Task<Level1QuestionResponse> GetNextLevel1QuestionAsync(string sessionId, NextLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Strategy3] Getting next Level 1 question for session: {sessionId}");

            try
            {
                // Strategy 3: Generate question based on user's preferred type if specified
                var preferences = new Level1QuestionPreferencesRequest
                {
                    SessionId = sessionId,
                    PreferredQuestionTypes = !string.IsNullOrEmpty(request.PreferredQuestionType)
                        ? new List<string> { request.PreferredQuestionType }
                        : new List<string>(),
                    ShowHints = true
                };

                return await GetLevel1QuestionAsync(sessionId, request.CurrentAtomId, preferences, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error getting next question: {ex.Message}");
                throw;
            }
        }

        public async Task<EndLevel1SessionResponse> EndLevel1SessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Strategy3] Ending Level 1 session: {sessionId}");

            try
            {
                // Get session progress for summary
                var progress = await CalculateSessionProgress(sessionId, context);

                // Calculate performance metrics
                var performance = new Level1PerformanceMetrics
                {
                    TotalQuestions = progress.TotalAnswers,
                    CorrectAnswers = progress.CorrectAnswers,
                    AverageResponseTime = 0 // Would need to calculate from session data
                };

                var accuracyRate = progress.TotalAnswers > 0 ? (double)progress.CorrectAnswers / progress.TotalAnswers : 0;

                return new EndLevel1SessionResponse
                {
                    SessionId = sessionId,
                    FinalProgress = progress,
                    FinalMetrics = performance,
                    SessionSummary = $"Completed {progress.CompletedAtoms}/{progress.TotalAtoms} atoms with {progress.CorrectAnswers}/{progress.TotalAnswers} correct answers ({accuracyRate:P0} accuracy)",
                    Achievements = GenerateAchievements(progress, accuracyRate),
                    AreasForImprovement = GenerateImprovementAreas(progress, accuracyRate),
                    NextRecommendedSession = DateTime.UtcNow.AddDays(1),
                    NextLevelReadiness = DetermineNextLevelReadiness(accuracyRate)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error ending session: {ex.Message}");
                throw;
            }
        }

        public async Task<Level1SessionAnalyticsResponse> GetLevel1SessionAnalyticsAsync(string sessionId, Level1SessionAnalyticsRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Strategy3] Getting analytics for session: {sessionId}");

            try
            {
                // Use repository method to get analytics
                return await _reviewSessionRepository.GetLevel1SessionAnalyticsAsync(sessionId, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error getting analytics: {ex.Message}");
                throw;
            }
        }

        public async Task<StartLevel1ReviewSessionResponse> GetLevel1SessionStatusAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Strategy3] Getting session status for: {sessionId}");

            try
            {
                // Get current session progress
                var progress = await CalculateSessionProgress(sessionId, context);

                // Create a status response based on current progress
                return new StartLevel1ReviewSessionResponse
                {
                    SessionId = sessionId,
                    AtomsToReview = new List<AtomForLevelReview>(), // Would need to retrieve from session data
                    TotalAtoms = progress.TotalAtoms,
                    EstimatedTimeMinutes = (progress.TotalAtoms - progress.CompletedAtoms) * 2,
                    CurrentAtomId = "", // Would need to retrieve from session data
                    CurrentQuestion = null, // Would need to retrieve current question
                    Message = $"Session in progress: {progress.CompletedAtoms}/{progress.TotalAtoms} atoms completed",
                    Progress = progress,
                    Settings = new Level1SessionSettings
                    {
                        ShowHints = true,
                        MaxAttemptsPerAtom = 3,
                        AutoProgressOnCorrect = true
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error getting session status: {ex.Message}");
                throw;
            }
        }

        // Strategy 3 Implementation Methods

        /// <summary>
        /// Get current attempt count for an atom in this session (Strategy 3)
        /// </summary>
        private async Task<int> GetAtomAttemptCount(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Getting attempt count for session: {sessionId}, atom: {atomId}");

                // Use repository to get attempt count for this atom in this session
                var attemptCount = await _reviewSessionRepository.GetAtomAttemptCountAsync(sessionId, atomId, context);

                context.Logger.LogInformation($"[Level1Strategy3] Found {attemptCount} attempts for atom {atomId}");
                return attemptCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error getting attempt count: {ex.Message}");
                return 0; // Default to 0 attempts on error
            }
        }

        /// <summary>
        /// Record an attempt for an atom (Strategy 3)
        /// </summary>
        private async Task RecordAttempt(string sessionId, string atomId, string userAnswer, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Recording attempt for session: {sessionId}, atom: {atomId}");

                var currentAttemptCount = await GetAtomAttemptCount(sessionId, atomId, context);

                var attempt = new AtomAttempt
                {
                    SessionId = sessionId,
                    AtomId = atomId,
                    AttemptNumber = currentAttemptCount + 1,
                    UserAnswer = userAnswer,
                    Timestamp = DateTime.UtcNow,
                    QuestionType = "level1", // This will be updated with specific type when available
                    ResponseTimeMs = 0, // Will be updated when we have response time data
                    RequestedHint = false, // Will be updated when we have hint data
                    IsCorrect = false // Will be updated after evaluation
                };

                await _reviewSessionRepository.SaveAtomAttemptAsync(attempt, context);
                context.Logger.LogInformation($"[Level1Strategy3] Successfully recorded attempt #{attempt.AttemptNumber} for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error recording attempt: {ex.Message}");
                // Continue execution - attempt tracking is not critical for core functionality
            }
        }

        /// <summary>
        /// Determine next action based on Strategy 3 logic
        /// </summary>
        private string DetermineStrategy3NextAction(bool isCorrect, int attemptCount, int maxAttempts)
        {
            if (isCorrect)
            {
                return "continue"; // Move to next atom or complete Level 1
            }
            else
            {
                if (attemptCount >= maxAttempts)
                {
                    return "skip"; // Max attempts reached, skip to next atom
                }
                else
                {
                    return "retry"; // Allow retry with same or different question type
                }
            }
        }

        /// <summary>
        /// Calculate review interval based on Strategy 3 logic
        /// </summary>
        private TimeSpan CalculateStrategy3ReviewInterval(bool isCorrect, int attemptCount)
        {
            if (isCorrect)
            {
                // Correct answer - schedule based on attempt count
                return attemptCount switch
                {
                    1 => TimeSpan.FromDays(3),    // Correct on first try: 3 days
                    2 or 3 => TimeSpan.FromDays(1), // Correct after 2-3 tries: 1-2 days
                    _ => TimeSpan.FromDays(1)     // Fallback: 1 day
                };
            }
            else
            {
                // Incorrect answer - short review interval
                return TimeSpan.FromHours(12); // Review in 12 hours
            }
        }

        /// <summary>
        /// Generate Strategy 3 specific feedback
        /// </summary>
        private string GenerateStrategy3Feedback(bool isCorrect, int attemptCount, int maxAttempts)
        {
            if (isCorrect)
            {
                return attemptCount switch
                {
                    1 => "🎯 Perfect! You got it right on the first try! Level 1 completed.",
                    2 => "✅ Great! You got it right on the second try! Level 1 completed.",
                    3 => "👏 Well done! You got it right on the third try! Level 1 completed.",
                    _ => "🌟 Excellent! Level 1 completed!"
                };
            }
            else
            {
                var attemptsLeft = maxAttempts - attemptCount;
                if (attemptsLeft > 0)
                {
                    return $"❌ Not quite right. You have {attemptsLeft} attempt(s) left. Try again or choose a different question type!";
                }
                else
                {
                    return "❌ Maximum attempts reached. This atom will be scheduled for review in 12 hours.";
                }
            }
        }

        /// <summary>
        /// Format review interval for display
        /// </summary>
        private string FormatReviewInterval(TimeSpan interval)
        {
            if (interval.TotalDays >= 1)
                return $"{(int)interval.TotalDays} day(s)";
            else if (interval.TotalHours >= 1)
                return $"{(int)interval.TotalHours} hour(s)";
            else
                return "Less than 1 hour";
        }

        /// <summary>
        /// Generate achievements based on session performance
        /// </summary>
        private List<string> GenerateAchievements(Level1SessionProgress progress, double accuracyRate)
        {
            var achievements = new List<string>();

            if (accuracyRate >= 0.9)
                achievements.Add("🏆 Excellent Performance - 90%+ accuracy!");
            else if (accuracyRate >= 0.8)
                achievements.Add("🎯 Great Job - 80%+ accuracy!");
            else if (accuracyRate >= 0.7)
                achievements.Add("👍 Good Work - 70%+ accuracy!");

            if (progress.CompletedAtoms >= 10)
                achievements.Add("💪 Persistence - Completed 10+ atoms!");
            else if (progress.CompletedAtoms >= 5)
                achievements.Add("🚀 Progress - Completed 5+ atoms!");

            if (achievements.Count == 0)
                achievements.Add("📚 Learning in Progress - Keep practicing!");

            return achievements;
        }

        /// <summary>
        /// Generate improvement areas based on session performance
        /// </summary>
        private List<string> GenerateImprovementAreas(Level1SessionProgress progress, double accuracyRate)
        {
            var improvements = new List<string>();

            if (accuracyRate < 0.7)
                improvements.Add("Focus on understanding key concepts before moving to next level");

            if (progress.TotalAnswers > 0 && progress.CorrectAnswers == 0)
                improvements.Add("Review the study material and try different question types");

            if (improvements.Count == 0)
                improvements.Add("Continue practicing to maintain your excellent performance");

            return improvements;
        }

        /// <summary>
        /// Determine readiness for next level based on performance
        /// </summary>
        private string DetermineNextLevelReadiness(double accuracyRate)
        {
            if (accuracyRate >= 0.8)
                return "ready";
            else if (accuracyRate >= 0.6)
                return "needs_more_practice";
            else
                return "not_ready";
        }

        /// <summary>
        /// Schedule Level 1 review for an atom
        /// </summary>
        private async Task ScheduleLevel1Review(string atomId, DateTime nextReviewDate, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Scheduling Level 1 review for atom {atomId} at {nextReviewDate}");

                var updateExpression = "SET NextLevel1ReviewDate = :nextDate, Level1Status = :status, UpdatedAt = :updatedAt";
                var expressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":nextDate"] = new AttributeValue { S = nextReviewDate.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    [":status"] = new AttributeValue { S = "Failed" },
                    [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                };

                var updateRequest = new UpdateItemRequest
                {
                    TableName = _atomsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                    },
                    UpdateExpression = updateExpression,
                    ExpressionAttributeValues = expressionAttributeValues
                };

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                context.Logger.LogInformation($"[Level1Strategy3] Successfully scheduled Level 1 review for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error scheduling Level 1 review: {ex.Message}");
                // Don't throw - this is not critical for the main flow
            }
        }

        /// <summary>
        /// Store remaining attempts for an atom in this session
        /// </summary>
        private async Task StoreRemainingAttempts(string sessionId, string atomId, int remainingAttempts, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Storing {remainingAttempts} remaining attempts for atom {atomId} in session {sessionId}");

                // Use a composite key that works with the existing table structure
                var compositeKey = $"REMAINING_ATTEMPTS#{sessionId}#{atomId}";

                var item = new Dictionary<string, AttributeValue>
                {
                    ["SessionId"] = new AttributeValue { S = compositeKey },
                    ["RemainingAttempts"] = new AttributeValue { N = remainingAttempts.ToString() },
                    ["AtomId"] = new AttributeValue { S = atomId },
                    ["OriginalSessionId"] = new AttributeValue { S = sessionId },
                    ["UpdatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["TTL"] = new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddDays(7)).ToUnixTimeSeconds().ToString() }
                };

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = _sessionProgressTableName,
                    Item = item
                });

                context.Logger.LogInformation($"[Level1Strategy3] Successfully stored remaining attempts for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error storing remaining attempts: {ex.Message}");
                // Don't throw - this is not critical for the main flow
            }
        }

        /// <summary>
        /// Get remaining attempts for an atom in this session
        /// </summary>
        private async Task<int?> GetRemainingAttempts(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Getting remaining attempts for atom {atomId} in session {sessionId}");

                // Use the same composite key format
                var compositeKey = $"REMAINING_ATTEMPTS#{sessionId}#{atomId}";

                var response = await _dynamoDbClient.GetItemAsync(new GetItemRequest
                {
                    TableName = _sessionProgressTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = compositeKey }
                    }
                });

                if (response.IsItemSet && response.Item.ContainsKey("RemainingAttempts"))
                {
                    var remainingAttempts = int.Parse(response.Item["RemainingAttempts"].N);
                    context.Logger.LogInformation($"[Level1Strategy3] Found {remainingAttempts} remaining attempts for atom {atomId}");
                    return remainingAttempts;
                }

                context.Logger.LogInformation($"[Level1Strategy3] No remaining attempts found for atom {atomId}");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error getting remaining attempts: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Clear remaining attempts for an atom (when completed or all attempts used)
        /// </summary>
        private async Task ClearRemainingAttempts(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Strategy3] Clearing remaining attempts for atom {atomId} in session {sessionId}");

                // Use the same composite key format
                var compositeKey = $"REMAINING_ATTEMPTS#{sessionId}#{atomId}";

                await _dynamoDbClient.DeleteItemAsync(new DeleteItemRequest
                {
                    TableName = _sessionProgressTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = compositeKey }
                    }
                });

                context.Logger.LogInformation($"[Level1Strategy3] Successfully cleared remaining attempts for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Strategy3] Error clearing remaining attempts: {ex.Message}");
                // Don't throw - this is not critical for the main flow
            }
        }
    }
}
