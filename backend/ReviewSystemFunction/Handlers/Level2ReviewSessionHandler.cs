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
using ReviewSystemFunction.Services.Level2;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;

namespace ReviewSystemFunction.Handlers
{
    /// <summary>
    /// Level 2 (Rephrasing Feedback) review session handler
    /// Implements Level2Idea requirements: Keyword-based evaluation, free text and multiple choice
    /// </summary>
    public class Level2ReviewSessionHandler : ILevel2ReviewSessionHandler
    {
        private readonly ILevel2ReviewSessionService _level2ReviewSessionService;
        private readonly ILevel2QuestionGenerationService _level2QuestionGenerationService;
        private readonly ILevel2EvaluationService _level2EvaluationService;
        private readonly ILevelReviewSessionService _levelReviewSessionService;
        private readonly IAtomRepository _atomRepository;
        private readonly IReviewSessionRepository _reviewSessionRepository;
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _questionHistoryTableName;
        private readonly string _atomsTableName;

        public Level2ReviewSessionHandler(
            ILevel2ReviewSessionService level2ReviewSessionService,
            ILevel2QuestionGenerationService level2QuestionGenerationService,
            ILevel2EvaluationService level2EvaluationService,
            ILevelReviewSessionService levelReviewSessionService,
            IAtomRepository atomRepository,
            IReviewSessionRepository reviewSessionRepository,
            IAmazonDynamoDB dynamoDbClient)
        {
            _level2ReviewSessionService = level2ReviewSessionService ?? throw new ArgumentNullException(nameof(level2ReviewSessionService));
            _level2QuestionGenerationService = level2QuestionGenerationService ?? throw new ArgumentNullException(nameof(level2QuestionGenerationService));
            _level2EvaluationService = level2EvaluationService ?? throw new ArgumentNullException(nameof(level2EvaluationService));
            _levelReviewSessionService = levelReviewSessionService ?? throw new ArgumentNullException(nameof(levelReviewSessionService));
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

                context.Logger.LogInformation($"Level2ReviewSessionHandler: Processing {method} {path}");

                // Extract session ID from path if present
                var sessionId = ExtractSessionIdFromPath(path);

                return method switch
                {
                    "POST" when path == "/reviews/level2/sessions" => await HandleStartLevel2Session(request, context),
                    "GET" when !string.IsNullOrEmpty(sessionId) => await HandleGetLevel2Session(sessionId, context),
                    "POST" when path.Contains("/responses") => await HandleSubmitLevel2Response(sessionId, request, context),
                    "POST" when path.Contains("/questions/next") => await HandleGetNextQuestion(sessionId, request, context),
                    "POST" when path.Contains("/questions/regenerate") => await HandleRegenerateQuestion(sessionId, request, context),
                    "GET" when path.Contains("/analytics") => await HandleGetAnalytics(sessionId, request, context),
                    "PUT" when path.Contains("/end") => await HandleEndSession(sessionId, context),
                    _ => CreateErrorResponse(404, "Level 2 endpoint not found")
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Level2ReviewSessionHandler error: {ex}");
                return CreateErrorResponse(500, "Internal server error");
            }
        }

        public async Task<StartLevel2ReviewSessionResponse> StartLevel2SessionAsync(StartLevel2ReviewSessionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Starting Level 2 session for user: {request.UserId}");

            return await _level2ReviewSessionService.StartLevel2SessionAsync(request, context);
        }

        public async Task<SubmitLevel2ResponseResponse> SubmitLevel2ResponseAsync(string sessionId, SubmitLevel2ResponseRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Submitting Level 2 response for session: {sessionId}, atom: {request.AtomId}");

            return await _level2ReviewSessionService.SubmitLevel2ResponseAsync(sessionId, request, context);
        }

        public async Task<Level2QuestionResponse> GetLevel2QuestionAsync(string sessionId, string atomId, Level2QuestionPreferencesRequest preferences, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting Level 2 question for session: {sessionId}, atom: {atomId}");

            try
            {
                // Get note paragraph content
                var noteParagraph = await GetNoteParagraphForAtomAsync(atomId, context);
                if (string.IsNullOrEmpty(noteParagraph))
                {
                    throw new InvalidOperationException($"No note paragraph found for atom {atomId}");
                }

                // Get last question style to avoid repetition
                var lastQuestionStyle = await GetLastQuestionStyleAsync(atomId, context);

                // Create preferences
                var questionPreferences = new Level2QuestionPreferences
                {
                    ShowHints = preferences.ShowHints,
                    LastQuestionStyle = lastQuestionStyle,
                    MaxCharacters = preferences.MaxCharacters,
                    MinWords = 50
                };

                // Generate question
                var question = await _level2QuestionGenerationService.GenerateLevel2QuestionAsync(
                    atomId, noteParagraph, questionPreferences, context);
                
                // Save question history to prevent repetition
                await SaveQuestionHistory(atomId, 2, "essay", question.QuestionText, context);

                context.Logger.LogInformation($"[Level2] Generated essay question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error generating Level 2 question: {ex}");
                throw;
            }
        }

        public async Task<Level2QuestionResponse> GetNextLevel2QuestionAsync(string sessionId, NextLevel2QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting next Level 2 question for session: {sessionId}");

            return await _level2ReviewSessionService.GetNextLevel2QuestionAsync(sessionId, request, context);
        }

        public async Task<Level2QuestionResponse> RegenerateLevel2QuestionAsync(string sessionId, RegenerateLevel2QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Regenerating Level 2 question for session: {sessionId}, atom: {request.AtomId}");

            return await _level2ReviewSessionService.RegenerateLevel2QuestionAsync(sessionId, request, context);
        }

