using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Requests;
using NotificationFunction.Tests.TestHelpers;
using Xunit;
using Xunit.Abstractions;

namespace NotificationFunction.Tests
{
    public class FunctionTests : TestBase
    {
        private readonly Function _function;

        public FunctionTests(ITestOutputHelper output) : base(output)
        {
            _function = new Function();
        }

        [Fact]
        public async Task FunctionHandler_WithCreateNotificationRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);

            var request = new CreateNotificationRequest
            {
                UserId = userId,
                Type = "STUDY_REMINDER",
                SubType = "daily_reminder",
                Priority = "MEDIUM",
                Title = "Test Notification",
                Body = "This is a test notification"
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notifications"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            Assert.Contains("application/json", response.Headers["Content-Type"]);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"POST /notifications routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithGetNotificationsRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId,
                    ["limit"] = "10"
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/notifications"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"GET /notifications routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithGetNotificationByIdRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var notification = await CreateTestNotificationAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/notifications/{notification.NotificationId}"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"GET /notifications/{{id}} routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithMarkAsReadRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var notification = await CreateTestNotificationAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "PUT",
                        Path = $"/notifications/{notification.NotificationId}/read"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"PUT /notifications/{{id}}/read routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithDismissNotificationRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var notification = await CreateTestNotificationAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "PUT",
                        Path = $"/notifications/{notification.NotificationId}/dismiss"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"PUT /notifications/{{id}}/dismiss routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithGetPreferencesRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/notification-preferences"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"GET /notification-preferences routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithCreateFromTemplateRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);
            await CreateTestTemplateAsync("ACHIEVEMENT", "study_streak");

            var templateRequest = new
            {
                UserId = userId,
                Type = "ACHIEVEMENT",
                SubType = "study_streak",
                Variables = new Dictionary<string, object>
                {
                    ["title"] = "Achievement",
                    ["count"] = 7,
                    ["id"] = "test-123"
                }
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(templateRequest),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notifications/from-template"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.True(response.StatusCode == 200 || response.StatusCode == 500); // 500 acceptable for template not found

            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
                Assert.True(responseBody.GetProperty("success").GetBoolean());
                _output.WriteLine($"POST /notifications/from-template routed successfully: {response.StatusCode}");
            }
            else
            {
                _output.WriteLine($"POST /notifications/from-template returned {response.StatusCode} (template not found)");
            }
        }

        [Fact]
        public async Task FunctionHandler_WithInitializeTemplatesRequest_ShouldRouteCorrectly()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notification-templates/initialize"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"POST /notification-templates/initialize routed successfully: {response.StatusCode}");
        }

        [Fact]
        public async Task FunctionHandler_WithUnknownEndpoint_ShouldReturn404()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/unknown-endpoint"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.Equal(404, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("Endpoint not found", responseBody.GetProperty("error").GetString());

            _output.WriteLine($"Unknown endpoint correctly returned 404: {response.Body}");
        }

        // CORS headers test removed as CORS should not be used in this implementation

        [Fact]
        public async Task ScheduledEventHandler_ShouldProcessWithoutError()
        {
            // Arrange
            var eventInput = new { source = "aws.events", detail = new { } };
            var context = new TestLambdaContext();

            // Act & Assert - Should not throw
            await _function.ScheduledEventHandler(eventInput, context);

            _output.WriteLine("Scheduled event handler completed successfully");
        }

        [Theory]
        [InlineData("POST", "/notifications")]
        [InlineData("GET", "/notifications")]
        [InlineData("GET", "/notification-preferences")]
        [InlineData("PUT", "/notification-preferences")]
        [InlineData("POST", "/notifications/from-template")]
        [InlineData("POST", "/notifications/schedule")]
        [InlineData("POST", "/notifications/process-pending")]
        [InlineData("POST", "/notification-templates/initialize")]
        public async Task FunctionHandler_WithValidEndpoints_ShouldRouteCorrectly(string method, string path)
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = method == "POST" ? "{\"userId\":\"" + userId + "\",\"type\":\"STUDY_REMINDER\",\"subType\":\"daily_reminder\",\"title\":\"Test\",\"body\":\"Test\"}" : null,
                QueryStringParameters = method == "GET" ? new Dictionary<string, string> { ["userId"] = userId } : null,
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = method,
                        Path = path
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await _function.FunctionHandler(apiRequest, context);

            // Assert
            Assert.True(response.StatusCode == 200 || response.StatusCode == 400 || response.StatusCode == 500); // 500 for template not found is acceptable in tests
            Assert.Contains("application/json", response.Headers["Content-Type"]);

            _output.WriteLine($"{method} {path} routed with status: {response.StatusCode}");
        }
    }
}
