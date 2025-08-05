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
    public class GetPaymentHistoryHandlerTests
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetPaymentHistoryHandler _handler;

        public GetPaymentHistoryHandlerTests()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new GetPaymentHistoryHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task GetPaymentHistoryAsync_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var userId = "user-123";
            var mockPaymentHistory = new List<PaymentTransaction>
            {
                new PaymentTransaction
                {
                    TransactionId = "txn-001",
                    Status = "Completed",
                    Amount = 99.99m,
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    CreatedAt = DateTime.UtcNow.AddDays(-2),
                    CompletedAt = DateTime.UtcNow.AddDays(-2).AddMinutes(5),
                    FailureReason = null
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-002",
                    Status = "Failed",
                    Amount = 199.99m,
                    SubscriptionType = "premium",
                    BillingCycle = 12,
                    CreatedAt = DateTime.UtcNow.AddDays(-1),
                    CompletedAt = null,
                    FailureReason = "Insufficient funds"
                },
                new PaymentTransaction
                {
                    TransactionId = "txn-003",
                    Status = "Pending",
                    Amount = 99.99m,
                    SubscriptionType = "premium",
                    BillingCycle = 1,
                    CreatedAt = DateTime.UtcNow,
                    CompletedAt = null,
                    FailureReason = null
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
            var response = await _handler.GetPaymentHistoryAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var jsonArray = jsonDoc.RootElement;

            Assert.True(jsonArray.ValueKind == JsonValueKind.Array);
            Assert.Equal(3, jsonArray.GetArrayLength());

            // Verify data is sorted by CreatedAt descending (newest first)
            var items = jsonArray.EnumerateArray().ToArray();

            // First item should be txn-003 (newest)
            Assert.Equal("txn-003", items[0].GetProperty("transactionId").GetString());
            Assert.Equal("Pending", items[0].GetProperty("status").GetString());
            Assert.Equal(99.99m, items[0].GetProperty("amount").GetDecimal());
            Assert.Equal("premium", items[0].GetProperty("subscriptionType").GetString());
            Assert.Equal(1, items[0].GetProperty("billingCycle").GetInt32());
            Assert.True(items[0].TryGetProperty("createdAt", out _));
            Assert.True(items[0].GetProperty("completedAt").ValueKind == JsonValueKind.Null);
            Assert.True(items[0].GetProperty("failureReason").ValueKind == JsonValueKind.Null);

            // Second item should be txn-002
            Assert.Equal("txn-002", items[1].GetProperty("transactionId").GetString());
            Assert.Equal("Failed", items[1].GetProperty("status").GetString());
            Assert.Equal("Insufficient funds", items[1].GetProperty("failureReason").GetString());

            // Third item should be txn-001 (oldest)
            Assert.Equal("txn-001", items[2].GetProperty("transactionId").GetString());
            Assert.Equal("Completed", items[2].GetProperty("status").GetString());
            Assert.True(items[2].TryGetProperty("completedAt", out _));

            // Verify repository was called with correct parameters
            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);

            // Verify logging
            _mockLogger.Verify(
                x => x.LogInformation($"Getting payment history for user: {userId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation($"Found 3 payment records for user: {userId}"),
                Times.Once);
        }

        [Fact]
        public async Task GetPaymentHistoryAsync_MissingUserId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.GetPaymentHistoryAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal("User ID is required", root.GetProperty("error").GetString());

            // Verify repository was never called
            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetPaymentHistoryAsync_RepositoryThrowsException_ReturnsInternalServerErrorResponse()
        {
            // Arrange
            var userId = "user-123";
            var expectedErrorMessage = "Database connection failed";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["userId"] = userId
                }
            };

            _mockPaymentRepository
                .Setup(x => x.GetUserPaymentHistoryAsync(userId))
                .ThrowsAsync(new Exception(expectedErrorMessage));

            // Act
            var response = await _handler.GetPaymentHistoryAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            using var jsonDoc = JsonDocument.Parse(response.Body);
            var root = jsonDoc.RootElement;

            Assert.Equal("Internal server error", root.GetProperty("error").GetString());

            // Verify repository was called
            _mockPaymentRepository.Verify(x => x.GetUserPaymentHistoryAsync(userId), Times.Once);

            // Verify error logging
            _mockLogger.Verify(
                x => x.LogError($"Error getting payment history: {expectedErrorMessage}"),
                Times.Once);
        }
    }
}