using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.DynamoDBv2;
using ReviewSystemFunction.Handlers;
using ReviewSystemFunction.Services;
using Common.Responses;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Tests
{
    public class GetDueReviewsHandlerTests
    {
        private readonly ITestOutputHelper _output;
        private readonly string _testUserId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6";

        public GetDueReviewsHandlerTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task GetDueReviews_ShouldReturn15AtomsPerDay_WhenAtomsAreDue()
        {
            // Arrange
            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/review/due"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "user_id", _testUserId },
                    { "limit", "15" }
                }
            };

            // Act
            _output.WriteLine($"Testing GetDueReviews for user: {_testUserId}");
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            _output.WriteLine($"Total atoms returned: {responseBody.Data.TotalCount}");
            _output.WriteLine($"Level 1 Count: {responseBody.Data.Level1Count}");
            _output.WriteLine($"Level 2 Count: {responseBody.Data.Level2Count}");
            _output.WriteLine($"Level 3 Count: {responseBody.Data.Level3Count}");
            _output.WriteLine($"Estimated time: {responseBody.Data.EstimatedReviewTimeMinutes} minutes");
            
            // Verify we get atoms (should be at least our test atoms)
            Assert.True(responseBody.Data.TotalCount > 0, "Should return at least some atoms due for review");
            
            // Verify the limit is respected (max 15 atoms per day)
            Assert.True(responseBody.Data.TotalCount <= 15, "Should not exceed 15 atoms per day limit");
            
            // Verify level breakdown adds up to total
            var levelSum = responseBody.Data.Level1Count + responseBody.Data.Level2Count + responseBody.Data.Level3Count;
            Assert.Equal(responseBody.Data.TotalCount, levelSum);
            
            // Log details of returned atoms
            foreach (var atom in responseBody.Data.DueAtoms)
            {
                _output.WriteLine($"Atom: {atom.AtomId} - Title: {atom.Title} - Level: {atom.ReviewLevel} - Priority: {atom.Priority}");
            }
        }

        [Fact]
        public async Task GetDueReviews_ShouldReturnPrioritySortedAtoms_WhenMultipleAtomsDue()
        {
            // Arrange
            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/review/due"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "user_id", _testUserId },
                    { "limit", "10" }
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response.Body);
            Assert.True(responseBody.Success);
            
            // Verify atoms are sorted by priority (highest first)
            if (responseBody.Data.DueAtoms.Count > 1)
            {
                for (int i = 0; i < responseBody.Data.DueAtoms.Count - 1; i++)
                {
                    var currentPriority = responseBody.Data.DueAtoms[i].Priority;
                    var nextPriority = responseBody.Data.DueAtoms[i + 1].Priority;
                    
                    _output.WriteLine($"Atom {i}: Priority {currentPriority}, Atom {i+1}: Priority {nextPriority}");
                    
                    // Priority should be in descending order (highest first)
                    Assert.True(currentPriority >= nextPriority, 
                        $"Atoms should be sorted by priority descending. Found {currentPriority} before {nextPriority}");
                }
            }
        }

        [Fact]
        public async Task GetDueReviews_ShouldHandleNoUserIdHeader_ReturnError()
        {
            // Arrange
            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/review/due"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    // Missing user_id parameter
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Failed getting due review", responseBody.Message);
        }

        [Fact]
        public async Task GetDueReviews_ShouldRespectCustomLimit_WhenProvided()
        {
            // Arrange
            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/review/due"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "user_id", _testUserId },
                    { "limit", "5" }
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response.Body);
            Assert.True(responseBody.Success);
            
            // Should respect the custom limit of 5
            Assert.True(responseBody.Data.TotalCount <= 5, "Should respect custom limit of 5 atoms");
            
            _output.WriteLine($"Custom limit test - Returned {responseBody.Data.TotalCount} atoms (max 5 requested)");
        }

        [Fact]
        public async Task GetDueReviews_ShouldEnforceMaxLimit_WhenExcessiveLimit()
        {
            // Arrange
            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/review/due"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "user_id", _testUserId },
                    { "limit", "100" } // Excessive limit
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response.Body);
            Assert.True(responseBody.Success);
            
            // Should enforce max limit of 30
            Assert.True(responseBody.Data.TotalCount <= 30, "Should enforce maximum limit of 30 atoms");
            
            _output.WriteLine($"Max limit test - Returned {responseBody.Data.TotalCount} atoms (max 30 enforced)");
        }
    }
}
