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
    public class GetUserExpiredPlansHandlerTests
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetUserExpiredPlansHandler _handler;

        public GetUserExpiredPlansHandlerTests()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new GetUserExpiredPlansHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task GetUserExpiredPlansAsync_ValidUserWithExpiredPlans_ReturnsSuccessResponse()
        {
            // Arrange
            var userId = "user-123";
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
                    Amount = 99.99m,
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
                    Amount = 999.99m,
                    CompletedAt = now.AddDays(-400), // Completed 400 days ago (expired for 12-month plan)
                    PaymentStatus = PaymentStatus.Completed
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-expired-003",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    Amount = 149.99m,
                    CompletedAt = now.AddDays(-50), // Another expired premium plan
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
            var response = await _handler.GetUserExpiredPlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal(userId, responseData.GetProperty("userId").GetString());
            Assert.Equal(3, responseData.GetProperty("totalExpiredPlans").GetInt32());

            var expiredPlans = responseData.GetProperty("expiredPlans");
            Assert.Equal(3, expiredPlans.GetArrayLength());

            // Verify all expired plans have correct structure
            for (int i = 0; i < 3; i++)
            {
                var plan = expiredPlans[i];
                Assert.True(plan.GetProperty("isExpired").GetBoolean());
                Assert.True(plan.GetProperty("canRenew").GetBoolean());
                Assert.True(plan.GetProperty("daysExpired").GetInt32() > 0);
                Assert.NotNull(plan.GetProperty("transactionId").GetString());
                Assert.NotNull(plan.GetProperty("subscriptionType").GetString());
                Assert.True(plan.GetProperty("billingCycle").GetInt32() > 0);
                Assert.True(plan.GetProperty("amount").GetDecimal() > 0);
            }

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting expired plans for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {3} expired plans for user: {userId}"), Times.Once);
        }

        [Fact]
        public async Task GetUserExpiredPlansAsync_InvalidOrMissingUserId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.GetUserExpiredPlansAsync(request, _mockContext.Object);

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
        public async Task GetUserExpiredPlansAsync_UserWithNoExpiredPlans_ReturnsEmptyExpiredPlans()
        {
            // Arrange
            var userId = "user-no-expired";
            var now = DateTime.UtcNow;
            var mockPaymentHistory = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-active-001",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    Amount = 99.99m,
                    CompletedAt = now.AddDays(-15), // Completed 15 days ago (still active)
                    PaymentStatus = PaymentStatus.Completed
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-active-002",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "basic",
                    BillingCycle = 12,
                    Amount = 999.99m,
                    CompletedAt = now.AddDays(-30), // Completed 30 days ago (still active)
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
            var response = await _handler.GetUserExpiredPlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal(userId, responseData.GetProperty("userId").GetString());
            Assert.Equal(0, responseData.GetProperty("totalExpiredPlans").GetInt32());

            var expiredPlans = responseData.GetProperty("expiredPlans");
            Assert.Equal(0, expiredPlans.GetArrayLength());

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting expired plans for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {0} expired plans for user: {userId}"), Times.Once);
        }

        [Fact]
        public async Task GetUserExpiredPlansAsync_UserWithMixedPlans_ReturnsOnlyExpiredPlans()
        {
            // Arrange
            var userId = "user-mixed";
            var now = DateTime.UtcNow;
            var mockPaymentHistory = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-active-001",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    Amount = 99.99m,
                    CompletedAt = now.AddDays(-15), // Still active
                    PaymentStatus = PaymentStatus.Completed
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-expired-001",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    Amount = 149.99m,
                    CompletedAt = now.AddDays(-40), // Expired
                    PaymentStatus = PaymentStatus.Completed
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-active-002",
                    UserId = userId,
                    Status = "Completed",
                    SubscriptionType = "basic",
                    BillingCycle = 12,
                    Amount = 999.99m,
                    CompletedAt = now.AddDays(-30), // Still active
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
            var response = await _handler.GetUserExpiredPlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal(userId, responseData.GetProperty("userId").GetString());
            Assert.Equal(1, responseData.GetProperty("totalExpiredPlans").GetInt32());

            var expiredPlans = responseData.GetProperty("expiredPlans");
            Assert.Equal(1, expiredPlans.GetArrayLength());

            // Verify the only expired plan
            var expiredPlan = expiredPlans[0];
            Assert.Equal("txn-expired-001", expiredPlan.GetProperty("transactionId").GetString());
            Assert.Equal("premium", expiredPlan.GetProperty("subscriptionType").GetString());
            Assert.Equal(1, expiredPlan.GetProperty("billingCycle").GetInt32());
            Assert.Equal(149.99m, expiredPlan.GetProperty("amount").GetDecimal());
            Assert.True(expiredPlan.GetProperty("isExpired").GetBoolean());
            Assert.True(expiredPlan.GetProperty("canRenew").GetBoolean());
            Assert.True(expiredPlan.GetProperty("daysExpired").GetInt32() > 0);

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting expired plans for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {1} expired plans for user: {userId}"), Times.Once);
        }

        [Fact]
        public async Task GetUserExpiredPlansAsync_UserWithNoCompletedSubscriptions_ReturnsEmptyExpiredPlans()
        {
            // Arrange
            var userId = "user-no-completed";
            var mockPaymentHistory = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-pending-001",
                    UserId = userId,
                    Status = "Pending",
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    Amount = 99.99m,
                    CompletedAt = null, // Not completed
                    PaymentStatus = PaymentStatus.Pending
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-failed-001",
                    UserId = userId,
                    Status = "Failed",
                    SubscriptionType = "basic",
                    BillingCycle = 12,
                    Amount = 999.99m,
                    CompletedAt = null, // Not completed
                    PaymentStatus = PaymentStatus.Failed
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
            var response = await _handler.GetUserExpiredPlansAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal(userId, responseData.GetProperty("userId").GetString());
            Assert.Equal(0, responseData.GetProperty("totalExpiredPlans").GetInt32());

            var expiredPlans = responseData.GetProperty("expiredPlans");
            Assert.Equal(0, expiredPlans.GetArrayLength());

            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting expired plans for user: {userId}"), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Found {0} expired plans for user: {userId}"), Times.Once);
        }
    }
} 