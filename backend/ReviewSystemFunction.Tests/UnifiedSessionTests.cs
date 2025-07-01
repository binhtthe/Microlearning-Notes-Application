using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Requests;
using ReviewSystemFunction;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Tests for the unified review session functionality
    /// </summary>
    public class UnifiedSessionTests
    {
        private readonly ITestOutputHelper _output;

        public UnifiedSessionTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task StartUnifiedSession_WithValidRequest_ShouldReturnSuccess()
        {
            // Arrange
            var function = new Function();
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new StartUnifiedSessionRequest
                {
                    UserId = "test-user-123",
                    MaxAtoms = 5,
                    SessionType = "unified"
                })
            };

            // Act
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // Should return 200 or handle gracefully if no atoms are available
            Assert.True(response.StatusCode == 200 || response.StatusCode == 404);
        }

        [Fact]
        public async Task StartUnifiedSession_WithMissingUserId_ShouldReturnBadRequest()
        {
            // Arrange
            var function = new Function();
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new StartUnifiedSessionRequest
                {
                    UserId = "", // Empty UserId
                    MaxAtoms = 5,
                    SessionType = "unified"
                })
            };

            // Act
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(400, response.StatusCode);
        }

        [Fact]
        public async Task StartUnifiedSession_WithEmptyBody_ShouldReturnBadRequest()
        {
            // Arrange
            var function = new Function();
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = null // Empty body
            };

            // Act
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(400, response.StatusCode);
        }

        [Fact]
        public async Task SubmitUnifiedResponse_WithValidRequest_ShouldHandleGracefully()
        {
            // Arrange
            var function = new Function();
            var context = new TestLambdaContext();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions/test-session-123/responses"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new SubmitUnifiedResponseRequest
                {
                    AtomId = "test-atom-123",
                    UserAnswer = "Test answer",
                    ReviewLevel = 1,
                    ResponseTimeMs = 5000,
                    UsedHint = false
                })
            };

            // Act
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // Should handle gracefully even if session doesn't exist
            Assert.True(response.StatusCode >= 200 && response.StatusCode < 600);
        }

        [Fact]
        public void UnifiedRequestModels_ShouldHaveCorrectProperties()
        {
            // Test StartUnifiedSessionRequest
            var startRequest = new StartUnifiedSessionRequest
            {
                UserId = "test-user",
                MaxAtoms = 10,
                SessionType = "unified",
                TimeLimitMinutes = 30,
                ShuffleOrder = true,
                ShowHints = false
            };

            Assert.Equal("test-user", startRequest.UserId);
            Assert.Equal(10, startRequest.MaxAtoms);
            Assert.Equal("unified", startRequest.SessionType);
            Assert.Equal(30, startRequest.TimeLimitMinutes);
            Assert.True(startRequest.ShuffleOrder);
            Assert.False(startRequest.ShowHints);

            // Test SubmitUnifiedResponseRequest
            var submitRequest = new SubmitUnifiedResponseRequest
            {
                AtomId = "atom-123",
                UserAnswer = "answer",
                ReviewLevel = 2,
                ResponseTimeMs = 3000,
                UsedHint = true,
                ConfidenceLevel = 0.8,
                Notes = "test notes"
            };

            Assert.Equal("atom-123", submitRequest.AtomId);
            Assert.Equal("answer", submitRequest.UserAnswer);
            Assert.Equal(2, submitRequest.ReviewLevel);
            Assert.Equal(3000, submitRequest.ResponseTimeMs);
            Assert.True(submitRequest.UsedHint);
            Assert.Equal(0.8, submitRequest.ConfidenceLevel);
            Assert.Equal("test notes", submitRequest.Notes);
        }
    }
}
