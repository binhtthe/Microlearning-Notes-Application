using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Requests;
using NotificationFunction.Handlers;
using NotificationFunction.Tests.TestHelpers;
using Xunit;
using Xunit.Abstractions;

namespace NotificationFunction.Tests.Handlers
{
    public class CreateNotificationHandlerTests : TestBase
    {
        private readonly CreateNotificationHandler _handler;

        public CreateNotificationHandlerTests(ITestOutputHelper output) : base(output)
        {
            _handler = new CreateNotificationHandler(_notificationService);
        }

        [Fact]
        public async Task HandleAsync_WithValidRequest_ShouldReturnSuccessResponse()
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            Assert.Contains("application/json", response.Headers["Content-Type"]);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"Response: {response.Body}");
        }

        [Fact]
        public async Task HandleAsync_WithEmptyBody_ShouldReturnBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null,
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("Request body is required", responseBody.GetProperty("message").GetString());

            _output.WriteLine($"Bad request response: {response.Body}");
        }

        [Fact]
        public async Task HandleAsync_WithMissingUserId_ShouldReturnBadRequest()
        {
            // Arrange
            var request = new CreateNotificationRequest
            {
                // UserId is missing
                Type = "STUDY_REMINDER",
                SubType = "daily_reminder",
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("UserId is required", responseBody.GetProperty("message").GetString());

            _output.WriteLine($"Missing UserId response: {response.Body}");
        }

        [Theory]
        [InlineData(null, "Type is required")]
        [InlineData("", "Type is required")]
        public async Task HandleAsync_WithInvalidType_ShouldReturnBadRequest(string type, string expectedMessage)
        {
            // Arrange
            var userId = GenerateTestUserId();
            var request = new CreateNotificationRequest
            {
                UserId = userId,
                Type = type,
                SubType = "daily_reminder",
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal(expectedMessage, responseBody.GetProperty("message").GetString());

            _output.WriteLine($"Invalid type response: {response.Body}");
        }

        [Fact]
        public async Task HandleAsync_WithDisabledNotifications_ShouldReturnSuccessWithNullData()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var preferences = await CreateTestPreferenceAsync(userId);
            
            // Disable all notifications
            preferences.GlobalSettings.Enabled = false;
            await _preferenceRepository.UpdateAsync(preferences);

            var request = new CreateNotificationRequest
            {
                UserId = userId,
                Type = "STUDY_REMINDER",
                SubType = "daily_reminder",
                Priority = "MEDIUM",
                Title = "Test Notification",
                Body = "This should not be created"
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);

            _output.WriteLine($"Disabled notifications response: {response.Body}");

            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("Notification not created due to user preferences", responseBody.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_WithInvalidJson_ShouldReturnBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json }",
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("Invalid request format", responseBody.GetProperty("message").GetString());

            _output.WriteLine($"Invalid JSON response: {response.Body}");
        }

        [Fact]
        public async Task HandleAsync_WithCompleteValidRequest_ShouldCreateNotificationWithAllFields()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);

            var request = new CreateNotificationRequest
            {
                UserId = userId,
                Type = "ACHIEVEMENT",
                SubType = "study_streak",
                Priority = "HIGH",
                Title = "Achievement Unlocked!",
                Body = "You've maintained a 7-day study streak!",
                ActionText = "View Achievement",
                ActionUrl = "/achievements/streak-7",
                Data = new Dictionary<string, object>
                {
                    ["streakDays"] = 7,
                    ["category"] = "study_streak"
                },
                ScheduledFor = DateTime.UtcNow.AddMinutes(5),
                ExpiresAt = DateTime.UtcNow.AddDays(7)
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            var data = responseBody.GetProperty("data");
            Assert.Equal("ACHIEVEMENT", data.GetProperty("type").GetString());
            Assert.Equal("study_streak", data.GetProperty("subType").GetString());
            Assert.Equal("HIGH", data.GetProperty("priority").GetString());
            Assert.Equal("Achievement Unlocked!", data.GetProperty("title").GetString());

            _output.WriteLine($"Complete request response: {response.Body}");
        }
    }
}
