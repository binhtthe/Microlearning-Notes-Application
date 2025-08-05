using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Models;
using Common.Responses;
using Moq;
using Newtonsoft.Json;
using Xunit;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Mock implementation of GenerateQuestionHandler for testing
    /// This replicates the actual handler logic for testing purposes
    /// </summary>
    public class GenerateQuestionHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public GenerateQuestionHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService ?? throw new ArgumentNullException(nameof(unifiedReviewService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[GenerateQuestion] Processing request");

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
                    Body = JsonConvert.SerializeObject(apiResponse)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GenerateQuestion] Error generating question: {ex.Message}");
                context.Logger.LogError($"[GenerateQuestion] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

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
                if (!string.IsNullOrEmpty(request.RawPath))
                {
                    var pathParts = request.RawPath.Split('/');
                    if (pathParts.Length >= 5 && pathParts[1] == "reviews" && pathParts[2] == "unified" && pathParts[3] == "sessions")
                    {
                        return pathParts[4];
                    }
                }

                context.Logger.LogWarning("[GenerateQuestion] Session ID not found in path parameters");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GenerateQuestion] Error extracting session ID: {ex.Message}");
                return null;
            }
        }

        private GenerateQuestionRequest ParseRequestBody(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(request.Body))
                {
                    context.Logger.LogError("[GenerateQuestion] Request body is empty");
                    return null;
                }

                var requestData = JsonConvert.DeserializeObject<GenerateQuestionRequestBody>(request.Body);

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
                    PreviousQuestion = requestData.PreviousQuestion ?? "",
                    ForceUnique = requestData.ForceUnique,
                    VariationSeed = requestData.VariationSeed ?? ""
                };

                return generateRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GenerateQuestion] Error parsing request body: {ex.Message}");
                return null;
            }
        }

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
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id" }
                },
                Body = JsonConvert.SerializeObject(errorResponse)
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
        public string PreviousQuestion { get; set; } = string.Empty;
        public bool ForceUnique { get; set; } = false;
        public string VariationSeed { get; set; } = string.Empty;
    }

    public class GenerateQuestionHandlerTest
    {
        private readonly Mock<IUnifiedReviewOrchestrationService> _mockUnifiedReviewService;
        private readonly GenerateQuestionHandler _handler;
        private readonly TestLambdaContext _context;

        public GenerateQuestionHandlerTest()
        {
            _mockUnifiedReviewService = new Mock<IUnifiedReviewOrchestrationService>();
            _handler = new GenerateQuestionHandler(_mockUnifiedReviewService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_GenerateQuestionSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateValidRequest("session-123");
            var mockSessionResponse = CreateMockUnifiedSessionResponse("session-123", "active");
            
            _mockUnifiedReviewService
                .Setup(x => x.GenerateAndStoreQuestionAsync(
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<int>(),
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<ILambdaContext>(),
                    It.IsAny<string>(),
                    It.IsAny<bool>(),
                    It.IsAny<string>()))
                .ReturnsAsync(mockSessionResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<UnifiedSessionResponse>>(result.Body);
            Assert.NotNull(response);
            Assert.True(response.Success);
            Assert.Equal("Question generated successfully", response.Message);
            Assert.Equal("session-123", response.Data.SessionId);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.GenerateAndStoreQuestionAsync(
                "session-123", "atom-123", 1, "multiple_choice", "medium", _context, "", false, ""), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MissingSessionId_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithoutSessionId();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("Session ID is required", response.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.GenerateAndStoreQuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int>(), It.IsAny<string>(), 
                It.IsAny<string>(), It.IsAny<ILambdaContext>(), It.IsAny<string>(), 
                It.IsAny<bool>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_InvalidRequestBody_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithInvalidBody();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("Invalid request body", response.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.GenerateAndStoreQuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int>(), It.IsAny<string>(), 
                It.IsAny<string>(), It.IsAny<ILambdaContext>(), It.IsAny<string>(), 
                It.IsAny<bool>(), It.IsAny<string>()), Times.Never);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateValidRequest(string sessionId)
        {
            var requestBody = new GenerateQuestionRequestBody
            {
                UserId = "user-123",
                AtomId = "atom-123",
                Level = 1,
                QuestionType = "multiple_choice",
                Difficulty = "medium",
                PreviousQuestion = "",
                ForceUnique = false,
                VariationSeed = ""
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "sessionId", sessionId }
                },
                Body = JsonConvert.SerializeObject(requestBody),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = $"/reviews/unified/sessions/{sessionId}/questions"
                    }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithoutSessionId()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>(),
                Body = "{}",
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions/questions"
                    }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithInvalidBody()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "sessionId", "session-123" }
                },
                Body = "invalid json",
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions/session-123/questions"
                    }
                }
            };
        }

        private UnifiedSessionResponse CreateMockUnifiedSessionResponse(string sessionId, string status)
        {
            return new UnifiedSessionResponse
            {
                SessionId = sessionId,
                Status = status,
                SessionType = "unified_mixed_levels"
            };
        }

        #endregion
    }
}
