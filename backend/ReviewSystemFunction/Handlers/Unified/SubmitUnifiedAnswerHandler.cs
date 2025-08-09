using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Common.Helpers;
using ReviewSystemFunction.Services.Unified;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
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
        private readonly HttpClient _httpClient;

        public SubmitUnifiedAnswerHandler(IUnifiedReviewOrchestrationService unifiedReviewService, HttpClient httpClient = null)
        {
            _unifiedReviewService = unifiedReviewService;
            _httpClient = httpClient ?? new HttpClient();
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

                // Parse request body to get userId and answer data
                var submitRequest = ParseSubmitAnswerRequest(request.Body, sessionId, context);
                if (submitRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request body or missing userId", context);
                }

                // Validate userId is provided
                if (string.IsNullOrEmpty(submitRequest.UserId))
                {
                    context.Logger.LogError($"[SubmitUnifiedAnswer] UserId validation failed. SubmitRequest was null: {submitRequest == null}");
                    return CreateErrorResponse(400, "UserId is required in request body", context);
                }

                context.Logger.LogInformation($"[SubmitUnifiedAnswer] Submitting answer for session: {sessionId}, atom: {submitRequest.AtomId}, level: {submitRequest.Level}");

                // Submit the answer
                var sessionResponse = await _unifiedReviewService.SubmitUnifiedAnswerAsync(submitRequest, context);

                // Check for achievements (async, don't wait for completion)
                _ = Task.Run(async () =>
                {
                    try
                    {
                        var achievementService = new AchievementTrackingService(
                            new Amazon.DynamoDBv2.AmazonDynamoDBClient(),
                            _httpClient,
                            context.Logger);

                        await achievementService.CheckAndCreateAchievementNotificationsAsync(
                            submitRequest.UserId,
                            sessionId);
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogWarning($"[SubmitUnifiedAnswer] Failed to check achievements: {ex.Message}");
                    }
                });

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
            catch (InvalidOperationException ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Invalid operation: {ex.Message}");

                // Check for specific error conditions and provide appropriate status codes
                if (ex.Message.Contains("Session not found"))
                {
                    return CreateErrorResponse(404, "Session not found", context);
                }
                else if (ex.Message.Contains("No question found") || ex.Message.Contains("Question must be generated"))
                {
                    return CreateErrorResponse(400, "No question available. Please generate a question first before submitting an answer.", context);
                }
                else if (ex.Message.Contains("Atom mismatch") || ex.Message.Contains("Level mismatch"))
                {
                    return CreateErrorResponse(400, ex.Message, context);
                }
                else
                {
                    return CreateErrorResponse(400, ex.Message, context);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Unexpected error submitting answer: {ex.Message}");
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

                context.Logger.LogInformation($"[SubmitUnifiedAnswer] Parsing request body: {requestBody}");

                // Use strongly-typed deserialization instead of dynamic
                var requestData = JsonHelper.Deserialize<SubmitAnswerRequestBody>(requestBody);

                if (requestData == null)
                {
                    context.Logger.LogError("[SubmitUnifiedAnswer] Failed to parse request body JSON");
                    return null;
                }

                // Validate required fields
                if (string.IsNullOrEmpty(requestData.UserId) || string.IsNullOrEmpty(requestData.AtomId) ||
                    string.IsNullOrEmpty(requestData.UserAnswer))
                {
                    context.Logger.LogError($"[SubmitUnifiedAnswer] Missing required fields: UserId={requestData.UserId}, AtomId={requestData.AtomId}, Level={requestData.Level}, UserAnswer={requestData.UserAnswer}");
                    return null;
                }

                var submitRequest = new SubmitUnifiedAnswerRequest
                {
                    UserId = requestData.UserId,
                    SessionId = sessionId,
                    AtomId = requestData.AtomId,
                    Level = requestData.Level,
                    UserAnswer = requestData.UserAnswer,
                    ResponseTimeMs = requestData.ResponseTimeMs,
                    AdditionalData = new Dictionary<string, object>()
                };

                // Add any other relevant fields from the request
                if (!string.IsNullOrEmpty(requestData.QuestionId))
                {
                    submitRequest.AdditionalData["questionId"] = requestData.QuestionId;
                }

                if (!string.IsNullOrEmpty(requestData.QuestionType))
                {
                    submitRequest.AdditionalData["questionType"] = requestData.QuestionType;
                }

                if (requestData.AttemptNumber.HasValue)
                {
                    submitRequest.AdditionalData["attemptNumber"] = requestData.AttemptNumber.Value;
                }

                context.Logger.LogInformation($"[SubmitUnifiedAnswer] Parsed request: AtomId={submitRequest.AtomId}, Level={submitRequest.Level}, ResponseTime={submitRequest.ResponseTimeMs}ms");
                return submitRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitUnifiedAnswer] Error parsing request body: {ex.Message}");
                context.Logger.LogError($"[SubmitUnifiedAnswer] Request body was: {requestBody}");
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
    /// Request body model for answer submission
    /// </summary>
    public class SubmitAnswerRequestBody
    {
        public string UserId { get; set; } = string.Empty;
        public string AtomId { get; set; } = string.Empty;
        public int Level { get; set; }
        public string UserAnswer { get; set; } = string.Empty;
        public int ResponseTimeMs { get; set; }
        public string? QuestionId { get; set; }
        public string? QuestionType { get; set; }
        public int? AttemptNumber { get; set; }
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
