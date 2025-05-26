using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Responses;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers
{
    public class GetDueReviewsHandler
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _atomsTableName;

        public GetDueReviewsHandler(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "NeuroBrain-Atoms";
        }

        public async Task<APIGatewayProxyResponse> HandleAsync(APIGatewayProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Starting GetDueReviews handler");

                // Extract and validate parameters
                var userId = request.QueryStringParameters?.GetValueOrDefault("user_id");
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "user_id is required");
                }

                var limitStr = request.QueryStringParameters?.GetValueOrDefault("limit", "50");
                if (!int.TryParse(limitStr, out var limit) || limit <= 0)
                {
                    limit = 50;
                }

                // Ensure reasonable limit
                limit = Math.Min(limit, 100);

                context.Logger.LogInformation($"Getting due atoms for user: {userId}, limit: {limit}");

                // Get due atoms
                var dueAtoms = await GetDueAtomsAsync(userId, limit, context);

                // Sort by priority (importance * urgency)
                var sortedAtoms = dueAtoms
                    .Select(atom => new
                    {
                        Atom = atom,
                        Priority = CalculatePriority(atom)
                    })
                    .OrderByDescending(x => x.Priority)
                    .Select(x => x.Atom)
                    .ToList();

                var response = new GetDueReviewsResponse
                {
                    DueAtoms = sortedAtoms,
                    TotalCount = sortedAtoms.Count,
                    ReviewLimitReached = sortedAtoms.Count >= limit,
                    EstimatedReviewTimeMinutes = CalculateEstimatedTime(sortedAtoms),
                    NextReviewTime = GetNextReviewTime(sortedAtoms)
                };

                context.Logger.LogInformation($"Found {sortedAtoms.Count} due atoms");

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetDueReviews: {ex.Message}");
                return CreateErrorResponse(500, "Failed to fetch due atoms");
            }
        }

        private async Task<List<ReviewAtom>> GetDueAtomsAsync(string userId, int limit, ILambdaContext context)
        {
            var currentTime = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            
            // Use GSI to query by user_id and filter by review date
            var request = new QueryRequest
            {
                TableName = _atomsTableName,
                IndexName = "UserIdIndex", // Assuming GSI on user_id
                KeyConditionExpression = "user_id = :userId",
                FilterExpression = "next_review_date <= :currentTime AND attribute_exists(next_review_date)",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":userId"] = new AttributeValue { S = userId },
                    [":currentTime"] = new AttributeValue { S = currentTime }
                },
                Limit = limit * 2, // Get more to account for filtering
                ScanIndexForward = true
            };

            var dueAtoms = new List<ReviewAtom>();
            string lastEvaluatedKey = null;

            do
            {
                if (!string.IsNullOrEmpty(lastEvaluatedKey))
                {
                    request.ExclusiveStartKey = JsonConvert.DeserializeObject<Dictionary<string, AttributeValue>>(lastEvaluatedKey);
                }

                var response = await _dynamoDbClient.QueryAsync(request);

                foreach (var item in response.Items)
                {
                    try
                    {
                        var atom = MapDynamoDbItemToReviewAtom(item);
                        if (atom != null && IsAtomDueForReview(atom.NextReviewDate))
                        {
                            dueAtoms.Add(atom);
                        }
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogWarning($"Failed to map atom item: {ex.Message}");
                    }
                }

                lastEvaluatedKey = response.LastEvaluatedKey?.Count > 0 
                    ? JsonConvert.SerializeObject(response.LastEvaluatedKey) 
                    : null;

            } while (!string.IsNullOrEmpty(lastEvaluatedKey) && dueAtoms.Count < limit);

            return dueAtoms.Take(limit).ToList();
        }

        private ReviewAtom MapDynamoDbItemToReviewAtom(Dictionary<string, AttributeValue> item)
        {
            return new ReviewAtom
            {
                AtomId = item.GetValueOrDefault("atom_id")?.S,
                UserId = item.GetValueOrDefault("user_id")?.S,
                Content = item.GetValueOrDefault("content")?.S,
                Type = item.GetValueOrDefault("type")?.S ?? "concept",
                ImportanceScore = ParseDecimal(item.GetValueOrDefault("importance_score")),
                DifficultyScore = ParseDecimal(item.GetValueOrDefault("difficulty_score")),
                CurrentInterval = ParseInt(item.GetValueOrDefault("current_interval")),
                EaseFactor = ParseDecimal(item.GetValueOrDefault("ease_factor")),
                ReviewCount = ParseInt(item.GetValueOrDefault("review_count")),
                NextReviewDate = item.GetValueOrDefault("next_review_date")?.S,
                LastReviewDate = item.GetValueOrDefault("last_review_date")?.S,
                Tags = item.GetValueOrDefault("tags")?.SS?.ToList() ?? new List<string>(),
                CreatedAt = item.GetValueOrDefault("created_at")?.S,
                UpdatedAt = item.GetValueOrDefault("updated_at")?.S
            };
        }

        private bool IsAtomDueForReview(string nextReviewDate)
        {
            if (string.IsNullOrEmpty(nextReviewDate))
                return true; // Never reviewed, so it's due

            if (DateTime.TryParse(nextReviewDate, out var reviewDate))
            {
                return reviewDate <= DateTime.UtcNow;
            }

            return false;
        }

        private double CalculatePriority(ReviewAtom atom)
        {
            var importanceScore = (double)(atom.ImportanceScore ?? 0.5m);
            var urgencyScore = CalculateUrgencyScore(atom.NextReviewDate);
            
            // Priority = Importance * Urgency
            // Add slight randomization to prevent always showing same order
            var random = new Random().NextDouble() * 0.1; // 10% randomization
            return (importanceScore * urgencyScore) + random;
        }

        private double CalculateUrgencyScore(string nextReviewDate)
        {
            if (string.IsNullOrEmpty(nextReviewDate))
                return 1.0; // Maximum urgency for never-reviewed atoms

            if (!DateTime.TryParse(nextReviewDate, out var reviewDate))
                return 0.5; // Default urgency if date is invalid

            var currentTime = DateTime.UtcNow;
            
            if (reviewDate <= currentTime)
            {
                // Overdue - calculate how much
                var overdueHours = (currentTime - reviewDate).TotalHours;
                // Max urgency after 24 hours, linear increase
                return Math.Min(1.0, 0.5 + (overdueHours / 48.0));
            }
            
            return 0.1; // Low urgency for future reviews
        }

        private int CalculateEstimatedTime(List<ReviewAtom> atoms)
        {
            // Estimate 1.5 minutes per atom on average
            // Adjust based on difficulty and review history
            var totalMinutes = 0.0;

            foreach (var atom in atoms)
            {
                var baseTime = 1.5; // Base time in minutes
                var difficultyMultiplier = 1.0 + ((double)(atom.DifficultyScore ?? 0.5m) - 0.5);
                var reviewCountAdjustment = Math.Max(0.5, 1.0 - (atom.ReviewCount * 0.1));
                
                totalMinutes += baseTime * difficultyMultiplier * reviewCountAdjustment;
            }

            return (int)Math.Ceiling(totalMinutes);
        }

        private string GetNextReviewTime(List<ReviewAtom> atoms)
        {
            if (!atoms.Any())
                return null;

            // Find the earliest next review time from remaining atoms
            // This would require querying for atoms not in current batch
            // For now, return next hour as placeholder
            return DateTime.UtcNow.AddHours(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        }

        private decimal ParseDecimal(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return 0.5m; // Default value

            return decimal.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result) 
                ? result 
                : 0.5m;
        }

        private int ParseInt(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return 0;

            return int.TryParse(attributeValue.N, out var result) ? result : 0;
        }

        private APIGatewayProxyResponse CreateSuccessResponse(object data)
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
                    Error = message,
                    Timestamp = DateTime.UtcNow
                })
            };
        }
    }
}
