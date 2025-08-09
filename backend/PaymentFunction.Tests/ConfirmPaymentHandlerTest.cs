//using Amazon.Lambda.APIGatewayEvents;
//using Amazon.Lambda.Core;
//using Common.Models;
//using Common.Repositories;
//using Common.Requests;
//using Common.Responses;
//using Common.Helpers;
//using Moq;
//using PaymentFunction.Handlers;
//using PaymentFunction.Services;
//using System;
//using System.Net;
//using System.Threading.Tasks;
//using Xunit;

//namespace PaymentFunction.Tests.Handlers
//{
//    public class ConfirmPaymentHandlerTest
//    {
//        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
//        private readonly Mock<IStripeService> _mockStripeService;
//        private readonly Mock<IUserService> _mockUserService;
//        private readonly Mock<ILambdaContext> _mockContext;
//        private readonly Mock<ILambdaLogger> _mockLogger;
//        private readonly ConfirmPaymentHandler _handler;

//        public ConfirmPaymentHandlerTest()
//        {
//            _mockPaymentRepository = new Mock<IPaymentRepository>();
//            _mockStripeService = new Mock<IStripeService>();
//            _mockUserService = new Mock<IUserService>();
//            _mockContext = new Mock<ILambdaContext>();
//            _mockLogger = new Mock<ILambdaLogger>();

//            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
//            _handler = new ConfirmPaymentHandler(_mockPaymentRepository.Object, _mockStripeService.Object, _mockUserService.Object);
//        }

//        [Fact]
//        public async Task ConfirmPaymentAsync_MissingPaymentIntentId_ReturnsBadRequest()
//        {
//            // Arrange
//            var invalidRequest = new ConfirmPaymentRequest
//            {
//                PaymentIntentId = null
//            };

//            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
//            {
//                Body = JsonHelper.Serialize(invalidRequest)
//            };

//            // Act
//            var result = await _handler.ConfirmPaymentAsync(apiRequest, _mockContext.Object);

//            // Assert
//            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
//            Assert.Contains("Invalid confirmation request", result.Body);
//        }

//        [Fact]
//        public async Task ConfirmPaymentAsync_TransactionNotFound_ReturnsNotFound()
//        {
//            // Arrange
//            var paymentIntentId = "pi_test_123";
//            var confirmRequest = new ConfirmPaymentRequest
//            {
//                PaymentIntentId = paymentIntentId
//            };

//            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
//            {
//                Body = JsonHelper.Serialize(confirmRequest)
//            };

//            var stripeResponse = new StripePaymentResponse
//            {
//                Success = true,
//                PaymentIntentId = paymentIntentId,
//                Status = "succeeded"
//            };

//            _mockStripeService
//                .Setup(x => x.GetPaymentIntentAsync(paymentIntentId))
//                .ReturnsAsync(stripeResponse);

//            _mockPaymentRepository
//                .Setup(x => x.GetPaymentTransactionByStripeIdAsync(paymentIntentId))
//                .ReturnsAsync((PaymentTransaction)null);

//            // Act
//            var result = await _handler.ConfirmPaymentAsync(apiRequest, _mockContext.Object);

//            // Assert
//            Assert.Equal((int)HttpStatusCode.NotFound, result.StatusCode);
//            Assert.Contains("Transaction not found", result.Body);
//        }

//        [Fact]
//        public async Task ConfirmPaymentAsync_SuccessfulPayment_UpdatesTransactionAndUser()
//        {
//            // Arrange
//            var paymentIntentId = "pi_test_123";
//            var confirmRequest = new ConfirmPaymentRequest
//            {
//                PaymentIntentId = paymentIntentId
//            };

//            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
//            {
//                Body = JsonHelper.Serialize(confirmRequest)
//            };

//            var transaction = new PaymentTransaction
//            {
//                TransactionId = "txn-123",
//                UserId = "user-123",
//                SubscriptionType = "premium",
//                BillingCycle = 1,
//                PaymentStatus = PaymentStatus.Pending
//            };

//            var stripeResponse = new StripePaymentResponse
//            {
//                Success = true,
//                PaymentIntentId = paymentIntentId,
//                Status = "succeeded"
//            };

//            var updatedUser = new User
//            {
//                UserId = "user-123",
//                Role = "premium"
//            };

//            PaymentTransaction updatedTransaction = null;

//            _mockStripeService
//                .Setup(x => x.GetPaymentIntentAsync(paymentIntentId))
//                .ReturnsAsync(stripeResponse);

//            _mockPaymentRepository
//                .Setup(x => x.GetPaymentTransactionByStripeIdAsync(paymentIntentId))
//                .ReturnsAsync(transaction);

//            _mockPaymentRepository
//                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
//                .Callback<PaymentTransaction>(t => updatedTransaction = t)
//                .ReturnsAsync((PaymentTransaction t) => t);

//            _mockUserService
//                .Setup(x => x.RefreshUserSubscriptionAsync("user-123", "premium", 1))
//                .ReturnsAsync(updatedUser);

//            // Act
//            var result = await _handler.ConfirmPaymentAsync(apiRequest, _mockContext.Object);

//            // Assert
//            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

//            var response = JsonHelper.Deserialize<StripePaymentResponse>(result.Body);
//            Assert.True(response.Success);
//            Assert.Equal("succeeded", response.Status);
//            Assert.Equal("Payment confirmed successfully", response.Message);

