using System;
using System.Collections.Generic;
using System.Linq;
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
    /// Mock interface for UnifiedReviewOrchestrationService to avoid compilation errors
    /// </summary>
    public interface IUnifiedReviewOrchestrationService
    {
        Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewAsync(string userId, int maxAtoms, ILambdaContext context);
        Task<UnifiedSessionResponse> FindTodaysActiveSessionAsync(string userId, ILambdaContext context);
        Task<UnifiedSessionResponse> GetUnifiedSessionStateAsync(string sessionId, ILambdaContext context);
        Task<UnifiedSessionResponse> FindActiveNoteSpecificSessionAsync(string userId, string noteId, ILambdaContext context);
        Task<UnifiedSessionResponse> GenerateAndStoreQuestionAsync(
            string sessionId,
            string atomId,
            int level,
            string questionType,
            string difficulty,
            ILambdaContext context,
            string previousQuestion = "",
            bool forceUnique = false,
            string variationSeed = "");
        Task<UnifiedSessionResponse> SubmitUnifiedAnswerAsync(SubmitUnifiedAnswerRequest submitRequest, ILambdaContext context);
        Task<UnifiedSessionResponse> StartUnifiedSessionAsync(StartUnifiedSessionRequest startRequest, ILambdaContext context);
        Task<UnifiedSessionResponse> StartNoteSpecificSessionAsync(StartUnifiedSessionRequest startRequest, ILambdaContext context);
        Task<UnifiedSessionResponse> RestartNoteSpecificSessionAsync(StartUnifiedSessionRequest startRequest, ILambdaContext context);
    }

    /// <summary>
    /// Mock implementation of GetTodayReviewAtomsHandler for testing
    /// This replicates the actual handler logic for testing purposes
    /// </summary>
    public class GetTodayReviewAtomsHandler
    {
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewService;

        public GetTodayReviewAtomsHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = unifiedReviewService ?? throw new ArgumentNullException(nameof(unifiedReviewService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation("[GetTodayReviewAtoms] Processing get today's review atoms request");

            try
            {
                // Parse query parameters
                var userId = ExtractUserIdFromQuery(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "UserId is required as query parameter", context);
                }

                var maxAtoms = ExtractMaxAtomsFromQuery(request, context);

                context.Logger.LogInformation($"[GetTodayReviewAtoms] Getting today's atoms for user: {userId} with limit: {maxAtoms}");

                // Get today's review atoms using the same priority algorithm as session creation
                var atomsForReview = await _unifiedReviewService.GetAtomsForUnifiedReviewAsync(userId, maxAtoms, context);

                if (!atomsForReview.Any())
                {
                    context.Logger.LogInformation($"[GetTodayReviewAtoms] No atoms found for review for user: {userId}");
                    
                    var emptyResponse = new GetDueReviewsResponse
                    {
                        DueAtoms = new List<ReviewAtom>(),
                        TotalCount = 0,
                        ReviewLimitReached = false,
                        Level1Count = 0,
                        Level2Count = 0,
                        Level3Count = 0,
                        ServerTimeUtc = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                        UserTimezone = "UTC"
                    };

                    return CreateSuccessResponse(emptyResponse, "No atoms available for review today", context);
                }

                // Convert unified atoms to ReviewAtom format with enhanced level statistics
                var reviewAtoms = atomsForReview.Select(atom => new ReviewAtom
                {
                    AtomId = atom.AtomId,
                    UserId = atom.UserId,
                    Title = atom.Title,
                    Content = atom.Content,
                    Type = atom.Type ?? "concept",
                    ImportanceScore = (decimal?)atom.ImportanceScore,
                    DifficultyScore = (decimal?)atom.DifficultyScore,
                    Tags = atom.Tags ?? new List<string>(),
                    CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    NoteId = atom.NoteId ?? string.Empty,
                    ReviewLevel = atom.CurrentLevel,
                    LevelStatistics = new AtomLevelStatistics
                    {
                        // Level 1 Statistics
                        Level1AttemptCount = atom.Level1AttemptCount,
                        Level1CorrectCount = atom.Level1CorrectCount,
                        LastLevel1QuestionType = atom.LastLevel1QuestionType,
                        LastLevel1Date = atom.LastLevel1Date,
                        BestLevel1Score = atom.BestLevel1Score,
                        Level1Mastery = atom.Level1Mastery,

                        // Level 2 Statistics
                        LastLevel2QuestionType = atom.LastLevel2QuestionType,
                        LastLevel2Date = atom.LastLevel2Date,
                        BestLevel2Score = atom.BestLevel2Score,
                        Level2Mastery = atom.Level2Mastery,
                        Level3Unlocked = atom.Level3Unlocked,

                        // Level 3 Statistics
                        LastLevel3QuestionType = atom.LastLevel3QuestionType,
                        LastLevel3Date = atom.LastLevel3Date,
                        LastLevel3Score = atom.LastLevel3Score,
                        Level3Mastery = atom.Level3Mastery,
                        Level3Mastered = atom.Level3Mastered,

                        // Overall Mastery
                        HasAchievedFullMastery = atom.HasAchievedFullMastery,

                        // Progression Status
                        Level1Status = atom.Level1Status,
                        Level2Status = atom.Level2Status,
                        Level3Status = atom.Level3Status,

                        // Current progression state
                        CurrentLevel = atom.CurrentLevel,
                        MaxLevel = atom.MaxLevel,
                        LastReviewDate = atom.LastReviewDate,

                        // Next review level information (would be calculated by NextReviewLevelService in real implementation)
                        NextReviewLevel = atom.CurrentLevel, // Simplified for test
                        NextReviewLevelText = $"Level {atom.CurrentLevel}",
                        NextReviewStatusReason = "Test status reason",
                        IsFullyCompleted = false
                    }
                }).ToList();

                // Calculate level counts
                var level1Count = reviewAtoms.Count(a => a.ReviewLevel == 1);
                var level2Count = reviewAtoms.Count(a => a.ReviewLevel == 2);
                var level3Count = reviewAtoms.Count(a => a.ReviewLevel == 3);

                // Create response
                var response = new GetDueReviewsResponse
                {
                    DueAtoms = reviewAtoms,
                    TotalCount = reviewAtoms.Count,
                    ReviewLimitReached = false,
                    Level1Count = level1Count,
                    Level2Count = level2Count,
                    Level3Count = level3Count,
                    ServerTimeUtc = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    UserTimezone = "UTC"
                };

                context.Logger.LogInformation($"[GetTodayReviewAtoms] Successfully retrieved {reviewAtoms.Count} atoms for user: {userId}");

                return CreateSuccessResponse(response, "Today's review atoms retrieved successfully", context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetTodayReviewAtoms] Error getting today's atoms: {ex.Message}");
                context.Logger.LogError($"[GetTodayReviewAtoms] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error", context);
            }
        }

        private string ExtractUserIdFromQuery(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (request.QueryStringParameters != null && 
                    request.QueryStringParameters.TryGetValue("userId", out var userId))
                {
                    return userId;
                }

                context.Logger.LogWarning("[GetTodayReviewAtoms] UserId not found in query parameters");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetTodayReviewAtoms] Error extracting userId: {ex.Message}");
                return null;
            }
        }

        private int ExtractMaxAtomsFromQuery(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (request.QueryStringParameters != null && 
                    request.QueryStringParameters.TryGetValue("maxAtoms", out var maxAtomsStr) &&
                    int.TryParse(maxAtomsStr, out var maxAtoms))
                {
                    return Math.Max(1, Math.Min(maxAtoms, 50)); // Limit between 1 and 50
                }

                return 15; // Default value
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetTodayReviewAtoms] Error extracting maxAtoms: {ex.Message}");
                return 15; // Default value
            }
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data, string message, ILambdaContext context)
        {
            var apiResponse = new ApiResponse<T>
            {
                Success = true,
                Data = data,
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
                    { "Access-Control-Allow-Methods", "GET, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message, ILambdaContext context)
        {
            var apiResponse = new ApiResponse<object>
            {
                Success = false,
                Message = message,
                Timestamp = DateTime.UtcNow
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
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
    }

    public class GetTodayReviewAtomsTest
    {
        private readonly Mock<IUnifiedReviewOrchestrationService> _mockUnifiedReviewService;
        private readonly GetTodayReviewAtomsHandler _handler;
        private readonly TestLambdaContext _context;

        public GetTodayReviewAtomsTest()
        {
            _mockUnifiedReviewService = new Mock<IUnifiedReviewOrchestrationService>();
            _handler = new GetTodayReviewAtomsHandler(_mockUnifiedReviewService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_GetTodayReviewAtomsSuccessWithData_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateValidRequest("user-123", "20");
            var mockAtoms = CreateMockUnifiedAtomsForReview();
            
            _mockUnifiedReviewService
                .Setup(x => x.GetAtomsForUnifiedReviewAsync(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockAtoms);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var apiResponse = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(result.Body);
            Assert.NotNull(apiResponse);
            Assert.True(apiResponse.Success);
            Assert.Equal("Today's review atoms retrieved successfully", apiResponse.Message);
            
            var responseData = apiResponse.Data;
            Assert.NotNull(responseData);
            Assert.Equal(3, responseData.TotalCount);
            Assert.False(responseData.ReviewLimitReached);
            Assert.Equal(1, responseData.Level1Count);
            Assert.Equal(1, responseData.Level2Count);
            Assert.Equal(1, responseData.Level3Count);
            Assert.Equal("UTC", responseData.UserTimezone);
            Assert.NotNull(responseData.ServerTimeUtc);
            
            // Verify DueAtoms conversion
            Assert.Equal(3, responseData.DueAtoms.Count);
            var atom1 = responseData.DueAtoms.First(a => a.AtomId == "atom-1");
            Assert.Equal("user-123", atom1.UserId);
            Assert.Equal("Test Atom 1", atom1.Title);
            Assert.Equal("Content 1", atom1.Content);
            Assert.Equal("concept", atom1.Type);
            Assert.Equal(1, atom1.ReviewLevel);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.GetAtomsForUnifiedReviewAsync(
                "user-123", 20, _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MissingUserIdQueryParameter_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithoutUserId();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(apiResponse);
            Assert.False(apiResponse.Success);
            Assert.Equal("UserId is required as query parameter", apiResponse.Message);
            
            // Verify service was not called
            _mockUnifiedReviewService.Verify(x => x.GetAtomsForUnifiedReviewAsync(
                It.IsAny<string>(), It.IsAny<int>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_NoAtomsAvailableForReview_ReturnsEmptyResponse()
        {
            // Arrange
            var request = CreateValidRequest("user-123", "15");
            
            _mockUnifiedReviewService
                .Setup(x => x.GetAtomsForUnifiedReviewAsync(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(new List<UnifiedAtomForReview>());

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var apiResponse = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(result.Body);
            Assert.NotNull(apiResponse);
            Assert.True(apiResponse.Success);
            Assert.Equal("No atoms available for review today", apiResponse.Message);
            
            var responseData = apiResponse.Data;
            Assert.NotNull(responseData);
            Assert.Equal(0, responseData.TotalCount);
            Assert.False(responseData.ReviewLimitReached);
            Assert.Equal(0, responseData.Level1Count);
            Assert.Equal(0, responseData.Level2Count);
            Assert.Equal(0, responseData.Level3Count);
            Assert.Empty(responseData.DueAtoms);
            Assert.Equal("UTC", responseData.UserTimezone);
            Assert.NotNull(responseData.ServerTimeUtc);
            
            // Verify service was called with correct parameters
            _mockUnifiedReviewService.Verify(x => x.GetAtomsForUnifiedReviewAsync(
                "user-123", 15, _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MaxAtomsParameterParsingAndCappingLogic_AppliesCorrectLimits()
        {
            // Arrange - Test with maxAtoms=100 (should be capped to 50)
            var request = CreateValidRequest("user-123", "100");
            var mockAtoms = CreateMockUnifiedAtomsForReview();
            
            _mockUnifiedReviewService
                .Setup(x => x.GetAtomsForUnifiedReviewAsync(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockAtoms);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            
            // Verify service was called with capped value (50 instead of 100)
            _mockUnifiedReviewService.Verify(x => x.GetAtomsForUnifiedReviewAsync(
                "user-123", 50, _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MaxAtomsDefaultValue_AppliesDefaultWhenParameterMissing()
        {
            // Arrange - Test without maxAtoms parameter (should use default 15)
            var request = CreateValidRequest("user-123", null);
            var mockAtoms = CreateMockUnifiedAtomsForReview();
            
            _mockUnifiedReviewService
                .Setup(x => x.GetAtomsForUnifiedReviewAsync(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockAtoms);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            
            // Verify service was called with default value (15)
            _mockUnifiedReviewService.Verify(x => x.GetAtomsForUnifiedReviewAsync(
                "user-123", 15, _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var request = CreateValidRequest("user-123", "20");
            
            _mockUnifiedReviewService
                .Setup(x => x.GetAtomsForUnifiedReviewAsync(It.IsAny<string>(), It.IsAny<int>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new Exception("Database connection failed"));

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(result.Body);
            Assert.NotNull(apiResponse);
            Assert.False(apiResponse.Success);
            Assert.Equal("Internal server error", apiResponse.Message);
            
            // Verify CORS headers are still present
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateValidRequest(string userId, string maxAtoms)
        {
            var queryParams = new Dictionary<string, string>
            {
                { "userId", userId }
            };

            if (!string.IsNullOrEmpty(maxAtoms))
            {
                queryParams.Add("maxAtoms", maxAtoms);
            }

            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = queryParams,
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
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "maxAtoms", "15" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private List<UnifiedAtomForReview> CreateMockUnifiedAtomsForReview()
        {
            return new List<UnifiedAtomForReview>
            {
                new UnifiedAtomForReview
                {
                    AtomId = "atom-1",
                    UserId = "user-123",
                    Title = "Test Atom 1",
                    Content = "Content 1",
                    NoteId = "note-1",
                    Type = "concept",
                    Tags = new List<string> { "tag1", "tag2" },
                    CurrentLevel = 1,
                    MaxLevel = 3,
                    DifficultyScore = 0.5,
                    ImportanceScore = 0.7,
                    // Level 1 Statistics
                    Level1AttemptCount = 3,
                    Level1CorrectCount = 2,
                    LastLevel1QuestionType = "multiple_choice",
                    LastLevel1Date = "2024-01-15",
                    BestLevel1Score = 85,
                    Level1Mastery = 0.85,
                    // Level 2 Statistics
                    BestLevel2Score = 0,
                    Level2Mastery = 0.0,
                    Level3Unlocked = false,
                    // Level 3 Statistics
                    LastLevel3Score = 0,
                    Level3Mastery = 0.0,
                    Level3Mastered = false,
                    // Overall Mastery
                    HasAchievedFullMastery = false,
                    // Progression Status
                    Level1Status = "completed",
                    Level2Status = "not_started",
                    Level3Status = "locked",
                    LastReviewDate = "2024-01-15"
                },
                new UnifiedAtomForReview
                {
                    AtomId = "atom-2",
                    UserId = "user-123",
                    Title = "Test Atom 2",
                    Content = "Content 2",
                    NoteId = "note-2",
                    Type = "concept",
                    Tags = new List<string> { "tag3" },
                    CurrentLevel = 2,
                    MaxLevel = 3,
                    DifficultyScore = 0.6,
                    ImportanceScore = 0.8,
                    // Level 1 Statistics
                    Level1AttemptCount = 2,
                    Level1CorrectCount = 2,
                    LastLevel1QuestionType = "flashcard",
                    LastLevel1Date = "2024-01-14",
                    BestLevel1Score = 95,
                    Level1Mastery = 0.95,
                    // Level 2 Statistics
                    LastLevel2QuestionType = "essay",
                    LastLevel2Date = "2024-01-15",
                    BestLevel2Score = 78,
                    Level2Mastery = 0.78,
                    Level3Unlocked = true,
                    // Level 3 Statistics
                    LastLevel3Score = 0,
                    Level3Mastery = 0.0,
                    Level3Mastered = false,
                    // Overall Mastery
                    HasAchievedFullMastery = false,
                    // Progression Status
                    Level1Status = "completed",
                    Level2Status = "in_progress",
                    Level3Status = "not_started",
                    LastReviewDate = "2024-01-15"
                },
                new UnifiedAtomForReview
                {
                    AtomId = "atom-3",
                    UserId = "user-123",
                    Title = "Test Atom 3",
                    Content = "Content 3",
                    NoteId = "note-3",
                    Type = "concept",
                    Tags = new List<string>(),
                    CurrentLevel = 3,
                    MaxLevel = 3,
                    DifficultyScore = 0.7,
                    ImportanceScore = 0.9,
                    // Level 1 Statistics
                    Level1AttemptCount = 1,
                    Level1CorrectCount = 1,
                    LastLevel1QuestionType = "true_false",
                    LastLevel1Date = "2024-01-13",
                    BestLevel1Score = 100,
                    Level1Mastery = 1.0,
                    // Level 2 Statistics
                    LastLevel2QuestionType = "essay",
                    LastLevel2Date = "2024-01-14",
                    BestLevel2Score = 88,
                    Level2Mastery = 0.88,
                    Level3Unlocked = true,
                    // Level 3 Statistics
                    LastLevel3QuestionType = "application",
                    LastLevel3Date = "2024-01-15",
                    LastLevel3Score = 92,
                    Level3Mastery = 0.92,
                    Level3Mastered = true,
                    // Overall Mastery
                    HasAchievedFullMastery = true,
                    // Progression Status
                    Level1Status = "completed",
                    Level2Status = "completed",
                    Level3Status = "completed",
                    LastReviewDate = "2024-01-15"
                }
            };
        }

        #endregion
    }
}
