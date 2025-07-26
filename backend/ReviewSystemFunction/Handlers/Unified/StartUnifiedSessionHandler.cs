using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Common.Helpers;
using ReviewSystemFunction.Services.Unified;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Unified
{
    /// <summary>
    /// Handler for starting a new unified review session
    /// Replaces individual Level 1/2/3 session start endpoints
    /// Endpoint: POST /reviews/sessions
    /// </summary>
    public class StartUnifiedSessionHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public StartUnifiedSessionHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService;
        }

        /// <summary>
        /// Handle the start unified session request
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[StartUnifiedSession] Processing start unified session request");

            try
            {
                // Parse request body first to get userId
                var startRequest = ParseStartSessionRequest(request.Body, context);
                if (startRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request body or missing userId", context);
                }

                // Validate userId is provided
                if (string.IsNullOrEmpty(startRequest.UserId))
                {
                    return CreateErrorResponse(400, "UserId is required in request body", context);
                }

                // Handle restart functionality
                if (!string.IsNullOrEmpty(startRequest.RestartSessionId))
                {
                    if (!string.IsNullOrEmpty(startRequest.NoteId))
                    {
                        context.Logger.LogInformation($"[StartUnifiedSession] Restarting note-specific session {startRequest.RestartSessionId} for user: {startRequest.UserId}, note: {startRequest.NoteId}");

                        // Restart note-specific session
                        var restartResponse = await _unifiedReviewService.RestartNoteSpecificSessionAsync(startRequest, context);
                        return CreateSuccessResponse(restartResponse, "Note-specific session restarted successfully", context);
                    }
                    else
                    {
                        return CreateErrorResponse(400, "NoteId is required when restarting note-specific sessions", context);
                    }
                }

                // Determine session type based on noteId parameter
                if (!string.IsNullOrEmpty(startRequest.NoteId))
                {
                    context.Logger.LogInformation($"[StartUnifiedSession] Starting note-specific session for user: {startRequest.UserId}, note: {startRequest.NoteId}");

                    // Start note-specific session
                    var sessionResponse = await _unifiedReviewService.StartNoteSpecificSessionAsync(startRequest, context);
                    return CreateSuccessResponse(sessionResponse, "Note-specific session started successfully", context);
                }
                else
                {
                    context.Logger.LogInformation($"[StartUnifiedSession] Starting daily session for user: {startRequest.UserId} with {startRequest.MaxAtoms} atoms");

                    // Start daily priority-based session
                    var sessionResponse = await _unifiedReviewService.StartUnifiedSessionAsync(startRequest, context);
                    return CreateSuccessResponse(sessionResponse, "Unified session started successfully", context);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error starting session: {ex.Message}");
                context.Logger.LogError($"[StartUnifiedSession] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        /// <summary>
        /// Create a success response for session creation
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse(UnifiedSessionResponse sessionResponse, string message, ILambdaContext context)
        {
            var apiResponse = new ApiResponse<UnifiedSessionResponse>
            {
                Success = true,
                Data = sessionResponse,
                Message = message,
                Timestamp = DateTime.UtcNow
            };

            // Serialize using JsonHelper to ensure camelCase formatting
            var jsonBody = JsonHelper.Serialize(apiResponse);

            // Log the actual JSON output for debugging
            context.Logger.LogInformation($"[StartUnifiedSession] Response JSON: {jsonBody}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = jsonBody,
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "POST, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }

        /// <summary>
        /// Create an error response
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message, ILambdaContext context)
        {
            context.Logger.LogError($"[StartUnifiedSession] Returning error response: {statusCode} - {message}");

            var errorResponse = new ApiResponse<object>
            {
                Success = false,
                Data = null,
                Message = message,
                Timestamp = DateTime.UtcNow
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Body = JsonHelper.Serialize(errorResponse),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "POST, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }



        /// <summary>
        /// Parse the start session request from JSON body
        /// </summary>
        private StartUnifiedSessionRequest ParseStartSessionRequest(string requestBody, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(requestBody))
                {
                    context.Logger.LogError("[StartUnifiedSession] Request body is empty - userId is required");
                    return null;
                }

                // Parse as JsonDocument to properly handle System.Text.Json
                using var document = JsonDocument.Parse(requestBody);
                var root = document.RootElement;

                // Extract userId from request body
                if (!root.TryGetProperty("userId", out var userIdElement) || userIdElement.ValueKind != JsonValueKind.String)
                {
                    context.Logger.LogError("[StartUnifiedSession] userId not found in request body");
                    return null;
                }

                var userId = userIdElement.GetString();
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("[StartUnifiedSession] userId is empty in request body");
                    return null;
                }

                var startRequest = new StartUnifiedSessionRequest
                {
                    UserId = userId,
                    MaxAtoms = root.TryGetProperty("maxAtoms", out var maxAtomsElement) && maxAtomsElement.ValueKind == JsonValueKind.Number
                        ? maxAtomsElement.GetInt32()
                        : 15,
                    Settings = new UnifiedSessionSettings(),
                    // Extract optional noteId for note-specific sessions
                    NoteId = root.TryGetProperty("noteId", out var noteIdElement) && noteIdElement.ValueKind == JsonValueKind.String
                        ? noteIdElement.GetString()
                        : null,
                    // Extract optional restartSessionId for restarting sessions
                    RestartSessionId = root.TryGetProperty("restartSessionId", out var restartElement) && restartElement.ValueKind == JsonValueKind.String
                        ? restartElement.GetString()
                        : null
                };

                // Parse settings if provided
                if (root.TryGetProperty("settings", out var settingsElement) && settingsElement.ValueKind == JsonValueKind.Object)
                {
                    startRequest.Settings = new UnifiedSessionSettings
                    {
                        // Level 1 settings
                        ShowHints = settingsElement.TryGetProperty("showHints", out var showHintsElement) ? showHintsElement.GetBoolean() : true,
                        PreferredQuestionTypes = new List<string>(), // TODO: Parse array if needed
                        DisabledQuestionTypes = new List<string>(), // TODO: Parse array if needed
                        MaxAttemptsPerAtom = settingsElement.TryGetProperty("maxAttemptsPerAtom", out var maxAttemptsElement) && maxAttemptsElement.ValueKind == JsonValueKind.Number
                            ? maxAttemptsElement.GetInt32()
                            : 3,
                        AutoProgressOnCorrect = settingsElement.TryGetProperty("autoProgressOnCorrect", out var autoProgressElement) ? autoProgressElement.GetBoolean() : true,

                        // Level 2 settings
                        UseAIEvaluation = settingsElement.TryGetProperty("useAIEvaluation", out var useAIElement) ? useAIElement.GetBoolean() : true,
                        MinWordCount = settingsElement.TryGetProperty("minWordCount", out var minWordElement) && minWordElement.ValueKind == JsonValueKind.Number
                            ? minWordElement.GetInt32()
                            : 50,
                        MaxCharacters = settingsElement.TryGetProperty("maxCharacters", out var maxCharsElement) && maxCharsElement.ValueKind == JsonValueKind.Number
                            ? maxCharsElement.GetInt32()
                            : 2000,

                        // Level 3 settings
                        UseRAGContext = settingsElement.TryGetProperty("useRAGContext", out var useRAGElement) ? useRAGElement.GetBoolean() : true,
                        PreferredDifficultyLevel = settingsElement.TryGetProperty("preferredDifficultyLevel", out var difficultyElement) && difficultyElement.ValueKind == JsonValueKind.String
                            ? difficultyElement.GetString() ?? "medium"
                            : "medium",
                        DisabledLevel3QuestionTypes = new List<string>(), // TODO: Parse array if needed

                        // Common settings
                        EnableDetailedFeedback = settingsElement.TryGetProperty("enableDetailedFeedback", out var feedbackElement) ? feedbackElement.GetBoolean() : true,
                        TrackResponseTime = settingsElement.TryGetProperty("trackResponseTime", out var trackTimeElement) ? trackTimeElement.GetBoolean() : true
                    };
                }

                context.Logger.LogInformation($"[StartUnifiedSession] Parsed request: UserId={startRequest.UserId}, MaxAtoms={startRequest.MaxAtoms}");
                return startRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error parsing request body: {ex.Message}");
                return null;
            }
        }
    }

    /// <summary>
    /// Lambda function entry point for starting unified sessions
    /// </summary>
    public class StartUnifiedSessionFunction
    {
        private readonly StartUnifiedSessionHandler _handler;

        public StartUnifiedSessionFunction()
        {
            // Initialize dependencies (would be done via DI container in real implementation)
            _handler = new StartUnifiedSessionHandler(null); // TODO: Inject actual service
        }

        [LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]
        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            return await _handler.HandleAsync(request, context);
        }
    }
}
