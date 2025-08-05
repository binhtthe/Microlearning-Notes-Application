using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using PaymentFunction.Handlers;
using Common.Repositories;
using Common.Models;
using Common.Responses;
using Moq;
using System;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;
using Xunit;
using System.Text.Json;

namespace PaymentFunction.Tests.Handlers
{
    public class GetUserSubscriptionsHandlerTests
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetUserSubscriptionsHandler _handler;

        public GetUserSubscriptionsHandlerTests()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new GetUserSubscriptionsHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task GetUserSubscriptionsAsync_ValidUserWithSubscriptions_ReturnsSuccessResponse()
        {
            // Arrange
            var userId = "user-123";
            var now = DateTime.UtcNow;
            var mockActiveSubscriptions = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-001",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    Amount = 99.99m,
                    CompletedAt = now.AddDays(-15)
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-002",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "basic",
                    BillingCycle = 12,
                    Amount = 999.99m,
                    CompletedAt = now.AddDays(-30)
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                }
            };

            _mockPaymentRepository
                .Setup(x => x.GetActiveSubscriptionsAsync(userId))
                .ReturnsAsync(mockActiveSubscriptions);

            // Act
            var response = await _handler.GetUserSubscriptionsAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;
            var subscriptions = responseData.GetProperty("subscriptions");

            Assert.Equal(2, subscriptions.GetArrayLength());

            // Verify premium subscription (1 month billing cycle)
            var premiumSubscription = subscriptions[0];
            Assert.Equal("premium", premiumSubscription.GetProperty("subscriptionType").GetString());
            Assert.Equal(1, premiumSubscription.GetProperty("billingCycle").GetInt32());
            Assert.Equal(99.99m, premiumSubscription.GetProperty("amount").GetDecimal());
            Assert.True(premiumSubscription.GetProperty("isActive").GetBoolean());
            Assert.NotNull(premiumSubscription.GetProperty("completedAt").GetString());
            Assert.NotNull(premiumSubscription.GetProperty("expiryDate").GetString());

            // Verify basic subscription (12 month billing cycle)
            var basicSubscription = subscriptions[1];
            Assert.Equal("basic", basicSubscription.GetProperty("subscriptionType").GetString());
            Assert.Equal(12, basicSubscription.GetProperty("billingCycle").GetInt32());
            Assert.Equal(999.99m, basicSubscription.GetProperty("amount").GetDecimal());
            Assert.True(basicSubscription.GetProperty("isActive").GetBoolean());
            Assert.NotNull(basicSubscription.GetProperty("completedAt").GetString());
            Assert.NotNull(basicSubscription.GetProperty("expiryDate").GetString());

            _mockPaymentRepository.Verify(x => x.GetActiveSubscriptionsAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting subscriptions for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {2} active subscriptions for user: {userId}"), Times.Once);
        }

        [Fact]
        public async Task GetUserSubscriptionsAsync_MissingUserId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.GetUserSubscriptionsAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal("User ID is required", responseData.GetProperty("error").GetString());

            _mockPaymentRepository.Verify(x => x.GetActiveSubscriptionsAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetUserSubscriptionsAsync_UserWithNoSubscriptions_ReturnsEmptySubscriptions()
        {
            // Arrange
            var userId = "user-no-subscriptions";
            var mockActiveSubscriptions = new List<PaymentTransaction>();

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                }
            };

            _mockPaymentRepository
                .Setup(x => x.GetActiveSubscriptionsAsync(userId))
                .ReturnsAsync(mockActiveSubscriptions);

            // Act
            var response = await _handler.GetUserSubscriptionsAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;
            var subscriptions = responseData.GetProperty("subscriptions");

            Assert.Equal(0, subscriptions.GetArrayLength());

            _mockPaymentRepository.Verify(x => x.GetActiveSubscriptionsAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting subscriptions for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {0} active subscriptions for user: {userId}"), Times.Once);
        }
    }
} 