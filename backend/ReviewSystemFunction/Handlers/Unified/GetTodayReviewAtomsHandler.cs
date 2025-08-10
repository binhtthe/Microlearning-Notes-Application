using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.Serialization.SystemTextJson;
using Common.Helpers;
using Common.Models;
using Common.Responses;
using Common.Services;
using ReviewSystemFunction.Services.Unified;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Unified
{
    /// <summary>
    /// Handler for getting today's review atoms without creating a session
    /// This is a read-only operation that shows what atoms are available for review
    /// </summary>
    public class GetTodayReviewAtomsHandler
    {
        private readonly UnifiedReviewOrchestrationService _unifiedReviewService;

        public GetTodayReviewAtomsHandler(IUnifiedReviewOrchestrationService unifiedReviewService)
        {
            _unifiedReviewService = (UnifiedReviewOrchestrationService)(unifiedReviewService ?? throw new ArgumentNullException(nameof(unifiedReviewService)));
        }

        /// <summary>
        /// Handle the get today's review atoms request
        /// </summary>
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

                // Get today's complete atom list for display (without filtering out reviewed atoms)
                // This ensures the daily atom list remains consistent throughout the day
                var atomsForReview = await _unifiedReviewService.GetTodaysCompleteAtomListAsync(userId, maxAtoms, context);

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

                // Convert unified atoms to ReviewAtom format with enhanced level statistics and today's review status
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
                    CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"), // Default value
                    UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"), // Default value
                    NoteId = atom.NoteId ?? string.Empty,
                    ReviewLevel = atom.ReviewLevel, // Use the calculated ReviewLevel from the new service
                    // Add today's review status information
                    TodayReviewStatus = atom.TodayReviewStatus,
                    TodayReviewCompleted = atom.TodayReviewCompleted,
                    TodayFailedAtLevel = atom.TodayFailedAtLevel,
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

                        // Next review level information (calculated from actual attempt data)
                        NextReviewLevel = atom.ReviewLevel == 4 ? 0 : atom.ReviewLevel, // 0 means completed
                        NextReviewLevelText = atom.ReviewLevel == 4 ? "Completed" : $"Level {atom.ReviewLevel}",
                        NextReviewStatusReason = GetReviewStatusReason(atom.ReviewLevel),
                        IsFullyCompleted = atom.ReviewLevel == 4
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

        /// <summary>
        /// Extract userId from query parameters
        /// </summary>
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

        /// <summary>
        /// Get review status reason based on review level
        /// </summary>
        private string GetReviewStatusReason(int reviewLevel)
        {
            return reviewLevel switch
            {
                1 => "Ready for Level 1 review",
                2 => "Level 1 completed, ready for Level 2",
                3 => "Level 2 completed, ready for Level 3",
                4 => "All levels completed",
                _ => "Unknown status"
            };
        }

        /// <summary>
        /// Extract maxAtoms from query parameters with default value
        /// </summary>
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

        /// <summary>
        /// Create a success response
        /// </summary>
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

        /// <summary>
        /// Create an error response
        /// </summary>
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
    }

    /// <summary>
    /// Lambda function entry point for getting today's review atoms
    /// </summary>
    public class GetTodayReviewAtomsFunction
    {
        private readonly GetTodayReviewAtomsHandler _handler;

        public GetTodayReviewAtomsFunction()
        {
            // Initialize dependencies (would be done via DI container in real implementation)
            _handler = new GetTodayReviewAtomsHandler(null); // TODO: Inject actual service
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
