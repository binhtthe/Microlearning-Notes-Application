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
using System.Linq;

namespace PaymentFunction.Tests.Handlers
{
    public class GetActiveSubscriptionsHandlerTests
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetActiveSubscriptionsHandler _handler;

        public GetActiveSubscriptionsHandlerTests()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new GetActiveSubscriptionsHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task GetActiveSubscriptionsWithDetailsAsync_ValidRequest_ReturnsSuccessResponseWithComplexBusinessLogic()
        {
            // Arrange
            var userId = "user-123";
            var baseDate = DateTime.UtcNow;

            var mockActiveSubscriptions = new List<PaymentTransaction>
            {
                // Monthly subscription - Active (completed 10 days ago, expires in 20 days)
                new PaymentTransaction
                {
                    TransactionId = "txn-monthly-active",
                    SubscriptionType = "premium",
                    BillingCycle = 1, // Monthly
                    Amount = 99.99m,
                    CompletedAt = baseDate.AddDays(-10)
                },
                // Yearly subscription - Expiring Soon (completed 11 months ago, expires in 5 days)
                new PaymentTransaction
                {
                    TransactionId = "txn-yearly-expiring",
                    SubscriptionType = "premium",
                    BillingCycle = 12, // Yearly
                    Amount = 999.99m,
                    CompletedAt = baseDate.AddDays(-360) // 11 months + 25 days ago
                },
                // Monthly subscription - Expired (completed 2 months ago, expired 1 month ago)
                new PaymentTransaction
                {
                    TransactionId = "txn-monthly-expired",
                    SubscriptionType = "premium",
                    BillingCycle = 1, // Monthly
                    Amount = 99.99m,
                    CompletedAt = baseDate.AddDays(-60) // 2 months ago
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
            var response = await _handler.GetActiveSubscriptionsWithDetailsAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            // Verify main response structure
            Assert.Equal(userId, root.GetProperty("userId").GetString());
            Assert.Equal(2, root.GetProperty("totalActiveSubscriptions").GetInt32()); // Only 1 active (daysUntilExpiry > 0)

            var subscriptions = root.GetProperty("subscriptions").EnumerateArray().ToArray();
            Assert.Equal(3, subscriptions.Length);

            // Test Monthly Active Subscription
            var monthlyActive = subscriptions.FirstOrDefault(s =>
                s.GetProperty("transactionId").GetString() == "txn-monthly-active");
            Assert.NotNull(monthlyActive);
            Assert.Equal("premium", monthlyActive.GetProperty("subscriptionType").GetString());
            Assert.Equal(1, monthlyActive.GetProperty("billingCycle").GetInt32());
            Assert.Equal(99.99m, monthlyActive.GetProperty("amount").GetDecimal());
            Assert.True(monthlyActive.TryGetProperty("completedAt", out _));
            Assert.True(monthlyActive.TryGetProperty("expiryDate", out _));

            var monthlyActiveDays = monthlyActive.GetProperty("daysUntilExpiry").GetInt32();
            Assert.True(monthlyActiveDays > 15 && monthlyActiveDays < 25); // Should be around 20 days
            Assert.True(monthlyActive.GetProperty("isActive").GetBoolean());
            Assert.Equal("Active", monthlyActive.GetProperty("status").GetString());

            // Test Yearly Expiring Soon Subscription
            var yearlyExpiring = subscriptions.FirstOrDefault(s =>
                s.GetProperty("transactionId").GetString() == "txn-yearly-expiring");
            Assert.NotNull(yearlyExpiring);
            Assert.Equal(12, yearlyExpiring.GetProperty("billingCycle").GetInt32());
            Assert.Equal(999.99m, yearlyExpiring.GetProperty("amount").GetDecimal());

            var yearlyExpiringDays = yearlyExpiring.GetProperty("daysUntilExpiry").GetInt32();
            Assert.True(yearlyExpiringDays > 0 && yearlyExpiringDays <= 7); // Should be around 5 days
            Assert.True(yearlyExpiring.GetProperty("isActive").GetBoolean());
            Assert.Equal("Expiring Soon", yearlyExpiring.GetProperty("status").GetString());

            // Test Monthly Expired Subscription
            var monthlyExpired = subscriptions.FirstOrDefault(s =>
                s.GetProperty("transactionId").GetString() == "txn-monthly-expired");
            Assert.NotNull(monthlyExpired);
            Assert.Equal(1, monthlyExpired.GetProperty("billingCycle").GetInt32());

            var monthlyExpiredDays = monthlyExpired.GetProperty("daysUntilExpiry").GetInt32();
            Assert.True(monthlyExpiredDays <= 0); // Should be negative (expired)
            Assert.False(monthlyExpired.GetProperty("isActive").GetBoolean());
            Assert.Equal("Expired", monthlyExpired.GetProperty("status").GetString());

            // Verify repository was called with correct parameters
            _mockPaymentRepository.Verify(x => x.GetActiveSubscriptionsAsync(userId), Times.Once);

            // Verify logging
            _mockLogger.Verify(
                x => x.LogInformation($"Getting active subscriptions with details for user: {userId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation($"Found 3 subscriptions for user: {userId}"),
                Times.Once);
        }

        [Fact]
        public async Task GetActiveSubscriptionsWithDetailsAsync_MissingUserId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.GetActiveSubscriptionsWithDetailsAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal("User ID is required", root.GetProperty("error").GetString());

            // Verify repository was never called
            _mockPaymentRepository.Verify(x => x.GetActiveSubscriptionsAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetActiveSubscriptionsWithDetailsAsync_RepositoryThrowsException_ReturnsInternalServerErrorResponse()
        {
            // Arrange
            var userId = "user-123";
            var expectedErrorMessage = "Database connection timeout";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                }
            };

            _mockPaymentRepository
                .Setup(x => x.GetActiveSubscriptionsAsync(userId))
                .ThrowsAsync(new Exception(expectedErrorMessage));

            // Act
            var response = await _handler.GetActiveSubscriptionsWithDetailsAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal("Internal server error", root.GetProperty("error").GetString());

            // Verify repository was called
            _mockPaymentRepository.Verify(x => x.GetActiveSubscriptionsAsync(userId), Times.Once);

            // Verify error logging
            _mockLogger.Verify(
                x => x.LogError($"Error getting active subscriptions: {expectedErrorMessage}"),
                Times.Once);
        }
    }
}