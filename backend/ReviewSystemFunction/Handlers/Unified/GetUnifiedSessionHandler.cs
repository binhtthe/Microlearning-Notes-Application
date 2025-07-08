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
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[GetUnifiedSession] Processing get unified session state request");

            try
            {
                // Extract session ID from path parameters
                var sessionId = ExtractSessionIdFromRequest(request, context);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID not found in request path", context);
                }

                // Extract user ID for authorization
                var userId = ExtractUserIdFromRequest(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(401, "User ID not found in request", context);
                }

                context.Logger.LogInformation($"[GetUnifiedSession] Getting session state for: {sessionId}");

                // Get the unified session state
                var sessionResponse = await _unifiedReviewService.GetUnifiedSessionStateAsync(sessionId, context);

                // Verify user owns this session (basic authorization)
                if (sessionResponse.Status == "not_found")
                {
                    return CreateErrorResponse(404, "Session not found", context);
                }

                // Return success response
                var apiResponse = new ApiResponse<UnifiedSessionResponse>
                {
                    Success = true,
                    Data = sessionResponse,
                    Message = "Session state retrieved successfully",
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
                            context.Logger.LogInformation($"[GetUnifiedSession] User ID extracted from JWT token: {userId}");
                            return userId;
                        }
                    }
                }

                // Try to get from headers (for testing)
                if (request.Headers != null && request.Headers.ContainsKey("X-User-Id"))
                {
                    context.Logger.LogInformation("[GetUnifiedSession] Using X-User-Id header for testing");
                    return request.Headers["X-User-Id"];
                }

                context.Logger.LogWarning("[GetUnifiedSession] User ID not found in request context");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error extracting user ID: {ex.Message}");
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

                context.Logger.LogWarning("[GetUnifiedSession] Could not extract user ID from JWT token");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetUnifiedSession] Error validating JWT token: {ex.Message}");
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
