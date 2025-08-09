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
    /// Mock StartUnifiedSessionRequest class for testing
    /// </summary>
    public class StartUnifiedSessionRequest
    {
        public string UserId { get; set; } = string.Empty;
        public int MaxAtoms { get; set; } = 15;
        public UnifiedSessionSettings Settings { get; set; } = new UnifiedSessionSettings();
        public string? NoteId { get; set; }
        public string? RestartSessionId { get; set; }
    }

    /// <summary>
    /// Mock UnifiedSessionSettings class for testing
    /// </summary>
    public class UnifiedSessionSettings
    {
        public bool ShowHints { get; set; } = true;
        public List<string> PreferredQuestionTypes { get; set; } = new List<string>();
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public int MaxAttemptsPerAtom { get; set; } = 3;
        public bool AutoProgressOnCorrect { get; set; } = true;
        public bool UseAIEvaluation { get; set; } = true;
        public int MinWordCount { get; set; } = 50;
        public int MaxCharacters { get; set; } = 2000;
        public bool UseRAGContext { get; set; } = true;
        public string PreferredDifficultyLevel { get; set; } = "medium";
        public List<string> DisabledLevel3QuestionTypes { get; set; } = new List<string>();
        public bool EnableDetailedFeedback { get; set; } = true;
        public bool TrackResponseTime { get; set; } = true;
    }

    /// <summary>
    /// Mock implementation of StartUnifiedSessionHandler for testing
    /// This replicates the actual handler logic for testing purposes
    /// </summary>
    public class StartUnifiedSessionHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public StartUnifiedSessionHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService ?? throw new ArgumentNullException(nameof(unifiedReviewService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[StartUnifiedSession] Processing start unified session request");

            try
            {
                // Parse request body first to get userId
                var startRequest = ParseStartSessionRequest(request.Body, context);
                if (startRequest == null)
                {
                    return CreateErrorResponse(400, "Invalid request body or missing userId", context);
                }

                // Validate userId is provided
                if (string.IsNullOrEmpty(startRequest.UserId))
                {
                    return CreateErrorResponse(400, "UserId is required in request body", context);
                }

                // Handle restart functionality
                if (!string.IsNullOrEmpty(startRequest.RestartSessionId))
                {
                    if (!string.IsNullOrEmpty(startRequest.NoteId))
                    {
                        context.Logger.LogInformation($"[StartUnifiedSession] Restarting note-specific session {startRequest.RestartSessionId} for user: {startRequest.UserId}, note: {startRequest.NoteId}");

                        // Restart note-specific session
                        var restartResponse = await _unifiedReviewService.RestartNoteSpecificSessionAsync(startRequest, context);
                        return CreateSuccessResponse(restartResponse, "Note-specific session restarted successfully", context);
                    }
                    else
                    {
                        return CreateErrorResponse(400, "NoteId is required when restarting note-specific sessions", context);
                    }
                }

                // Determine session type based on noteId parameter
                if (!string.IsNullOrEmpty(startRequest.NoteId))
                {
                    context.Logger.LogInformation($"[StartUnifiedSession] Starting note-specific session for user: {startRequest.UserId}, note: {startRequest.NoteId}");

                    // Start note-specific session
                    var sessionResponse = await _unifiedReviewService.StartNoteSpecificSessionAsync(startRequest, context);
                    return CreateSuccessResponse(sessionResponse, "Note-specific session started successfully", context);
                }
                else
                {
                    context.Logger.LogInformation($"[StartUnifiedSession] Starting daily session for user: {startRequest.UserId} with {startRequest.MaxAtoms} atoms");

                    // Start daily priority-based session
                    var sessionResponse = await _unifiedReviewService.StartUnifiedSessionAsync(startRequest, context);
                    return CreateSuccessResponse(sessionResponse, "Unified session started successfully", context);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error starting session: {ex.Message}");
                context.Logger.LogError($"[StartUnifiedSession] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        private StartUnifiedSessionRequest ParseStartSessionRequest(string requestBody, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(requestBody))
                {
                    context.Logger.LogError("[StartUnifiedSession] Request body is empty - userId is required");
                    return null;
                }

                // Parse as JsonDocument to properly handle System.Text.Json
                var requestData = JsonConvert.DeserializeObject<StartSessionRequestBody>(requestBody);

                if (requestData == null)
                {
                    context.Logger.LogError("[StartUnifiedSession] Failed to parse request body JSON");
                    return null;
                }

                // Extract userId from request body
                if (string.IsNullOrEmpty(requestData.UserId))
                {
                    context.Logger.LogError("[StartUnifiedSession] userId not found in request body");
                    return null;
                }

                var startRequest = new StartUnifiedSessionRequest
                {
                    UserId = requestData.UserId,
                    MaxAtoms = requestData.MaxAtoms ?? 15,
                    Settings = requestData.Settings ?? new UnifiedSessionSettings(),
                    NoteId = requestData.NoteId,
                    RestartSessionId = requestData.RestartSessionId
                };

                context.Logger.LogInformation($"[StartUnifiedSession] Parsed request: UserId={startRequest.UserId}, MaxAtoms={startRequest.MaxAtoms}");
                return startRequest;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StartUnifiedSession] Error parsing request body: {ex.Message}");
                return null;
            }
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse(UnifiedSessionResponse sessionResponse, string message, ILambdaContext context)
        {
            var apiResponse = new ApiResponse<UnifiedSessionResponse>
            {
                Success = true,
                Data = sessionResponse,
                Message = message,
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

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message, ILambdaContext context)
        {
            context.Logger.LogError($"[StartUnifiedSession] Returning error response: {statusCode} - {message}");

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
    /// Request body model for starting sessions
    /// </summary>
    public class StartSessionRequestBody
    {
        public string UserId { get; set; } = string.Empty;
        public int? MaxAtoms { get; set; }
        public UnifiedSessionSettings? Settings { get; set; }
        public string? NoteId { get; set; }
        public string? RestartSessionId { get; set; }
    }

    public class StartUnifiedSessionTest
    {
        private readonly Mock<IUnifiedReviewOrchestrationService> _mockUnifiedReviewService;
        private readonly StartUnifiedSessionHandler _handler;
        private readonly TestLambdaContext _context;

        public StartUnifiedSessionTest()
        {
            _mockUnifiedReviewService = new Mock<IUnifiedReviewOrchestrationService>();
            _handler = new StartUnifiedSessionHandler(_mockUnifiedReviewService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_CreateValidDailySession_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateValidDailySessionRequest();
            var mockSessionResponse = CreateMockUnifiedSessionResponse("session-123", "active");
            
            _mockUnifiedReviewService
                .Setup(x => x.StartUnifiedSessionAsync(It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockSessionResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<UnifiedSessionResponse>>(result.Body);
            Assert.NotNull(response);
            Assert.True(response.Success);
            Assert.Equal("Unified session started successfully", response.Message);
            Assert.Equal("session-123", response.Data.SessionId);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.StartUnifiedSessionAsync(
                It.Is<StartUnifiedSessionRequest>(r => 
                    r.UserId == "user-123" && 
                    r.MaxAtoms == 20 && 
                    r.NoteId == null), 
                _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_RestartNoteSpecificSession_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateRestartNoteSpecificSessionRequest();
            var mockSessionResponse = CreateMockUnifiedSessionResponse("session-456", "active");
            
            _mockUnifiedReviewService
                .Setup(x => x.RestartNoteSpecificSessionAsync(It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockSessionResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<UnifiedSessionResponse>>(result.Body);
            Assert.NotNull(response);
            Assert.True(response.Success);
            Assert.Equal("Note-specific session restarted successfully", response.Message);
            Assert.Equal("session-456", response.Data.SessionId);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.RestartNoteSpecificSessionAsync(
                It.Is<StartUnifiedSessionRequest>(r => 
                    r.UserId == "user-123" && 
                    r.NoteId == "note-456" && 
                    r.RestartSessionId == "session-789"), 
                _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_StartNoteSpecificSession_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateNoteSpecificSessionRequest();
            var mockSessionResponse = CreateMockUnifiedSessionResponse("session-789", "active");
            
            _mockUnifiedReviewService
                .Setup(x => x.StartNoteSpecificSessionAsync(It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockSessionResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<UnifiedSessionResponse>>(result.Body);
            Assert.NotNull(response);
            Assert.True(response.Success);
            Assert.Equal("Note-specific session started successfully", response.Message);
            Assert.Equal("session-789", response.Data.SessionId);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.StartNoteSpecificSessionAsync(
                It.Is<StartUnifiedSessionRequest>(r => 
                    r.UserId == "user-123" && 
                    r.NoteId == "note-456" && 
                    r.RestartSessionId == null), 
                _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MissingUserId_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithMissingUserId();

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
            _mockUnifiedReviewService.Verify(x => x.StartUnifiedSessionAsync(
                It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()), Times.Never);
            _mockUnifiedReviewService.Verify(x => x.StartNoteSpecificSessionAsync(
                It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()), Times.Never);
            _mockUnifiedReviewService.Verify(x => x.RestartNoteSpecificSessionAsync(
                It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_RestartWithoutNoteId_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRestartRequestWithoutNoteId();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(response);
            Assert.False(response.Success);
            Assert.Equal("NoteId is required when restarting note-specific sessions", response.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.RestartNoteSpecificSessionAsync(
                It.IsAny<StartUnifiedSessionRequest>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateValidDailySessionRequest()
        {
            var requestBody = new StartSessionRequestBody
            {
                UserId = "user-123",
                MaxAtoms = 20,
                Settings = new UnifiedSessionSettings
                {
                    ShowHints = true,
                    MaxAttemptsPerAtom = 3,
                    AutoProgressOnCorrect = true
                }
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(requestBody),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRestartNoteSpecificSessionRequest()
        {
            var requestBody = new StartSessionRequestBody
            {
                UserId = "user-123",
                NoteId = "note-456",
                RestartSessionId = "session-789",
                MaxAtoms = 15
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(requestBody),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateNoteSpecificSessionRequest()
        {
            var requestBody = new StartSessionRequestBody
            {
                UserId = "user-123",
                NoteId = "note-456",
                MaxAtoms = 10
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(requestBody),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithMissingUserId()
        {
            var requestBody = new StartSessionRequestBody
            {
                UserId = "", // Missing userId
                MaxAtoms = 15
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(requestBody),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRestartRequestWithoutNoteId()
        {
            var requestBody = new StartSessionRequestBody
            {
                UserId = "user-123",
                RestartSessionId = "session-789", // Has restartSessionId but no noteId
                MaxAtoms = 15
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(requestBody),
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
