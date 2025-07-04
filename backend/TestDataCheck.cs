using System;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using ReviewSystemFunction.Services;

namespace TestDataCheck
{
    public class TestDataChecker
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly ReviewService _reviewService;

        public TestDataChecker()
        {
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            _dynamoDbClient = new AmazonDynamoDBClient();
            _reviewService = new ReviewService(_dynamoDbClient);
        }

        public async Task CheckUserData()
        {
            var userId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6";
            
            Console.WriteLine($"🔍 Checking data for user: {userId}");
            
            try
            {
                // Check ReviewAtoms table
                var reviewAtomsRequest = new ScanRequest
                {
                    TableName = "ReviewAtoms",
                    FilterExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } }
                    },
                    Limit = 5
                };

                var reviewAtomsResponse = await _dynamoDbClient.ScanAsync(reviewAtomsRequest);
                Console.WriteLine($"📊 Found {reviewAtomsResponse.Items.Count} ReviewAtoms for user");

                foreach (var item in reviewAtomsResponse.Items)
                {
                    var atomId = item.TryGetValue("AtomId", out var atomIdAttr) ? atomIdAttr.S : "Unknown";
                    var difficultyScore = item.TryGetValue("DifficultyScore", out var diffAttr) ? diffAttr.N : "Not set";
                    var importanceScore = item.TryGetValue("ImportanceScore", out var impAttr) ? impAttr.N : "Not set";
                    
                    Console.WriteLine($"  📝 Atom {atomId}: Difficulty={difficultyScore}, Importance={importanceScore}");
                }

                // Check Atoms table
                var atomsRequest = new ScanRequest
                {
                    TableName = "Atoms",
                    FilterExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } }
                    },
                    Limit = 5
                };

                var atomsResponse = await _dynamoDbClient.ScanAsync(atomsRequest);
                Console.WriteLine($"📊 Found {atomsResponse.Items.Count} Atoms for user");

                foreach (var item in atomsResponse.Items)
                {
                    var atomId = item.TryGetValue("AtomId", out var atomIdAttr) ? atomIdAttr.S : "Unknown";
                    var difficultyScore = item.TryGetValue("DifficultyScore", out var diffAttr) ? diffAttr.N : "Not set";
                    var importanceScore = item.TryGetValue("ImportanceScore", out var impAttr) ? impAttr.N : "Not set";
                    
                    Console.WriteLine($"  📝 Atom {atomId}: Difficulty={difficultyScore}, Importance={importanceScore}");
                }

                // Test the review service
                Console.WriteLine("🧪 Testing ReviewService.GetDueReviews...");
                var dueReviews = await _reviewService.GetDueReviews(userId);
                Console.WriteLine($"📋 Found {dueReviews.Count} due reviews");

                foreach (var review in dueReviews.Take(3))
                {
                    Console.WriteLine($"  📝 Due: {review.AtomId} - Level {review.Level} - Priority {review.Priority:F2}");
                    Console.WriteLine($"      Difficulty: {review.DifficultyScore}, Importance: {review.ImportanceScore}");
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Error: {ex.Message}");
                Console.WriteLine($"📍 Stack trace: {ex.StackTrace}");
            }
        }
    }

    public class Function
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var checker = new TestDataChecker();
            await checker.CheckUserData();

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = "Data check completed - see logs for results"
            };
        }
    }
}
