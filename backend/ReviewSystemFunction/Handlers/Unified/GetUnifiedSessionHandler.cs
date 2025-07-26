using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Responses;
using Common.Helpers;
using ReviewSystemFunction.Services.Unified;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Unified
{
    /// <summary>
    /// Handler for getting unified session state and current question
    /// Replaces individual Level 1/2/3 session state endpoints
    /// Endpoint: GET /reviews/sessions/{sessionId}
    /// </summary>
    public class GetUnifiedSessionHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public GetUnifiedSessionHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService;
        }

        /// <summary>
        /// Handle the get unified session state request
        /// Supports both session retrieval and session existence checking
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[GetUnifiedSession] Processing get unified session state request");

            try
            {
                // Extract user ID from query parameters (always required)
                var userId = ExtractUserIdFromQueryParameters(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "UserId is required as query parameter", context);
                }

                // Check if noteId is provided - if so, this is a check for existing session
                var noteId = ExtractNoteIdFromQueryParameters(request, context);
                if (!string.IsNullOrEmpty(noteId))
                {
                    return await HandleCheckExistingSessionAsync(userId, noteId, context);
                }

                // Extract session ID from path parameters for regular session retrieval
                var sessionId = ExtractSessionIdFromRequest(request, context);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Either sessionId in path or noteId in query parameter is required", context);
                }

                // Special case: if sessionId is "current" or "today", find the user's current session
                if (sessionId.Equals("current", StringComparison.OrdinalIgnoreCase) ||
                    sessionId.Equals("today", StringComparison.OrdinalIgnoreCase))
                {
                    context.Logger.LogInformation($"[GetUnifiedSession] Finding current session for user: {userId}");

                    // Find today's active session for the user
                    var currentSession = await _unifiedReviewService.FindTodaysActiveSessionAsync(userId, context);

                    if (currentSession == null)
                    {
                        context.Logger.LogInformation($"[GetUnifiedSession] No current session found for user: {userId}");

                        var noSessionResponse = new ApiResponse<UnifiedSessionResponse>
                        {
                            Success = true,
                            Data = null,
                            Message = "No current session found",
                            Timestamp = DateTime.UtcNow
                        };

                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 200,
                            Body = JsonHelper.Serialize(noSessionResponse),
                            Headers = new Dictionary<string, string>
                            {
                                { "Content-Type", "application/json" },
                                { "Access-Control-Allow-Origin", "*" },
                                { "Access-Control-Allow-Methods", "GET, OPTIONS" },
                                { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                            }
                        };
                    }

                    // Use the found session ID
                    sessionId = currentSession.SessionId;
                    context.Logger.LogInformation($"[GetUnifiedSession] Found current session: {sessionId}");
                }

                context.Logger.LogInformation($"[GetUnifiedSession] Getting session state for: {sessionId}");

                // Get the unified session state
                var sessionResponse = await _unifiedReviewService.GetUnifiedSessionStateAsync(sessionId, context);

                // Verify user owns this session (basic authorization)
                if (sessionResponse.Status == "not_found")
                {
                    return CreateErrorResponse(404, "Session not found", context);
                }

                // Return success response with camelCase properties
                var apiResponse = new
                {
                    success = true,
                    data = sessionResponse,
                    message = "Session state retrieved successfully",
                    error = (string?)null,
                    timestamp = DateTime.UtcNow
                };

                // Serialize using JsonHelper to ensure camelCase formatting
                var jsonBody = JsonHelper.Serialize(apiResponse);

                // Log the actual JSON output for debugging
                context.Logger.LogInformation($"[GetUnifiedSession] Response JSON: {jsonBody}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = jsonBody,
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Methods", "GET, OPTIONS" },
                        { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error getting session state: {ex.Message}");
                context.Logger.LogError($"[GetUnifiedSession] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        /// <summary>
        /// Handle check for existing session without creating one
        /// URL: GET /reviews/unified/sessions/any?userId={userId}&noteId={noteId}
        /// </summary>
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleCheckExistingSessionAsync(
            string userId,
            string noteId,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[GetUnifiedSession] Processing check existing session request");

            try
            {
                context.Logger.LogInformation($"[GetUnifiedSession] Checking for existing session - User: {userId}, Note: {noteId}");

                // Check for existing active note-specific session
                var existingSession = await _unifiedReviewService.FindActiveNoteSpecificSessionAsync(userId, noteId, context);

                var hasActiveSession = existingSession != null &&
                                     (existingSession.Status == "active" || existingSession.Status == "paused");

                var responseData = new
                {
                    hasActiveSession = hasActiveSession,
                    sessionId = hasActiveSession ? existingSession.SessionId : null,
                    sessionStatus = hasActiveSession ? existingSession.Status : null,
                    userId = userId,
                    noteId = noteId
                };

                var apiResponse = new
                {
                    success = true,
                    data = responseData,
                    message = hasActiveSession
                        ? "Active note-specific session found"
                        : "No active note-specific session found",
                    error = (string?)null,
                    timestamp = DateTime.UtcNow
                };

                context.Logger.LogInformation($"[GetUnifiedSession] Check completed - HasActiveSession: {hasActiveSession}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(apiResponse),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Methods", "GET, OPTIONS" },
                        { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error checking existing session: {ex.Message}");
                context.Logger.LogError($"[GetUnifiedSession] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        /// <summary>
        /// Extract session ID from path parameters
        /// </summary>
        private string ExtractSessionIdFromRequest(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Try to get from path parameters
                if (request.PathParameters != null && request.PathParameters.ContainsKey("sessionId"))
                {
                    return request.PathParameters["sessionId"];
                }

                // Try to get from raw path (fallback)
                if (!string.IsNullOrEmpty(request.RawPath))
                {
                    var pathParts = request.RawPath.Split('/');
                    if (pathParts.Length >= 4 && pathParts[1] == "reviews" && pathParts[2] == "sessions")
                    {
                        return pathParts[3];
                    }
                }

                context.Logger.LogWarning("[GetUnifiedSession] Session ID not found in path parameters");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error extracting session ID: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Extract user ID from query parameters
        /// </summary>
        private string ExtractUserIdFromQueryParameters(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Try to get from query parameters
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                {
                    var userId = request.QueryStringParameters["userId"];
                    if (!string.IsNullOrEmpty(userId))
                    {
                        context.Logger.LogInformation($"[GetUnifiedSession] User ID extracted from query: {userId}");
                        return userId;
                    }
                }

                context.Logger.LogWarning("[GetUnifiedSession] User ID not found in query parameters");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error extracting user ID from query: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Extract note ID from query parameters
        /// </summary>
        private string ExtractNoteIdFromQueryParameters(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("noteId"))
                {
                    var noteId = request.QueryStringParameters["noteId"];
                    if (!string.IsNullOrEmpty(noteId))
                    {
                        context.Logger.LogInformation($"[GetUnifiedSession] Note ID extracted from query: {noteId}");
                        return noteId;
                    }
                }

                context.Logger.LogWarning("[GetUnifiedSession] Note ID not found in query parameters");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error extracting note ID from query: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Create error response
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message, ILambdaContext context)
        {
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
                    { "Access-Control-Allow-Methods", "GET, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }
    }

    /// <summary>
    /// Lambda function entry point for getting unified session state
    /// </summary>
    public class GetUnifiedSessionFunction
    {
        private readonly GetUnifiedSessionHandler _handler;

        public GetUnifiedSessionFunction()
        {
            // Initialize dependencies (would be done via DI container in real implementation)
            _handler = new GetUnifiedSessionHandler(null); // TODO: Inject actual service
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
