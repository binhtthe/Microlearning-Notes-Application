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
    public class GetPaymentStatusHandlerTests
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetPaymentStatusHandler _handler;

        public GetPaymentStatusHandlerTests()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new GetPaymentStatusHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task GetPaymentStatusAsync_ValidTransactionIdExists_ReturnsSuccessResponse()
        {
            // Arrange
            var transactionId = "txn-123";
            var mockTransaction = new PaymentTransaction
            {
                TransactionId = transactionId,
                Status = "Completed",
                Amount = 99.99m,
                SubscriptionType = "premium",
                BillingCycle = 1,
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                CompletedAt = DateTime.UtcNow.AddDays(-1).AddMinutes(5),
                FailureReason = null
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["transactionId"] = transactionId
                }
            };

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(mockTransaction);

            // Act
            var response = await _handler.GetPaymentStatusAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal(transactionId, responseData.GetProperty("transactionId").GetString());
            Assert.Equal("Completed", responseData.GetProperty("status").GetString());
            Assert.Equal(99.99m, responseData.GetProperty("amount").GetDecimal());
            Assert.Equal("premium", responseData.GetProperty("subscriptionType").GetString());
            Assert.Equal(1, responseData.GetProperty("billingCycle").GetInt32());

            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting payment status for: {transactionId}"), Times.Once);
        }

        [Fact]
        public async Task GetPaymentStatusAsync_TransactionIdNotFound_ReturnsNotFoundResponse()
        {
            // Arrange
            var transactionId = "txn-nonexistent";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["transactionId"] = transactionId
                }
            };

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync((PaymentTransaction)null);

            // Act
            var response = await _handler.GetPaymentStatusAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.NotFound, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal("Transaction not found", responseData.GetProperty("error").GetString());

            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockLogger.Verify(x => x.LogInformation($"Getting payment status for: {transactionId}"), Times.Once);
            _mockLogger.Verify(x => x.LogWarning($"Transaction not found: {transactionId}"), Times.Once);
        }

        [Fact]
        public async Task GetPaymentStatusAsync_MissingTransactionId_ReturnsBadRequestResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = null
            };

            // Act
            var response = await _handler.GetPaymentStatusAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/json", response.Headers["Content-Type"]);
            Assert.NotNull(response.Body);

            // Parse response body
            using var jsonDoc = JsonDocument.Parse(response.Body);
            var responseData = jsonDoc.RootElement;

            Assert.Equal("Transaction ID is required", responseData.GetProperty("error").GetString());

            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(It.IsAny<string>()), Times.Never);
        }
    }
} 