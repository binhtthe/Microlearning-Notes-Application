using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Repositories;
using Common.Responses;
using Common.Helpers;
using Moq;
using PaymentFunction.Handlers;
using System;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;
using Xunit;

namespace PaymentFunction.Tests.Handlers
{
    public class CancelPaymentHandlerTest
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly CancelPaymentHandler _handler;

        public CancelPaymentHandlerTest()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new CancelPaymentHandler(_mockPaymentRepository.Object);
        }

        [Fact]
        public async Task CancelPaymentAsync_ValidPendingTransaction_ReturnsSuccess()
        {
            // Arrange
            var transactionId = "txn-123";
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["transactionId"] = transactionId
                }
            };

            var pendingTransaction = new PaymentTransaction
            {
                TransactionId = transactionId,
                UserId = "user-123",
                Amount = 29.99m,
                PaymentStatus = PaymentStatus.Pending,
                Status = "Pending"
            };

            PaymentTransaction updatedTransaction = null;

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(pendingTransaction);

            _mockPaymentRepository
                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .Callback<PaymentTransaction>(t => updatedTransaction = t)
                .ReturnsAsync((PaymentTransaction t) => t);

            // Act
            var result = await _handler.CancelPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<PaymentCancellationResponse>(result.Body);
            Assert.True(response.Success);
            Assert.Equal(transactionId, response.TransactionId);
            Assert.Equal("Transaction cancelled successfully", response.Message);
            Assert.NotNull(response.CancelledAt);

            // Verify transaction was updated correctly
            Assert.NotNull(updatedTransaction);
            Assert.Equal(PaymentStatus.Cancelled, updatedTransaction.PaymentStatus);
            Assert.Equal("Cancelled by user", updatedTransaction.FailureReason);
            Assert.NotNull(updatedTransaction.UpdatedAt);

            // Verify repository calls
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Once);

            // Verify log messages
            _mockLogger.Verify(
                x => x.LogInformation($"Canceling payment for: {transactionId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation($"Transaction cancelled: {transactionId}"),
                Times.Once);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public async Task CancelPaymentAsync_InvalidTransactionId_ReturnsBadRequest(string transactionId)
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = string.IsNullOrEmpty(transactionId) ?
                    new Dictionary<string, string> { ["transactionId"] = transactionId } :
                    null
            };

            // Act
            var result = await _handler.CancelPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains("Transaction ID is required", result.Body);

            // Verify no repository calls
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(It.IsAny<string>()), Times.Never);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Never);

            // Verify no transaction-specific logs are called
            _mockLogger.Verify(
                x => x.LogInformation(It.Is<string>(s => s.Contains("Canceling payment for:"))),
                Times.Never);
        }

        [Fact]
        public async Task CancelPaymentAsync_TransactionNotFound_ReturnsNotFound()
        {
            // Arrange
            var transactionId = "non-existent-txn";
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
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
            var result = await _handler.CancelPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.NotFound, result.StatusCode);
            Assert.Contains("Transaction not found", result.Body);

            // Verify get was called but update was not
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Never);

            // Verify initial log was called but success log was not
            _mockLogger.Verify(
                x => x.LogInformation($"Canceling payment for: {transactionId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation(It.Is<string>(s => s.Contains("Transaction cancelled:"))),
                Times.Never);
        }

        [Theory]
        [InlineData(PaymentStatus.Completed)]
        [InlineData(PaymentStatus.Failed)]
        [InlineData(PaymentStatus.Processing)]
        public async Task CancelPaymentAsync_NonCancellableTransaction_ReturnsSuccessWithFailureMessage(PaymentStatus status)
        {
            // Arrange
            var transactionId = "txn-123";
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["transactionId"] = transactionId
                }
            };

            var transaction = new PaymentTransaction
            {
                TransactionId = transactionId,
                UserId = "user-123",
                Amount = 29.99m,
                PaymentStatus = status,
                Status = status.ToString()
            };

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(transaction);

            // Act
            var result = await _handler.CancelPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<PaymentCancellationResponse>(result.Body);
            Assert.False(response.Success);
            Assert.Equal(transactionId, response.TransactionId);
            Assert.Contains($"Cannot cancel transaction with status: {transaction.Status}", response.Message);
            Assert.Null(response.CancelledAt);

            // Verify get was called but update was not
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Never);

            // Verify initial log was called but success log was not
            _mockLogger.Verify(
                x => x.LogInformation($"Canceling payment for: {transactionId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation(It.Is<string>(s => s.Contains("Transaction cancelled:"))),
                Times.Never);
        }

        [Fact]
        public async Task CancelPaymentAsync_RepositoryException_ReturnsInternalServerError()
        {
            // Arrange
            var transactionId = "txn-123";
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    ["transactionId"] = transactionId
                }
            };

            var exception = new Exception("Database connection failed");

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.CancelPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);

            // Verify get was called but update was not
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Never);

            // Verify error log was called
            _mockLogger.Verify(
                x => x.LogError($"Error canceling payment: {exception.Message}"),
                Times.Once);
            // Verify initial log was called
            _mockLogger.Verify(
                x => x.LogInformation($"Canceling payment for: {transactionId}"),
                Times.Once);
        }
    }
}