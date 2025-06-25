using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Responses;
using Common.Helpers;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Handlers
{
    public class GetDueReviewsHandler
    {
        private readonly IThreeLevelReviewService _threeLevelReviewService;

        public GetDueReviewsHandler(IThreeLevelReviewService threeLevelReviewService)
        {
            _threeLevelReviewService = threeLevelReviewService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Starting GetDueReviews handler at {DateTime.UtcNow}");

            var requestJson = JsonHelper.SerializePretty(request);
            context.Logger.LogInformation($"Request GetDueReviews: {requestJson}");


            // Extract and validate parameters - Handler responsibility
            string? userId = null;
            if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("user_id"))
            {
                userId = request.QueryStringParameters["user_id"];
            }

            if (string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    //test
                    StatusCode = 400,
                    Body = JsonConvert.SerializeObject(new ApiResponse<GetDueReviewsResponse>
                    {
                        Success = false,
                        Message = "Failed getting due review."
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Default to 15 atoms per day for optimal learning pace
            string limitStr = "15";
            if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("limit"))
            {
                limitStr = request.QueryStringParameters["limit"];
            }

            if (!int.TryParse(limitStr, out var limit) || limit <= 0)
            {
                limit = 15;
            }

            // Ensure reasonable limit - default to 15 atoms per day, max 30
            limit = Math.Min(limit, 30);

            context.Logger.LogInformation($"Getting due atoms for display for user: {userId}, limit: {limit}");

            // Use display method to show all atoms (including reviewed ones) with their status
            var reviewData = await _threeLevelReviewService.GetDueReviewsForDisplayAsync(userId, limit, context);

            // Calculate level counts for frontend display
            var level1Count = reviewData.SortedAtoms.Count(atom => atom.ReviewLevel == 1);
            var level2Count = reviewData.SortedAtoms.Count(atom => atom.ReviewLevel == 2);
            var level3Count = reviewData.SortedAtoms.Count(atom => atom.ReviewLevel == 3);

            context.Logger.LogInformation($"Level breakdown: Level 1: {level1Count}, Level 2: {level2Count}, Level 3: {level3Count}");

            // Debug: Log each atom's ReviewLevel
            foreach (var atom in reviewData.SortedAtoms)
            {
                context.Logger.LogInformation($"Atom {atom.AtomId} has ReviewLevel: {atom.ReviewLevel}");
            }

            // Prepare response - Handler responsibility
            var response = new GetDueReviewsResponse
            {
                DueAtoms = reviewData.SortedAtoms,
                TotalCount = reviewData.SortedAtoms.Count,
                ReviewLimitReached = reviewData.SortedAtoms.Count >= limit,
                EstimatedReviewTimeMinutes = reviewData.EstimatedTimeMinutes,
                // NextReviewTime removed - using priority-based algorithm

                // Level breakdown for frontend display
                Level1Count = level1Count,
                Level2Count = level2Count,
                Level3Count = level3Count,

                // Add timezone context for frontend
                ServerTimeUtc = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UserTimezone = "UTC" // TODO: Get from user profile when implemented
            };

            context.Logger.LogInformation($"Found {reviewData.SortedAtoms.Count} due atoms");

            // Debug: Log the response structure before serialization
            context.Logger.LogInformation($"Response structure - TotalCount: {response.TotalCount}, Level1Count: {response.Level1Count}, Level2Count: {response.Level2Count}, Level3Count: {response.Level3Count}");

            var apiResponse = new ApiResponse<GetDueReviewsResponse>
            {
                Success = true,
                Data = response,
                Message = "Notes retrieved successfully"
            };

            var serializedResponse = JsonHelper.Serialize(apiResponse);
            context.Logger.LogInformation($"Serialized response (first 500 chars): {serializedResponse.Substring(0, Math.Min(500, serializedResponse.Length))}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = serializedResponse,
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

/*        private APIGatewayProxyResponse CreateSuccessResponse(object data)
        {
            return new APIGatewayProxyResponse
            {
                StatusCode = 200,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*",
                    ["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS",
                    ["Access-Control-Allow-Headers"] = "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token"
                },
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
                {
                    Success = true,
                    Data = data,
                    Message = "Due atoms retrieved successfully"
                })
            };
        }

        private APIGatewayProxyResponse CreateErrorResponse(int statusCode, string message)
        {
            return new APIGatewayProxyResponse
            {
                StatusCode = statusCode,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*"
                },
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
                {
                    Success = false,
                    Message = message,
                    Timestamp = DateTime.UtcNow
                })
            };
        }*/
    }
}
