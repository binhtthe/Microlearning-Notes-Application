using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using ReviewSystemFunction.Handlers.Unified;
using ReviewSystemFunction.Services.Unified;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    public class GetTodayReviewAtomsHandlerTests
    {
        private readonly ITestOutputHelper _output;

        public GetTodayReviewAtomsHandlerTests(ITestOutputHelper output)
        {
            _output = output;
            // Set AWS region for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task GetTodayReviewAtoms_WithValidUserId_ShouldReturnAtoms()
        {
            // Arrange
            var mockService = new MockUnifiedReviewOrchestrationService();
            var handler = new GetTodayReviewAtomsHandler(mockService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/reviews/today"
                    }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", "test-user-123" },
                    { "maxAtoms", "5" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);

            var responseData = JsonSerializer.Deserialize<JsonElement>(response.Body);
            Assert.True(responseData.GetProperty("success").GetBoolean());
            
            var data = responseData.GetProperty("data");
            Assert.True(data.TryGetProperty("dueAtoms", out var dueAtoms));
            Assert.True(data.TryGetProperty("totalCount", out var totalCount));
            
            _output.WriteLine($"Total atoms returned: {totalCount.GetInt32()}");
        }

        [Fact]
        public async Task GetTodayReviewAtoms_WithoutUserId_ShouldReturnBadRequest()
        {
            // Arrange
            var mockService = new MockUnifiedReviewOrchestrationService();
            var handler = new GetTodayReviewAtomsHandler(mockService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/reviews/today"
                    }
                },
                QueryStringParameters = new Dictionary<string, string>(),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);

            var responseData = JsonSerializer.Deserialize<JsonElement>(response.Body);
            Assert.False(responseData.GetProperty("success").GetBoolean());
        }

        [Fact]
        public async Task GetTodayReviewAtoms_WithNoAtoms_ShouldReturnEmptyResponse()
        {
            // Arrange
            var mockService = new MockUnifiedReviewOrchestrationService(returnEmptyAtoms: true);
            var handler = new GetTodayReviewAtomsHandler(mockService);
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/reviews/today"
                    }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", "test-user-no-atoms" },
                    { "maxAtoms", "5" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);

            var responseData = JsonSerializer.Deserialize<JsonElement>(response.Body);
            Assert.True(responseData.GetProperty("success").GetBoolean());
            
            var data = responseData.GetProperty("data");
            var dueAtoms = data.GetProperty("dueAtoms");
            Assert.Equal(0, dueAtoms.GetArrayLength());
            Assert.Equal(0, data.GetProperty("totalCount").GetInt32());
            
            _output.WriteLine("Successfully returned empty response for user with no atoms");
        }
    }

    /// <summary>
    /// Mock implementation for testing
    /// </summary>
    public class MockUnifiedReviewOrchestrationService : IUnifiedReviewOrchestrationService
    {
        private readonly bool _returnEmptyAtoms;

        public MockUnifiedReviewOrchestrationService(bool returnEmptyAtoms = false)
        {
            _returnEmptyAtoms = returnEmptyAtoms;
        }

        public async Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            if (_returnEmptyAtoms)
            {
                return new List<UnifiedAtomForReview>();
            }

            // Return mock atoms for testing
            return new List<UnifiedAtomForReview>
            {
                new UnifiedAtomForReview
                {
                    AtomId = "atom-1",
                    UserId = userId,
                    Title = "Test Atom 1",
                    Content = "This is test content for atom 1",
                    Type = "concept",
                    ImportanceScore = 4.0m,
                    DifficultyScore = 3.5m,
                    CurrentInterval = 1,
                    EaseFactor = 2.5m,
                    ReviewCount = 0,
                    LastReviewDate = null,
                    Tags = new List<string> { "test", "concept" },
                    CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    NoteId = "note-1",
                    CurrentLevel = 1,
                    Priority = 0.8
                },
                new UnifiedAtomForReview
                {
                    AtomId = "atom-2",
                    UserId = userId,
                    Title = "Test Atom 2",
                    Content = "This is test content for atom 2",
                    Type = "concept",
                    ImportanceScore = 3.0m,
                    DifficultyScore = 4.0m,
                    CurrentInterval = 1,
                    EaseFactor = 2.5m,
                    ReviewCount = 1,
                    LastReviewDate = DateTime.UtcNow.AddDays(-2).ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    Tags = new List<string> { "test", "advanced" },
                    CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    NoteId = "note-2",
                    CurrentLevel = 2,
                    Priority = 0.6
                }
            };
        }

        // Other interface methods would be implemented here for a complete mock
        // For this test, we only need GetAtomsForUnifiedReviewAsync
        public Task<UnifiedSessionResponse> StartUnifiedSessionAsync(StartUnifiedSessionRequest request, ILambdaContext context)
        {
            throw new NotImplementedException("Not needed for this test");
        }

        public Task<UnifiedSessionResponse> GetUnifiedSessionStateAsync(string sessionId, ILambdaContext context)
        {
            throw new NotImplementedException("Not needed for this test");
        }

        public Task<UnifiedSessionResponse> SubmitUnifiedAnswerAsync(SubmitUnifiedAnswerRequest request, ILambdaContext context)
        {
            throw new NotImplementedException("Not needed for this test");
        }
    }
}