//            // Verify transaction was updated
//            Assert.Equal(PaymentStatus.Completed, updatedTransaction.PaymentStatus);
//            Assert.NotNull(updatedTransaction.CompletedAt);

//            // Verify user service was called
//            _mockUserService.Verify(x => x.RefreshUserSubscriptionAsync("user-123", "premium", 1), Times.Once);
//        }

//        [Fact]
//        public async Task ConfirmPaymentAsync_FailedPayment_UpdatesTransactionToFailed()
//        {
//            // Arrange
//            var paymentIntentId = "pi_test_123";
//            var confirmRequest = new ConfirmPaymentRequest
//            {
//                PaymentIntentId = paymentIntentId
//            };

//            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
//            {
//                Body = JsonHelper.Serialize(confirmRequest)
//            };

//            var transaction = new PaymentTransaction
//            {
//                TransactionId = "txn-123",
//                UserId = "user-123",
//                PaymentStatus = PaymentStatus.Pending
//            };

//            var stripeResponse = new StripePaymentResponse
//            {
//                Success = false,
//                PaymentIntentId = paymentIntentId,
//                Status = "payment_failed",
//                Message = "Card declined"
//            };

//            PaymentTransaction updatedTransaction = null;

//            _mockStripeService
//                .Setup(x => x.GetPaymentIntentAsync(paymentIntentId))
//                .ReturnsAsync(stripeResponse);

//            _mockPaymentRepository
//                .Setup(x => x.GetPaymentTransactionByStripeIdAsync(paymentIntentId))
//                .ReturnsAsync(transaction);

//            _mockPaymentRepository
//                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
//                .Callback<PaymentTransaction>(t => updatedTransaction = t)
//                .ReturnsAsync((PaymentTransaction t) => t);

//            // Act
//            var result = await _handler.ConfirmPaymentAsync(apiRequest, _mockContext.Object);

//            // Assert
//            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

//            var response = JsonHelper.Deserialize<StripePaymentResponse>(result.Body);
//            Assert.False(response.Success);
//            Assert.Equal("payment_failed", response.Status);
//            Assert.Equal("Card declined", response.Message);

//            // Verify transaction was updated to failed
//            Assert.Equal(PaymentStatus.Failed, updatedTransaction.PaymentStatus);
//            Assert.Equal("Card declined", updatedTransaction.FailureReason);

//            // Verify user service was NOT called for failed payment
//            _mockUserService.Verify(x => x.RefreshUserSubscriptionAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int>()), Times.Never);
//        }

//        [Fact]
//        public async Task ConfirmPaymentAsync_UserServiceException_ContinuesWithPaymentUpdate()
//        {
//            // Arrange
//            var paymentIntentId = "pi_test_123";
//            var confirmRequest = new ConfirmPaymentRequest
//            {
//                PaymentIntentId = paymentIntentId
//            };

//            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
//            {
//                Body = JsonHelper.Serialize(confirmRequest)
//            };

//            var transaction = new PaymentTransaction
//            {
//                TransactionId = "txn-123",
//                UserId = "user-123",
//                SubscriptionType = "premium",
//                BillingCycle = 1,
//                PaymentStatus = PaymentStatus.Pending
//            };

//            var stripeResponse = new StripePaymentResponse
//            {
//                Success = true,
//                PaymentIntentId = paymentIntentId,
//                Status = "succeeded"
//            };

//            _mockStripeService
//                .Setup(x => x.GetPaymentIntentAsync(paymentIntentId))
//                .ReturnsAsync(stripeResponse);

//            _mockPaymentRepository
//                .Setup(x => x.GetPaymentTransactionByStripeIdAsync(paymentIntentId))
//                .ReturnsAsync(transaction);

//            _mockPaymentRepository
//                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
//                .ReturnsAsync((PaymentTransaction t) => t);

//            _mockUserService
//                .Setup(x => x.RefreshUserSubscriptionAsync("user-123", "premium", 1))
//                .ThrowsAsync(new Exception("User update failed"));

//            // Act
//            var result = await _handler.ConfirmPaymentAsync(apiRequest, _mockContext.Object);

//            // Assert - Should still return success even if user update fails
//            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

//            var response = JsonHelper.Deserialize<StripePaymentResponse>(result.Body);
//            Assert.True(response.Success);
//            Assert.Equal("Payment confirmed successfully", response.Message);

//            // Verify transaction was still updated
//            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Once);
//        }

//        [Fact]
//        public async Task ConfirmPaymentAsync_RepositoryException_ReturnsInternalServerError()
//        {
//            // Arrange
//            var paymentIntentId = "pi_test_123";
//            var confirmRequest = new ConfirmPaymentRequest
//            {
//                PaymentIntentId = paymentIntentId
//            };

//            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
//            {
//                Body = JsonHelper.Serialize(confirmRequest)
//            };

//            _mockStripeService
//                .Setup(x => x.GetPaymentIntentAsync(paymentIntentId))
//                .ThrowsAsync(new Exception("Stripe API error"));

//            // Act
//            var result = await _handler.ConfirmPaymentAsync(apiRequest, _mockContext.Object);

//            // Assert
//            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
//            Assert.Contains("Internal server error", result.Body);
//        }
//    }
//}