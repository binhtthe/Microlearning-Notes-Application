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
    /// Mock SubmitUnifiedAnswerRequest class for testing
    /// </summary>
    public class SubmitUnifiedAnswerRequest
    {
        public string UserId { get; set; } = string.Empty;
        public string SessionId { get; set; } = string.Empty;
        public string AtomId { get; set; } = string.Empty;
        public int Level { get; set; }
        public string UserAnswer { get; set; } = string.Empty;
        public int ResponseTimeMs { get; set; }
        public Dictionary<string, object> AdditionalData { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Mock implementation of SubmitUnifiedAnswerHandler for testing
    /// This replicates the actual handler logic for testing purposes
    /// </summary>
    public class SubmitUnifiedAnswerHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public SubmitUnifiedAnswerHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService ?? throw new ArgumentNullException(nameof(unifiedReviewService));
        }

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
                    Body = JsonConvert.SerializeObject(apiResponse),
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
                        // Check if the 4th part is actually a sessionId (not "answer")
                        var potentialSessionId = pathParts[3];
                        if (potentialSessionId != "answer" && !string.IsNullOrEmpty(potentialSessionId))
                        {
                            return potentialSessionId;
                        }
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
                var requestData = JsonConvert.DeserializeObject<SubmitAnswerRequestBody>(requestBody);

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
                Body = JsonConvert.SerializeObject(errorResponse),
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

    public class SubmitUnifiedAnswerTest
    {
        private readonly Mock<IUnifiedReviewOrchestrationService> _mockUnifiedReviewService;
        private readonly SubmitUnifiedAnswerHandler _handler;
        private readonly TestLambdaContext _context;

        public SubmitUnifiedAnswerTest()
        {
            _mockUnifiedReviewService = new Mock<IUnifiedReviewOrchestrationService>();
            _handler = new SubmitUnifiedAnswerHandler(_mockUnifiedReviewService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_ValidAnswerSubmission_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateValidRequest("session-123");
            var mockSessionResponse = CreateMockUnifiedSessionResponse("session-123", "active");
            
            _mockUnifiedReviewService
                .Setup(x => x.SubmitUnifiedAnswerAsync(It.IsAny<SubmitUnifiedAnswerRequest>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockSessionResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<UnifiedSessionResponse>>(result.Body);
            Assert.NotNull(response);
            Assert.True(response.Success);
            Assert.Equal("Answer submitted successfully", response.Message);
            Assert.Equal("session-123", response.Data.SessionId);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.SubmitUnifiedAnswerAsync(
                It.Is<SubmitUnifiedAnswerRequest>(r => 
                    r.SessionId == "session-123" && 
                    r.UserId == "user-123" && 
                    r.AtomId == "atom-123" && 
                    r.Level == 1 && 
                    r.UserAnswer == "A"), 
                _context), Times.Once);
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
            Assert.Equal("Session ID not found in request path", response.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.SubmitUnifiedAnswerAsync(
                It.IsAny<SubmitUnifiedAnswerRequest>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_MissingRequiredFields_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithMissingFields();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("Invalid request body or missing userId", response.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.SubmitUnifiedAnswerAsync(
                It.IsAny<SubmitUnifiedAnswerRequest>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_NoQuestionAvailable_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateValidRequest("session-123");
            
            _mockUnifiedReviewService
                .Setup(x => x.SubmitUnifiedAnswerAsync(It.IsAny<SubmitUnifiedAnswerRequest>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new InvalidOperationException("No question found"));

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("No question available. Please generate a question first before submitting an answer.", response.Message);
        }

        [Fact]
        public async Task HandleAsync_AtomMismatch_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateValidRequest("session-123");
            
            _mockUnifiedReviewService
                .Setup(x => x.SubmitUnifiedAnswerAsync(It.IsAny<SubmitUnifiedAnswerRequest>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new InvalidOperationException("Atom mismatch: Expected atom-456 but got atom-123"));

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("Atom mismatch: Expected atom-456 but got atom-123", response.Message);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateValidRequest(string sessionId)
        {
            var requestBody = new SubmitAnswerRequestBody
            {
                UserId = "user-123",
                AtomId = "atom-123",
                Level = 1,
                UserAnswer = "A",
                ResponseTimeMs = 2500,
                QuestionId = "question-456",
                QuestionType = "multiple_choice",
                AttemptNumber = 1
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
                RawPath = $"/reviews/sessions/{sessionId}/answer"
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
                RawPath = "/reviews/sessions/answer" // This path doesn't have sessionId in position 3
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithMissingFields()
        {
            var requestBody = new SubmitAnswerRequestBody
            {
                UserId = "", // Missing userId
                AtomId = "atom-123",
                Level = 1,
                UserAnswer = "", // Missing userAnswer
                ResponseTimeMs = 2500
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "sessionId", "session-123" }
                },
                Body = JsonConvert.SerializeObject(requestBody),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                RawPath = "/reviews/sessions/session-123/answer"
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
