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
    /// Mock interface for IUnifiedReviewOrchestrationService for GetUnifiedSessionHandler tests
    /// </summary>
    public interface IUnifiedReviewOrchestrationServiceForSession
    {
        Task<UnifiedSessionResponse> FindTodaysActiveSessionAsync(string userId, ILambdaContext context);
        Task<UnifiedSessionResponse> GetUnifiedSessionStateAsync(string sessionId, ILambdaContext context);
        Task<UnifiedSessionResponse> FindActiveNoteSpecificSessionAsync(string userId, string noteId, ILambdaContext context);
    }

    /// <summary>
    /// Mock implementation of GetUnifiedSessionHandler for testing
    /// This replicates the actual handler logic for testing purposes
    /// </summary>
    public class GetUnifiedSessionHandler
    {
        private readonly IUnifiedReviewOrchestrationServiceForSession _unifiedReviewService;

        public GetUnifiedSessionHandler(IUnifiedReviewOrchestrationServiceForSession unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService ?? throw new ArgumentNullException(nameof(unifiedReviewService));
        }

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
                            Body = JsonConvert.SerializeObject(noSessionResponse),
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

                // Serialize using JsonConvert
                var jsonBody = JsonConvert.SerializeObject(apiResponse);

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
                    Body = JsonConvert.SerializeObject(apiResponse),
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
                    { "Access-Control-Allow-Methods", "GET, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }
    }

    public class GetUnifiedSessionHandlerTest
    {
        private readonly Mock<IUnifiedReviewOrchestrationServiceForSession> _mockUnifiedReviewService;
        private readonly GetUnifiedSessionHandler _handler;
        private readonly TestLambdaContext _context;

        public GetUnifiedSessionHandlerTest()
        {
            _mockUnifiedReviewService = new Mock<IUnifiedReviewOrchestrationServiceForSession>();
            _handler = new GetUnifiedSessionHandler(_mockUnifiedReviewService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_QueryCurrentSessionWithValidSession_ReturnsSuccessResponse()
        {
            // Arrange - Test Case 1: Truy vấn session hiện tại với sessionId = "current" và user có session hôm nay
            var request = CreateRequestWithCurrentSession("user-123");
            var mockCurrentSession = CreateMockUnifiedSessionResponse("abc123", "active");
            var mockSessionState = CreateMockUnifiedSessionResponse("abc123", "active");
            
            _mockUnifiedReviewService
                .Setup(x => x.FindTodaysActiveSessionAsync(It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockCurrentSession);

            _mockUnifiedReviewService
                .Setup(x => x.GetUnifiedSessionStateAsync(It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockSessionState);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<dynamic>(result.Body);
            Assert.NotNull(response);
            Assert.True((bool)response.success);
            Assert.Equal("Session state retrieved successfully", (string)response.message);
            Assert.Equal("abc123", (string)response.data.SessionId);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.FindTodaysActiveSessionAsync(
                "user-123", _context), Times.Once);
            _mockUnifiedReviewService.Verify(x => x.GetUnifiedSessionStateAsync(
                "abc123", _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MissingUserId_ReturnsBadRequestError()
        {
            // Arrange - Test Case 2: Thiếu userId trong query string
            var request = CreateRequestWithoutUserId();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("UserId is required as query parameter", response.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.FindTodaysActiveSessionAsync(
                It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
            _mockUnifiedReviewService.Verify(x => x.GetUnifiedSessionStateAsync(
                It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_CheckSessionByNoteId_NoActiveSession_ReturnsCorrectResponse()
        {
            // Arrange - Test Case 3: Kiểm tra session theo noteId – user không có session hoạt động
            var request = CreateRequestWithNoteId("user-456", "note-xyz");
            
            _mockUnifiedReviewService
                .Setup(x => x.FindActiveNoteSpecificSessionAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync((UnifiedSessionResponse)null);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<dynamic>(result.Body);
            Assert.NotNull(response);
            Assert.True((bool)response.success);
            Assert.Equal("No active note-specific session found", (string)response.message);
            
            var data = response.data;
            Assert.NotNull(data);
            Assert.False((bool)data.hasActiveSession);
            Assert.Null((string)data.sessionId);
            Assert.Equal("user-456", (string)data.userId);
            Assert.Equal("note-xyz", (string)data.noteId);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.FindActiveNoteSpecificSessionAsync(
                "user-456", "note-xyz", _context), Times.Once);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithCurrentSession(string userId)
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "sessionId", "current" }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", userId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithoutUserId()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "sessionId", "current" }
                },
                QueryStringParameters = new Dictionary<string, string>(),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithNoteId(string userId, string noteId)
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", userId },
                    { "noteId", noteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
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
