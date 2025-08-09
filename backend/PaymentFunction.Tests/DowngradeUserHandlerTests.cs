using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using PaymentFunction.Handlers;
using PaymentFunction.Services;
using Common.Models;
using Moq;
using System;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;
using Xunit;
using System.Text.Json;

namespace PaymentFunction.Tests.Handlers
{
    public class DowngradeUserHandlerTests
    {
        private readonly Mock<IUserService> _mockUserService;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly DowngradeUserHandler _handler;

        public DowngradeUserHandlerTests()
        {
            _mockUserService = new Mock<IUserService>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new DowngradeUserHandler(_mockUserService.Object);
        }

        [Fact]
        public async Task DowngradeUserAsync_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var userId = "user-123";
            var expectedUser = new User
            {
                UserId = userId,
                Role = UserRoles.Basic,
                SubscriptionTier = SubscriptionTiers.Free,
                Email = "test@example.com",
                FirstName = "Test",
                LastName = "User",
                CreatedAt = DateTime.UtcNow.AddDays(-30),
                LastLogin = DateTime.UtcNow.AddHours(-1),
                SubscriptionExpiry = DateTime.UtcNow.AddYears(100),
                IsVerified = true
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                }
            };

            _mockUserService
                .Setup(x => x.DowngradeUserToBasicAsync(userId))
                .ReturnsAsync(expectedUser);

            // Act
            var response = await _handler.DowngradeUserAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal(userId, root.GetProperty("userId").GetString());
            Assert.Equal(UserRoles.Basic, root.GetProperty("newRole").GetString());
            Assert.Equal(SubscriptionTiers.Free, root.GetProperty("newSubscriptionTier").GetString());
            Assert.Equal("User successfully downgraded to basic", root.GetProperty("message").GetString());
            Assert.True(root.TryGetProperty("updatedAt", out _));

            // Verify service was called with correct parameters
            _mockUserService.Verify(x => x.DowngradeUserToBasicAsync(userId), Times.Once);

            // Verify logging
            _mockLogger.Verify(
                x => x.LogInformation($"Downgrading user to basic: {userId}"),
                Times.Once);
        }

        [Fact]
        public async Task DowngradeUserAsync_MissingUserId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.DowngradeUserAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal("User ID is required", root.GetProperty("error").GetString());

            // Verify service was never called
            _mockUserService.Verify(x => x.DowngradeUserToBasicAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task DowngradeUserAsync_ServiceThrowsException_ReturnsInternalServerErrorResponse()
        {
            // Arrange
            var userId = "user-123";
            var expectedErrorMessage = "User not found: user-123";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                }
            };

            _mockUserService
                .Setup(x => x.DowngradeUserToBasicAsync(userId))
                .ThrowsAsync(new InvalidOperationException(expectedErrorMessage));

            // Act
            var response = await _handler.DowngradeUserAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal(expectedErrorMessage, root.GetProperty("error").GetString());

            // Verify service was called
            _mockUserService.Verify(x => x.DowngradeUserToBasicAsync(userId), Times.Once);

            // Verify error logging
            _mockLogger.Verify(
                x => x.LogError($"Error downgrading user: {expectedErrorMessage}"),
                Times.Once);
        }
    }
}