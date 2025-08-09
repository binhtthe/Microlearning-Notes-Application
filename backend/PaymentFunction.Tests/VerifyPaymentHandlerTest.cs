using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Repositories;
using Common.Responses;
using Common.Helpers;
using Moq;
using PaymentFunction.Handlers;
using PaymentFunction.Services;
using System;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;
using Xunit;

namespace PaymentFunction.Tests.Handlers
{
    public class VerifyPaymentHandlerTest
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<IStripeService> _mockStripeService;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly VerifyPaymentHandler _handler;

        public VerifyPaymentHandlerTest()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockStripeService = new Mock<IStripeService>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new VerifyPaymentHandler(_mockPaymentRepository.Object, _mockStripeService.Object);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public async Task VerifyPaymentAsync_InvalidTransactionId_ReturnsBadRequest(string transactionId)
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = string.IsNullOrEmpty(transactionId) ?
                    new Dictionary<string, string> { ["transactionId"] = transactionId } :
                    null
            };

            // Act
            var result = await _handler.VerifyPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains("Transaction ID is required", result.Body);
        }

        [Fact]
        public async Task VerifyPaymentAsync_TransactionNotFound_ReturnsNotFound()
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
            var result = await _handler.VerifyPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.NotFound, result.StatusCode);
            Assert.Contains("Transaction not found", result.Body);
        }

        [Fact]
        public async Task VerifyPaymentAsync_AlreadyCompletedTransaction_ReturnsVerifiedStatus()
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

            var completedTransaction = new PaymentTransaction
            {
                TransactionId = transactionId,
                PaymentStatus = PaymentStatus.Completed,
                Status = "Completed"
            };

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(completedTransaction);

            // Act
            var result = await _handler.VerifyPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<PaymentVerificationResponse>(result.Body);
            Assert.True(response.IsVerified);
            Assert.Equal("Payment verified successfully", response.Message);

            // Verify no Stripe call was made
            _mockStripeService.Verify(x => x.GetPaymentIntentAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task VerifyPaymentAsync_PendingTransactionSucceededInStripe_UpdatesToCompleted()
        {
            // Arrange
            var transactionId = "txn-123";
            var stripePaymentIntentId = "pi_test_123";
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
                PaymentStatus = PaymentStatus.Pending,
                Status = "Pending",
                StripePaymentIntentId = stripePaymentIntentId
            };

            var stripeResponse = new StripePaymentResponse
            {
                Success = true,
                PaymentIntentId = stripePaymentIntentId,
                Status = "succeeded"
            };

            PaymentTransaction updatedTransaction = null;

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(pendingTransaction);

            _mockStripeService
                .Setup(x => x.GetPaymentIntentAsync(stripePaymentIntentId))
                .ReturnsAsync(stripeResponse);

            _mockPaymentRepository
                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .Callback<PaymentTransaction>(t => updatedTransaction = t)
                .ReturnsAsync((PaymentTransaction t) => t);

            // Act
            var result = await _handler.VerifyPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<PaymentVerificationResponse>(result.Body);
            Assert.True(response.IsVerified);
            Assert.Equal("Payment verified successfully", response.Message);

            // Verify transaction was updated to completed
            Assert.Equal(PaymentStatus.Completed, updatedTransaction.PaymentStatus);
            Assert.NotNull(updatedTransaction.CompletedAt);

            // Verify logs
            _mockLogger.Verify(
                x => x.LogInformation($"Verifying payment for: {transactionId}"),
                Times.Once);
            _mockLogger.Verify(
                x => x.LogInformation($"Transaction {transactionId} status: {updatedTransaction.Status}"),
                Times.Once);
        }

        [Fact]
        public async Task VerifyPaymentAsync_PendingTransactionFailedInStripe_UpdatesToFailed()
        {
            // Arrange
            var transactionId = "txn-123";
            var stripePaymentIntentId = "pi_test_123";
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
                PaymentStatus = PaymentStatus.Pending,
                Status = "Pending",
                StripePaymentIntentId = stripePaymentIntentId
            };

            var stripeResponse = new StripePaymentResponse
            {
                Success = false,
                PaymentIntentId = stripePaymentIntentId,
                Status = "payment_failed",
                Message = "Card declined"
            };

            PaymentTransaction updatedTransaction = null;

            _mockPaymentRepository
                .Setup(x => x.GetPaymentTransactionAsync(transactionId))
                .ReturnsAsync(pendingTransaction);

            _mockStripeService
                .Setup(x => x.GetPaymentIntentAsync(stripePaymentIntentId))
                .ReturnsAsync(stripeResponse);

            _mockPaymentRepository
                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .Callback<PaymentTransaction>(t => updatedTransaction = t)
                .ReturnsAsync((PaymentTransaction t) => t);

            // Act
            var result = await _handler.VerifyPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<PaymentVerificationResponse>(result.Body);
            Assert.False(response.IsVerified);
            Assert.Contains("Payment failed", response.Message);

            // Verify transaction was updated to failed
            Assert.Equal(PaymentStatus.Failed, updatedTransaction.PaymentStatus);
            Assert.Equal("Card declined", updatedTransaction.FailureReason);
        }

        [Fact]
        public async Task VerifyPaymentAsync_RepositoryException_ReturnsInternalServerError()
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
            var result = await _handler.VerifyPaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);

            // Verify error log was called
            _mockLogger.Verify(
                x => x.LogError($"Error verifying payment: {exception.Message}"),
                Times.Once);
        }
    }
}