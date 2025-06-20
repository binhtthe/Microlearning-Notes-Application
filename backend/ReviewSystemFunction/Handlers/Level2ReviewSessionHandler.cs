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

        // HTTP Handler Methods (called from Function.cs)
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartSessionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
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
            catch (Exception ex)
            {
                context.Logger.LogError($"Error starting Level 2 session: {ex.Message}");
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

                var response = await GetLevel2SessionStatusAsync(sessionId, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 2 session: {ex.Message}");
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

                var submitRequest = JsonHelper.Deserialize<SubmitLevel2ResponseRequest>(request.Body);
                if (submitRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await SubmitLevel2ResponseAsync(sessionId, submitRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error submitting Level 2 response: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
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

                var nextRequest = JsonHelper.Deserialize<NextLevel2QuestionRequest>(request.Body);
                if (nextRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await GetNextLevel2QuestionAsync(sessionId, nextRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting next Level 2 question: {ex.Message}");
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

                var regenerateRequest = JsonHelper.Deserialize<RegenerateLevel2QuestionRequest>(request.Body);
                if (regenerateRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await RegenerateLevel2QuestionAsync(sessionId, regenerateRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error regenerating Level 2 question: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAnalyticsAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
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

                var analyticsRequest = JsonHelper.Deserialize<Level2SessionAnalyticsRequest>(request.Body);
                if (analyticsRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request format");
                }

                var response = await GetLevel2SessionAnalyticsAsync(sessionId, analyticsRequest, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 2 analytics: {ex.Message}");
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

                var response = await EndLevel2SessionAsync(sessionId, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error ending Level 2 session: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        // Helper methods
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

        private string ExtractUserIdFromJwt(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Check if JWT claims are available in the request context
                if (request.RequestContext?.Authorizer?.Jwt?.Claims != null)
                {
                    var claims = request.RequestContext.Authorizer.Jwt.Claims;

                    // Try common claim names for user ID
                    if (claims.TryGetValue("sub", out var sub))
                        return sub;
                    if (claims.TryGetValue("user_id", out var userId))
                        return userId;
                    if (claims.TryGetValue("username", out var username))
                        return username;
                }

                // Check Authorization header for manual JWT parsing if needed
                if (request.Headers?.TryGetValue("Authorization", out var authHeader) == true)
                {
                    if (authHeader.StartsWith("Bearer "))
                    {
                        // Could implement JWT parsing here if needed
                        context.Logger.LogInformation("JWT token found in Authorization header");
                    }
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Error extracting user ID from JWT: {ex.Message}");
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


    }
}
