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
    public class DeleteTransactionHandlerTest
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly DeleteTransactionHandler _handler;

        public DeleteTransactionHandlerTest()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new DeleteTransactionHandler(_mockPaymentRepository.Object);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public async Task DeleteTransactionAsync_InvalidTransactionId_ReturnsBadRequest(string transactionId)
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = string.IsNullOrEmpty(transactionId) ?
                    new Dictionary<string, string> { ["transactionId"] = transactionId } :
                    null
            };

            // Act
            var result = await _handler.DeleteTransactionAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains("Transaction ID is required", result.Body);

            // Verify no repository calls
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task DeleteTransactionAsync_TransactionNotFound_ReturnsNotFound()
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
            var result = await _handler.DeleteTransactionAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.NotFound, result.StatusCode);
            Assert.Contains("Transaction not found", result.Body);

            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockPaymentRepository.Verify(x => x.DeletePaymentTransactionAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task DeleteTransactionAsync_ValidDeletableTransaction_ReturnsSuccess()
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

            var failedTransaction = new PaymentTransaction
            {
                TransactionId = transactionId,
                PaymentStatus = PaymentStatus.Failed
            };

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(failedTransaction);

            _mockPaymentRepository
                .Setup(x => x.DeletePaymentTransactionAsync(transactionId))
                .ReturnsAsync(true);

            // Act
            var result = await _handler.DeleteTransactionAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<DeleteTransactionResponse>(result.Body);
            Assert.True(response.Success);
            Assert.Equal(transactionId, response.TransactionId);
            Assert.Equal("Transaction deleted successfully", response.Message);
            Assert.NotNull(response.DeletedAt);

            // Verify repository calls
            _mockPaymentRepository.Verify(x => x.GetPaymentTransactionAsync(transactionId), Times.Once);
            _mockPaymentRepository.Verify(x => x.DeletePaymentTransactionAsync(transactionId), Times.Once);

            // Verify logs
            _mockLogger.Verify(
                x => x.LogInformation($"Attempting to delete transaction: {transactionId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation($"Transaction deleted successfully: {transactionId}"),
                Times.Once);
        }

        [Theory]
        [InlineData(PaymentStatus.Completed, "Cannot delete completed transaction")]
        [InlineData(PaymentStatus.Processing, "Cannot delete transaction that is currently being processed")]
        public async Task DeleteTransactionAsync_NonDeletableTransaction_ReturnsBadRequest(PaymentStatus status, string expectedMessage)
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
                PaymentStatus = status
            };

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(transaction);

            // Act
            var result = await _handler.DeleteTransactionAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains(expectedMessage, result.Body);

            // Verify delete was not called
            _mockPaymentRepository.Verify(x => x.DeletePaymentTransactionAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task DeleteTransactionAsync_RepositoryException_ReturnsInternalServerError()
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

            var exception = new Exception("Database error");

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.DeleteTransactionAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);

            // Verify error log was called
            _mockLogger.Verify(
                x => x.LogError($"Error deleting transaction: {exception.Message}"),
                Times.Once);
        }
    }
}