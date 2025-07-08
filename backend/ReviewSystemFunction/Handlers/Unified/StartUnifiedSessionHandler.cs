using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Common.Helpers;
using ReviewSystemFunction.Services.Unified;
using System;
using System.Collections.Generic;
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
                // Try to get from JWT claims first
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

                // Try to get from headers (for testing)
                if (request.Headers != null && request.Headers.ContainsKey("X-User-Id"))
                {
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

                var requestData = JsonHelper.Deserialize<dynamic>(requestBody);
                
                var startRequest = new StartUnifiedSessionRequest
                {
                    UserId = userId,
                    MaxAtoms = requestData?.maxAtoms ?? 15,
                    Settings = new UnifiedSessionSettings()
                };

                // Parse settings if provided
                if (requestData?.settings != null)
                {
                    var settings = requestData.settings;
                    
                    startRequest.Settings = new UnifiedSessionSettings
                    {
                        // Level 1 settings
                        ShowHints = settings?.showHints ?? true,
                        PreferredQuestionTypes = settings?.preferredQuestionTypes?.ToObject<List<string>>() ?? new List<string>(),
                        DisabledQuestionTypes = settings?.disabledQuestionTypes?.ToObject<List<string>>() ?? new List<string>(),
                        MaxAttemptsPerAtom = settings?.maxAttemptsPerAtom ?? 3,
                        AutoProgressOnCorrect = settings?.autoProgressOnCorrect ?? true,
                        
                        // Level 2 settings
                        UseAIEvaluation = settings?.useAIEvaluation ?? true,
                        MinWordCount = settings?.minWordCount ?? 50,
                        MaxCharacters = settings?.maxCharacters ?? 2000,
                        
                        // Level 3 settings
                        UseRAGContext = settings?.useRAGContext ?? true,
                        PreferredDifficultyLevel = settings?.preferredDifficultyLevel?.ToString() ?? "medium",
                        DisabledLevel3QuestionTypes = settings?.disabledLevel3QuestionTypes?.ToObject<List<string>>() ?? new List<string>(),
                        
                        // Common settings
                        EnableDetailedFeedback = settings?.enableDetailedFeedback ?? true,
                        TrackResponseTime = settings?.trackResponseTime ?? true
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
