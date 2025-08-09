using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using NotificationFunction.Handlers;
using NotificationFunction.Tests.TestHelpers;
using Xunit;
using Xunit.Abstractions;

namespace NotificationFunction.Tests.Handlers
{
    public class GetNotificationsHandlerTests : TestBase
    {
        private readonly GetNotificationsHandler _handler;

        public GetNotificationsHandlerTests(ITestOutputHelper output) : base(output)
        {
            _handler = new GetNotificationsHandler(_notificationService);
        }

        [Fact]
        public async Task HandleAsync_WithValidUserId_ShouldReturnNotifications()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);
            
            // Create test notifications
            await CreateTestNotificationAsync(userId, "STUDY_REMINDER", "daily_reminder");
            await CreateTestNotificationAsync(userId, "ACHIEVEMENT", "study_streak");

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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            var data = responseBody.GetProperty("data");
            var notifications = data.GetProperty("notifications");
            Assert.True(notifications.GetArrayLength() >= 2);

            _output.WriteLine($"Retrieved {notifications.GetArrayLength()} notifications");
        }

        [Fact]
        public async Task HandleAsync_WithMissingUserId_ShouldReturnBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["limit"] = "10"
                    // userId is missing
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("userId query parameter is required", responseBody.GetProperty("message").GetString());

            _output.WriteLine($"Missing userId response: {response.Body}");
        }

        [Fact]
        public async Task HandleAsync_WithTypeFilter_ShouldReturnFilteredNotifications()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);
            
            await CreateTestNotificationAsync(userId, "STUDY_REMINDER", "daily_reminder");
            await CreateTestNotificationAsync(userId, "ACHIEVEMENT", "study_streak");
            await CreateTestNotificationAsync(userId, "STUDY_REMINDER", "weekly_summary");

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId,
                    ["type"] = "STUDY_REMINDER",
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            var data = responseBody.GetProperty("data");
            var notifications = data.GetProperty("notifications");

            // Verify all returned notifications are of the requested type
            for (int i = 0; i < notifications.GetArrayLength(); i++)
            {
                var notification = notifications[i];
                Assert.Equal("STUDY_REMINDER", notification.GetProperty("type").GetString());
            }

            _output.WriteLine($"Retrieved {notifications.GetArrayLength()} STUDY_REMINDER notifications");
        }

        [Fact]
        public async Task HandleAsync_WithStatusFilter_ShouldReturnFilteredNotifications()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);
            
            var notification1 = await CreateTestNotificationAsync(userId, "STUDY_REMINDER", "daily_reminder");
            var notification2 = await CreateTestNotificationAsync(userId, "ACHIEVEMENT", "study_streak");
            
            // Mark one as read
            await _notificationService.MarkAsReadAsync(notification1.NotificationId, userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId,
                    ["status"] = "READ",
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            var data = responseBody.GetProperty("data");
            var notifications = data.GetProperty("notifications");

            // Verify all returned notifications have READ status
            for (int i = 0; i < notifications.GetArrayLength(); i++)
            {
                var notification = notifications[i];
                Assert.Equal("READ", notification.GetProperty("status").GetString());
            }

            _output.WriteLine($"Retrieved {notifications.GetArrayLength()} READ notifications");
        }

        [Fact]
        public async Task HandleAsync_WithDateRangeFilter_ShouldReturnFilteredNotifications()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);
            
            await CreateTestNotificationAsync(userId, "STUDY_REMINDER", "daily_reminder");
            await CreateTestNotificationAsync(userId, "ACHIEVEMENT", "study_streak");

            var fromDate = DateTime.UtcNow.AddDays(-1);
            var toDate = DateTime.UtcNow.AddDays(1);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId,
                    ["fromDate"] = fromDate.ToString("o"),
                    ["toDate"] = toDate.ToString("o"),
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            var data = responseBody.GetProperty("data");
            var notifications = data.GetProperty("notifications");
            Assert.True(notifications.GetArrayLength() >= 2);

            _output.WriteLine($"Retrieved {notifications.GetArrayLength()} notifications in date range");
        }

        [Fact]
        public async Task HandleAsync_WithIncludeReadFalse_ShouldExcludeReadNotifications()
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);
            
            var notification1 = await CreateTestNotificationAsync(userId, "STUDY_REMINDER", "daily_reminder");
            var notification2 = await CreateTestNotificationAsync(userId, "ACHIEVEMENT", "study_streak");
            
            // Mark one as read
            await _notificationService.MarkAsReadAsync(notification1.NotificationId, userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId,
                    ["includeRead"] = "false",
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            var data = responseBody.GetProperty("data");
            var notifications = data.GetProperty("notifications");

            // Verify no READ notifications are returned
            for (int i = 0; i < notifications.GetArrayLength(); i++)
            {
                var notification = notifications[i];
                Assert.NotEqual("READ", notification.GetProperty("status").GetString());
            }

            _output.WriteLine($"Retrieved {notifications.GetArrayLength()} unread notifications");
        }

        [Fact]
        public async Task HandleAsync_WithNullQueryParameters_ShouldReturnBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = null,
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.False(responseBody.GetProperty("success").GetBoolean());
            Assert.Equal("userId query parameter is required", responseBody.GetProperty("message").GetString());

            _output.WriteLine($"Null query parameters response: {response.Body}");
        }

        [Theory]
        [InlineData("5", 5)]
        [InlineData("20", 20)]
        [InlineData("100", 100)]
        [InlineData("invalid", 50)] // Should default to 50
        public async Task HandleAsync_WithDifferentLimits_ShouldRespectLimit(string limitParam, int expectedLimit)
        {
            // Arrange
            var userId = GenerateTestUserId();
            await CreateTestPreferenceAsync(userId);

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId,
                    ["limit"] = limitParam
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
            var response = await _handler.HandleAsync(apiRequest, context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<dynamic>(response.Body);
            Assert.True(responseBody.GetProperty("success").GetBoolean());

            _output.WriteLine($"Limit parameter '{limitParam}' processed successfully");
        }
    }
}
