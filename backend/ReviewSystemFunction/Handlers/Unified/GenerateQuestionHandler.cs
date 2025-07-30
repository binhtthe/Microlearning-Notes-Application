using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Serialization.SystemTextJson;
using System.Text.Json;
using Common.Responses;
using Common.Models;
using ReviewSystemFunction.Services.Unified;

namespace ReviewSystemFunction.Handlers.Unified
{
    /// <summary>
    /// Handler for generating questions in unified review sessions
    /// Endpoint: POST /reviews/unified/sessions/{sessionId}/questions
    /// </summary>
    public class GenerateQuestionHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public GenerateQuestionHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService;
        }

        /// <summary>
        /// Handle question generation request
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[GenerateQuestion] Processing request: {request.RequestContext.Http.Method} {request.RequestContext.Http.Path}");

                // Extract session ID from path
                var sessionId = ExtractSessionId(request, context);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required", context);
                }

                // Parse request body
                var generateRequest = ParseRequestBody(request, context);
                if (generateRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request body", context);
                }

                context.Logger.LogInformation($"[GenerateQuestion] Generating question for session: {sessionId}, atom: {generateRequest.AtomId}, level: {generateRequest.Level}");

                // Generate question and update session with uniqueness support
                var sessionResponse = await _unifiedReviewService.GenerateAndStoreQuestionAsync(
                    sessionId,
                    generateRequest.AtomId,
                    generateRequest.Level,
                    generateRequest.QuestionType,
                    generateRequest.Difficulty,
                    context,
                    generateRequest.PreviousQuestion,
                    generateRequest.ForceUnique,
                    generateRequest.VariationSeed);

                // Return success response
                var apiResponse = new ApiResponse<UnifiedSessionResponse>
                {
                    Success = true,
                    Data = sessionResponse,
                    Message = "Question generated successfully",
                    Timestamp = DateTime.UtcNow
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                        { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id" }
                    },
                    Body = JsonSerializer.Serialize(apiResponse, new JsonSerializerOptions
                    {
                        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                    })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GenerateQuestion] Error: {ex.Message}");
                context.Logger.LogError($"[GenerateQuestion] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        /// <summary>
        /// Extract session ID from request path
        /// </summary>
        private string ExtractSessionId(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Try to get from path parameters
                if (request.PathParameters != null && request.PathParameters.ContainsKey("sessionId"))
                {
                    return request.PathParameters["sessionId"];
                }

                // Try to get from raw path (fallback)
                if (!string.IsNullOrEmpty(request.RequestContext?.Http?.Path))
                {
                    var pathParts = request.RequestContext.Http.Path.Split('/');
                    // Path format: /reviews/unified/sessions/{sessionId}/questions
                    if (pathParts.Length >= 5 && pathParts[1] == "reviews" && pathParts[2] == "unified" && pathParts[3] == "sessions")
                    {
                        return pathParts[4];
                    }
                }

                context.Logger.LogError("[GenerateQuestion] Session ID not found in path parameters or raw path");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GenerateQuestion] Error extracting session ID: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Parse request body into GenerateQuestionRequest
        /// </summary>
        private GenerateQuestionRequest ParseRequestBody(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(request.Body))
                {
                    context.Logger.LogError("[GenerateQuestion] Request body is empty");
                    return null;
                }

                var requestData = JsonSerializer.Deserialize<GenerateQuestionRequestBody>(request.Body, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                    PropertyNameCaseInsensitive = true
                });

                if (requestData == null)
                {
                    context.Logger.LogError("[GenerateQuestion] Failed to deserialize request body");
                    return null;
                }

                // Validate required fields
                if (string.IsNullOrEmpty(requestData.UserId) || string.IsNullOrEmpty(requestData.AtomId) ||
                    requestData.Level <= 0)
                {
                    context.Logger.LogError($"[GenerateQuestion] Missing required fields: UserId={requestData.UserId}, AtomId={requestData.AtomId}, Level={requestData.Level}");
                    return null;
                }

                var generateRequest = new GenerateQuestionRequest
                {
                    UserId = requestData.UserId,
                    AtomId = requestData.AtomId,
                    Level = requestData.Level,
                    QuestionType = requestData.QuestionType,
                    Difficulty = requestData.Difficulty ?? "medium",

                    // NEW: Uniqueness parameters for ultra-fast Level 3 generation
                    PreviousQuestion = requestData.PreviousQuestion ?? string.Empty,
                    ForceUnique = requestData.ForceUnique,
                    VariationSeed = requestData.VariationSeed ?? string.Empty
                };

                context.Logger.LogInformation($"[GenerateQuestion] Parsed request: AtomId={generateRequest.AtomId}, Level={generateRequest.Level}, QuestionType={generateRequest.QuestionType}");
                return generateRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GenerateQuestion] Error parsing request body: {ex.Message}");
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
                Message = message,
                Timestamp = DateTime.UtcNow
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id" }
                },
                Body = JsonSerializer.Serialize(errorResponse, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                })
            };
        }
    }

    /// <summary>
    /// Request model for question generation with uniqueness support
    /// </summary>
    public class GenerateQuestionRequest
    {
        public string UserId { get; set; } = string.Empty;
        public string AtomId { get; set; } = string.Empty;
        public int Level { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public string Difficulty { get; set; } = string.Empty;

        // NEW: Uniqueness parameters for Level 3 ultra-fast generation
        public string PreviousQuestion { get; set; } = string.Empty;
        public bool ForceUnique { get; set; } = false;
        public string VariationSeed { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request body model for question generation with uniqueness support
    /// </summary>
    public class GenerateQuestionRequestBody
    {
        public string UserId { get; set; } = string.Empty;
        public string AtomId { get; set; } = string.Empty;
        public int Level { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public string Difficulty { get; set; } = string.Empty;

        // NEW: Uniqueness parameters for Level 3 ultra-fast generation
        public string PreviousQuestion { get; set; } = string.Empty;
        public bool ForceUnique { get; set; } = false;
        public string VariationSeed { get; set; } = string.Empty;
    }

    /// <summary>
    /// Lambda function entry point for generating questions
    /// </summary>
    public class GenerateQuestionFunction
    {
        private readonly GenerateQuestionHandler _handler;

        public GenerateQuestionFunction()
        {
            // Initialize dependencies (would be done via DI container in real implementation)
            _handler = new GenerateQuestionHandler(null); // TODO: Inject actual service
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
