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
                // Extract user ID from request context (assuming JWT authentication)
                var userId = ExtractUserIdFromRequest(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "User ID not found in request", context);
                }

                // Parse request body
                var startRequest = ParseStartSessionRequest(request.Body, userId, context);
                if (startRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request body", context);
                }

                context.Logger.LogInformation($"[StartUnifiedSession] Starting session for user: {userId} with {startRequest.MaxAtoms} atoms");

                // Start the unified session
                var sessionResponse = await _unifiedReviewService.StartUnifiedSessionAsync(startRequest, context);

                // Return success response
                var apiResponse = new ApiResponse<UnifiedSessionResponse>
                {
                    Success = true,
                    Data = sessionResponse,
                    Message = "Unified session started successfully",
                    Timestamp = DateTime.UtcNow
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(apiResponse),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Methods", "POST, OPTIONS" },
                        { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error starting session: {ex.Message}");
                context.Logger.LogError($"[StartUnifiedSession] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        /// <summary>
        /// Extract user ID from request context
        /// </summary>
        private string ExtractUserIdFromRequest(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Try to get from JWT claims first (if API Gateway JWT authorizer is configured)
                if (request.RequestContext?.Authorizer?.Jwt?.Claims != null &&
                    request.RequestContext.Authorizer.Jwt.Claims.ContainsKey("sub"))
                {
                    return request.RequestContext.Authorizer.Jwt.Claims["sub"];
                }

                // Try to get from custom authorizer context
                if (request.RequestContext?.Authorizer?.Lambda != null &&
                    request.RequestContext.Authorizer.Lambda.ContainsKey("userId"))
                {
                    return request.RequestContext.Authorizer.Lambda["userId"]?.ToString();
                }

                // Try to extract from Authorization header (Bearer token)
                if (request.Headers != null && request.Headers.ContainsKey("Authorization"))
                {
                    var authHeader = request.Headers["Authorization"];
                    if (!string.IsNullOrEmpty(authHeader) && authHeader.StartsWith("Bearer "))
                    {
                        var token = authHeader.Substring("Bearer ".Length).Trim();
                        var userId = ExtractUserIdFromJwtToken(token, context);
                        if (!string.IsNullOrEmpty(userId))
                        {
                            context.Logger.LogInformation($"[StartUnifiedSession] User ID extracted from JWT token: {userId}");
                            return userId;
                        }
                    }
                }

                // Try to get from headers (for testing)
                if (request.Headers != null && request.Headers.ContainsKey("X-User-Id"))
                {
                    context.Logger.LogInformation("[StartUnifiedSession] Using X-User-Id header for testing");
                    return request.Headers["X-User-Id"];
                }

                context.Logger.LogWarning("[StartUnifiedSession] User ID not found in request context");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error extracting user ID: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Extract user ID from JWT token
        /// </summary>
        private string ExtractUserIdFromJwtToken(string token, ILambdaContext context)
        {
            try
            {
                // Use the JWT secret from environment variable
                var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "mySuperSecretJwtKey1234567890!@#";

                var principal = JwtHelper.ValidateToken(token, jwtSecret, validateLifetime: false);
                if (principal != null)
                {
                    // Try to get user ID from different claim types
                    var userIdClaim = principal.Claims.FirstOrDefault(c =>
                        c.Type == "userid" || c.Type == "sub" || c.Type == "user_id");

                    if (userIdClaim != null && !string.IsNullOrEmpty(userIdClaim.Value))
                    {
                        return userIdClaim.Value;
                    }
                }

                context.Logger.LogWarning("[StartUnifiedSession] Could not extract user ID from JWT token");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error validating JWT token: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Parse the start session request from JSON body
        /// </summary>
        private StartUnifiedSessionRequest ParseStartSessionRequest(string requestBody, string userId, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(requestBody))
                {
                    // Use default settings if no body provided
                    return new StartUnifiedSessionRequest
                    {
                        UserId = userId,
                        MaxAtoms = 15,
                        Settings = new UnifiedSessionSettings()
                    };
                }

                // Parse as JsonDocument to properly handle System.Text.Json
                using var document = JsonDocument.Parse(requestBody);
                var root = document.RootElement;

                var startRequest = new StartUnifiedSessionRequest
                {
                    UserId = userId,
                    MaxAtoms = root.TryGetProperty("maxAtoms", out var maxAtomsElement) && maxAtomsElement.ValueKind == JsonValueKind.Number
                        ? maxAtomsElement.GetInt32()
                        : 15,
                    Settings = new UnifiedSessionSettings()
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

                context.Logger.LogInformation($"[StartUnifiedSession] Parsed request: MaxAtoms={startRequest.MaxAtoms}");
                return startRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error parsing request body: {ex.Message}");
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
                    { "Access-Control-Allow-Methods", "POST, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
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
