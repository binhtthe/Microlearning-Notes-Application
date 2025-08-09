using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using PaymentFunction.Handlers;
using Common.Repositories;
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
    public class GetUserActivePlansHandlerTests
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetUserActivePlansHandler _handler;

        public GetUserActivePlansHandlerTests()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new GetUserActivePlansHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task GetUserActivePlansAsync_ValidUserWithActivePlans_ReturnsSuccessResponse()
        {
            // Arrange
            var userId = "user-123";
            var now = DateTime.UtcNow;
            var mockPaymentHistory = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-001",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    CompletedAt = now.AddDays(-15), // Completed 15 days ago
                    PaymentStatus = PaymentStatus.Completed
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-002",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "basic",
                    BillingCycle = 12,
                    CompletedAt = now.AddDays(-30), // Completed 30 days ago
                    PaymentStatus = PaymentStatus.Completed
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
                .Setup(x => x.GetUserPaymentHistoryAsync(userId))
                .ReturnsAsync(mockPaymentHistory);

            // Act
            var response = await _handler.GetUserActivePlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;
            var activePlans = responseData.GetProperty("activePlans");

            Assert.Equal(2, activePlans.GetArrayLength());

            // Verify premium plan (1 month billing cycle)
            var premiumPlan = activePlans[0];
            Assert.Equal("premium", premiumPlan.GetProperty("subscriptionType").GetString());
            Assert.True(premiumPlan.GetProperty("isActive").GetBoolean());
            Assert.Equal("txn-001", premiumPlan.GetProperty("transactionId").GetString());

            // Verify basic plan (12 month billing cycle)
            var basicPlan = activePlans[1];
            Assert.Equal("basic", basicPlan.GetProperty("subscriptionType").GetString());
            Assert.True(basicPlan.GetProperty("isActive").GetBoolean());
            Assert.Equal("txn-002", basicPlan.GetProperty("transactionId").GetString());

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting active plans for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {2} active plans for user: {userId}"), Times.Once);
        }

        [Fact]
        public async Task GetUserActivePlansAsync_InvalidOrMissingUserId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.GetUserActivePlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal("User ID is required", responseData.GetProperty("error").GetString());

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetUserActivePlansAsync_UserWithExpiredPlans_ReturnsEmptyActivePlans()
        {
            // Arrange
            var userId = "user-expired";
            var now = DateTime.UtcNow;
            var mockPaymentHistory = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-expired-001",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    CompletedAt = now.AddDays(-40), // Completed 40 days ago (expired for 1-month plan)
                    PaymentStatus = PaymentStatus.Completed
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-expired-002",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "basic",
                    BillingCycle = 12,
                    CompletedAt = now.AddDays(-400), // Completed 400 days ago (expired for 12-month plan)
                    PaymentStatus = PaymentStatus.Completed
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
                .Setup(x => x.GetUserPaymentHistoryAsync(userId))
                .ReturnsAsync(mockPaymentHistory);

            // Act
            var response = await _handler.GetUserActivePlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;
            var activePlans = responseData.GetProperty("activePlans");

            Assert.Equal(0, activePlans.GetArrayLength());

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting active plans for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {0} active plans for user: {userId}"), Times.Once);
        }
    }
} 