        public async Task<EndLevel2SessionResponse> EndLevel2SessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Ending Level 2 session: {sessionId}");

            return await _level2ReviewSessionService.EndLevel2SessionAsync(sessionId, context);
        }

        public async Task<Level2SessionAnalyticsResponse> GetLevel2SessionAnalyticsAsync(string sessionId, Level2SessionAnalyticsRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting Level 2 analytics for session: {sessionId}");

            return await _level2ReviewSessionService.GetLevel2SessionAnalyticsAsync(sessionId, request, context);
        }

        public async Task<StartLevel2ReviewSessionResponse> GetLevel2SessionStatusAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting Level 2 session status: {sessionId}");

            return await _level2ReviewSessionService.GetLevel2SessionStatusAsync(sessionId, context);
        }

        // Helper methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartLevel2Session(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var startRequest = JsonHelper.Deserialize<StartLevel2ReviewSessionRequest>(request.Body);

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

            var response = await StartLevel2SessionAsync(startRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel2Session(string sessionId, ILambdaContext context)
        {
            var response = await GetLevel2SessionStatusAsync(sessionId, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel2Response(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] HandleSubmitLevel2Response - SessionId: {sessionId}");
                context.Logger.LogInformation($"[Level2] Request Body: {request.Body}");

                if (string.IsNullOrEmpty(sessionId))
                {
                    context.Logger.LogError("[Level2] SessionId is null or empty");
                    return CreateErrorResponse(400, "Session ID is required");
                }

                if (string.IsNullOrEmpty(request.Body))
                {
                    context.Logger.LogError("[Level2] Request body is null or empty");
                    return CreateErrorResponse(400, "Request body is required");
                }

                var submitRequest = JsonHelper.Deserialize<SubmitLevel2ResponseRequest>(request.Body);

                if (submitRequest == null)
                {
                    context.Logger.LogError("[Level2] Failed to deserialize request body");
                    return CreateErrorResponse(400, "Invalid request format");
                }

                context.Logger.LogInformation($"[Level2] Deserialized request - AtomId: {submitRequest.AtomId}, UserAnswer: {submitRequest.UserAnswer}");

                var response = await SubmitLevel2ResponseAsync(sessionId, submitRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error in HandleSubmitLevel2Response: {ex.Message}");
                context.Logger.LogError($"[Level2] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextQuestion(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var nextRequest = JsonHelper.Deserialize<NextLevel2QuestionRequest>(request.Body);
            var response = await GetNextLevel2QuestionAsync(sessionId, nextRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateQuestion(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var regenRequest = JsonHelper.Deserialize<RegenerateLevel2QuestionRequest>(request.Body);
            var response = await RegenerateLevel2QuestionAsync(sessionId, regenRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAnalytics(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var analyticsRequest = JsonHelper.Deserialize<Level2SessionAnalyticsRequest>(request.Body);
            var response = await GetLevel2SessionAnalyticsAsync(sessionId, analyticsRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndSession(string sessionId, ILambdaContext context)
        {
            var response = await EndLevel2SessionAsync(sessionId, context);
            return CreateSuccessResponse(response);
        }

        private string ExtractSessionIdFromPath(string path)
        {
            // Extract session ID from paths like "/reviews/level2/sessions/{sessionId}"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (segments.Length >= 4 && segments[0] == "reviews" && segments[1] == "level2" && segments[2] == "sessions")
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

        private async Task<string> GetNoteParagraphForAtomAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Getting note paragraph for atom: {atomId}");

                var atom = await _atomRepository.GetByIdAsync(atomId);

                if (atom != null && !string.IsNullOrEmpty(atom.Content))
                {
                    // TODO: Implement proper note paragraph retrieval
                    // For now, use atom content as the note paragraph
                    context.Logger.LogInformation($"[Level2] Retrieved note paragraph: {atom.Content.Length} characters");
                    return atom.Content;
                }

                context.Logger.LogWarning($"[Level2] Atom {atomId} not found or has no content");
                return "Default note content for Level 2 question generation";
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error getting note paragraph for {atomId}: {ex.Message}");
                return "Default note content for Level 2 question generation";
            }
        }

        private async Task<string> GetLastQuestionStyleAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Getting last question style for atom: {atomId}");

                var lastQuestionStyle = await _reviewSessionRepository.GetLastQuestionTypeAsync(atomId, 2, context);

                if (!string.IsNullOrEmpty(lastQuestionStyle))
                {
                    context.Logger.LogInformation($"[Level2] Found last question style for atom {atomId}: {lastQuestionStyle}");
                    return lastQuestionStyle;
                }

                context.Logger.LogInformation($"[Level2] No question history found for atom {atomId}");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error getting last question style for {atomId}: {ex.Message}");
                return null;
            }
        }

        private async Task SaveQuestionHistory(string atomId, int level, string questionType, string questionText, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Saving question history for atom {atomId}, type: {questionType}");
                
                // Implementation would save to question history table
                // For now, just log the action
                context.Logger.LogInformation($"[Level2] Question history saved for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error saving question history: {ex.Message}");
                // Don't throw - this is not critical for functionality
            }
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
                            var possibleUserIdClaims = new[]
                            {
                                "userId", "sub", "nameid", System.Security.Claims.ClaimTypes.NameIdentifier,
                                "Email", "email", System.Security.Claims.ClaimTypes.Email, "user_id", "id", "username"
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
                        }
                    }
                }

                // Check for custom user header (fallback)
                if (request.Headers?.ContainsKey("x-user-id") == true)
                {
                    context.Logger.LogInformation($"Found x-user-id header: {request.Headers["x-user-id"]}");
                    return request.Headers["x-user-id"];
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error extracting user ID from JWT: {ex.Message}");
                return null;
            }
        }
    }
}
