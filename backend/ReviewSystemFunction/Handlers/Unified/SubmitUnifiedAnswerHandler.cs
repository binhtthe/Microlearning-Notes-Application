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
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Unified
{
    /// <summary>
    /// Handler for submitting answers in unified review sessions
    /// Replaces individual Level 1/2/3 answer submission endpoints
    /// Endpoint: POST /reviews/sessions/{sessionId}/answer
    /// </summary>
    public class SubmitUnifiedAnswerHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public SubmitUnifiedAnswerHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService;
        }

        /// <summary>
        /// Handle the submit unified answer request
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[SubmitUnifiedAnswer] Processing submit unified answer request");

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

                // Parse request body
                var submitRequest = ParseSubmitAnswerRequest(request.Body, sessionId, context);
                if (submitRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request body", context);
                }

                context.Logger.LogInformation($"[SubmitUnifiedAnswer] Submitting answer for session: {sessionId}, atom: {submitRequest.AtomId}, level: {submitRequest.Level}");

                // Submit the answer
                var sessionResponse = await _unifiedReviewService.SubmitUnifiedAnswerAsync(submitRequest, context);

                // Return success response
                var apiResponse = new ApiResponse<UnifiedSessionResponse>
                {
                    Success = true,
                    Data = sessionResponse,
                    Message = "Answer submitted successfully",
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
                context.Logger.LogError($"[SubmitUnifiedAnswer] Error submitting answer: {ex.Message}");
                context.Logger.LogError($"[SubmitUnifiedAnswer] Stack trace: {ex.StackTrace}");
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

                context.Logger.LogWarning("[SubmitUnifiedAnswer] Session ID not found in path parameters");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Error extracting session ID: {ex.Message}");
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
                            context.Logger.LogInformation($"[SubmitUnifiedAnswer] User ID extracted from JWT token: {userId}");
                            return userId;
                        }
                    }
                }

                // Try to get from headers (for testing)
                if (request.Headers != null && request.Headers.ContainsKey("X-User-Id"))
                {
                    context.Logger.LogInformation("[SubmitUnifiedAnswer] Using X-User-Id header for testing");
                    return request.Headers["X-User-Id"];
                }

                context.Logger.LogWarning("[SubmitUnifiedAnswer] User ID not found in request context");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Error extracting user ID: {ex.Message}");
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

                context.Logger.LogWarning("[SubmitUnifiedAnswer] Could not extract user ID from JWT token");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Error validating JWT token: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Parse the submit answer request from JSON body
        /// </summary>
        private SubmitUnifiedAnswerRequest ParseSubmitAnswerRequest(string requestBody, string sessionId, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(requestBody))
                {
                    context.Logger.LogError("[SubmitUnifiedAnswer] Request body is empty");
                    return null;
                }

                var requestData = JsonHelper.Deserialize<dynamic>(requestBody);
                
                if (requestData == null)
                {
                    context.Logger.LogError("[SubmitUnifiedAnswer] Failed to parse request body JSON");
                    return null;
                }

                // Validate required fields
                if (requestData.atomId == null || requestData.level == null || requestData.userAnswer == null)
                {
                    context.Logger.LogError("[SubmitUnifiedAnswer] Missing required fields: atomId, level, or userAnswer");
                    return null;
                }

                var submitRequest = new SubmitUnifiedAnswerRequest
                {
                    SessionId = sessionId,
                    AtomId = requestData.atomId.ToString(),
                    Level = (int)requestData.level,
                    UserAnswer = requestData.userAnswer.ToString(),
                    ResponseTimeMs = requestData.responseTimeMs ?? 0,
                    AdditionalData = new Dictionary<string, object>()
                };

                // Parse additional data if provided
                if (requestData.additionalData != null)
                {
                    var additionalDataDict = requestData.additionalData.ToObject<Dictionary<string, object>>();
                    submitRequest.AdditionalData = additionalDataDict ?? new Dictionary<string, object>();
                }

                // Add any other relevant fields from the request
                if (requestData.questionId != null)
                {
                    submitRequest.AdditionalData["questionId"] = requestData.questionId.ToString();
                }

                if (requestData.questionType != null)
                {
                    submitRequest.AdditionalData["questionType"] = requestData.questionType.ToString();
                }

                if (requestData.attemptNumber != null)
                {
                    submitRequest.AdditionalData["attemptNumber"] = (int)requestData.attemptNumber;
                }

                context.Logger.LogInformation($"[SubmitUnifiedAnswer] Parsed request: AtomId={submitRequest.AtomId}, Level={submitRequest.Level}, ResponseTime={submitRequest.ResponseTimeMs}ms");
                return submitRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Error parsing request body: {ex.Message}");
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
    /// Lambda function entry point for submitting unified answers
    /// </summary>
    public class SubmitUnifiedAnswerFunction
    {
        private readonly SubmitUnifiedAnswerHandler _handler;

        public SubmitUnifiedAnswerFunction()
        {
            // Initialize dependencies (would be done via DI container in real implementation)
            _handler = new SubmitUnifiedAnswerHandler(null); // TODO: Inject actual service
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
