using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Common.Helpers;
using Moq;
using PaymentFunction.Handlers;
using PaymentFunction.Services;
using System;
using System.Net;
using System.Threading.Tasks;
using Xunit;

namespace PaymentFunction.Tests.Handlers
{
    public class CreateHandlerTest
    {
        private readonly Mock<IPaymentRepository> _mockPaymentRepository;
        private readonly Mock<IStripeService> _mockStripeService;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly CreatePaymentHandler _handler;

        public CreateHandlerTest()
        {
            _mockPaymentRepository = new Mock<IPaymentRepository>();
            _mockStripeService = new Mock<IStripeService>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            _handler = new CreatePaymentHandler(_mockPaymentRepository.Object, _mockStripeService.Object);
        }

        [Fact]
        public async Task CreatePaymentAsync_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var validRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = "premium",
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(validRequest)
            };

            // Capture actual transaction created by handler
            PaymentTransaction capturedTransaction = null;
            var mockStripeResponse = new CreateStripePaymentResponse
            {
                ClientSecret = "pi_test_client_secret",
                PaymentIntentId = "pi_test_123",
                Success = true,
                Message = "Payment intent created successfully"
            };

            // Setup mocks - return the actual transaction passed to repository
            _mockPaymentRepository
                .Setup(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .Callback<PaymentTransaction>(t => capturedTransaction = t)
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockPaymentRepository
                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockStripeService
                .Setup(x => x.CreatePaymentIntentAsync(It.IsAny<CreatePaymentRequest>(), It.IsAny<string>()))
                .ReturnsAsync(mockStripeResponse);

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);

            var response = JsonHelper.Deserialize<CreateStripePaymentResponse>(result.Body);
            Assert.True(response.Success);
            Assert.Equal("pi_test_client_secret", response.ClientSecret);
            Assert.Equal("pi_test_123", response.PaymentIntentId);
            Assert.NotNull(response.TransactionId); // Use actual generated ID
            Assert.Equal("Payment intent created successfully", response.Message);

            // Verify captured transaction
            Assert.NotNull(capturedTransaction);
            Assert.Equal(validRequest.UserId, capturedTransaction.UserId);
            Assert.Equal(validRequest.Amount, capturedTransaction.Amount);
            Assert.Equal(validRequest.SubscriptionType, capturedTransaction.SubscriptionType);
            Assert.Equal(validRequest.BillingCycle, capturedTransaction.BillingCycle);
            Assert.Equal(PaymentStatus.Pending, capturedTransaction.PaymentStatus);

            // Verify method calls
            _mockPaymentRepository.Verify(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Once);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Once);
            _mockStripeService.Verify(x => x.CreatePaymentIntentAsync(It.IsAny<CreatePaymentRequest>(), It.IsAny<string>()), Times.Once);
        }

        [Fact]
        public async Task CreatePaymentAsync_NullRequestBody_ReturnsInternalServerError()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert - Handler throws exception for null body, returns 500
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);

            // Verify no repository or stripe calls were made
            _mockPaymentRepository.Verify(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Never);
            _mockStripeService.Verify(x => x.CreatePaymentIntentAsync(It.IsAny<CreatePaymentRequest>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task CreatePaymentAsync_ZeroAmount_ReturnsBadRequest()
        {
            // Arrange
            var invalidRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 0,
                SubscriptionType = "premium",
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(invalidRequest)
            };

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains("Invalid payment request", result.Body);
        }

        [Theory]
        [InlineData("basic")]
        [InlineData("team")]
        [InlineData("")]
        public async Task CreatePaymentAsync_InvalidSubscriptionType_ReturnsBadRequest(string subscriptionType)
        {
            // Arrange
            var invalidRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = subscriptionType,
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(invalidRequest)
            };

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains("Only Premium subscription is available", result.Body);
        }

        [Fact]
        public async Task CreatePaymentAsync_NullSubscriptionType_ReturnsInternalServerError()
        {
            // Arrange - null subscription type might cause exception in string comparison
            var invalidRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = null,
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(invalidRequest)
            };

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert - Handler might throw exception for null string comparison
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
        }

        [Fact]
        public async Task CreatePaymentAsync_StripeServiceFails_ReturnsInternalServerError()
        {
            // Arrange
            var validRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = "premium",
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(validRequest)
            };

            var failedStripeResponse = new CreateStripePaymentResponse
            {
                Success = false,
                Message = "Stripe API error: Invalid API key"
            };

            // Setup mocks
            _mockPaymentRepository
                .Setup(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockStripeService
                .Setup(x => x.CreatePaymentIntentAsync(It.IsAny<CreatePaymentRequest>(), It.IsAny<string>()))
                .ReturnsAsync(failedStripeResponse);

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Stripe API error: Invalid API key", result.Body);

            // Verify repository was called to create but not update
            _mockPaymentRepository.Verify(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Once);
            _mockPaymentRepository.Verify(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()), Times.Never);
        }

        [Fact]
        public async Task CreatePaymentAsync_RepositoryException_ReturnsInternalServerError()
        {
            // Arrange
            var validRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = "premium",
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(validRequest)
            };

            var exception = new Exception("Database connection failed");

            // Setup repository to throw exception
            _mockPaymentRepository
                .Setup(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.InternalServerError, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
        }

        [Fact]
        public async Task CreatePaymentAsync_ValidPremiumCaseInsensitive_ReturnsSuccess()
        {
            // Arrange - Test case insensitive "PREMIUM"
            var validRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = "PREMIUM", // Uppercase
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(validRequest)
            };

            var mockStripeResponse = new CreateStripePaymentResponse
            {
                ClientSecret = "pi_test_client_secret",
                PaymentIntentId = "pi_test_123",
                Success = true
            };

            // Setup mocks
            _mockPaymentRepository
                .Setup(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockPaymentRepository
                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockStripeService
                .Setup(x => x.CreatePaymentIntentAsync(It.IsAny<CreatePaymentRequest>(), It.IsAny<string>()))
                .ReturnsAsync(mockStripeResponse);

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);
        }

        [Fact]
        public async Task CreatePaymentAsync_UpdateTransactionWithStripeInfo_Success()
        {
            // Arrange
            var validRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = 29.99m,
                SubscriptionType = "premium",
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(validRequest)
            };

            var mockStripeResponse = new CreateStripePaymentResponse
            {
                ClientSecret = "pi_test_client_secret",
                PaymentIntentId = "pi_test_123",
                Success = true
            };

            PaymentTransaction updatedTransaction = null;

            // Setup mocks with callback to capture updated transaction
            _mockPaymentRepository
                .Setup(x => x.CreatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockPaymentRepository
                .Setup(x => x.UpdatePaymentTransactionAsync(It.IsAny<PaymentTransaction>()))
                .Callback<PaymentTransaction>(t => updatedTransaction = t)
                .ReturnsAsync((PaymentTransaction t) => t);

            _mockStripeService
                .Setup(x => x.CreatePaymentIntentAsync(It.IsAny<CreatePaymentRequest>(), It.IsAny<string>()))
                .ReturnsAsync(mockStripeResponse);

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.OK, result.StatusCode);
            Assert.NotNull(updatedTransaction);
            Assert.Equal("pi_test_123", updatedTransaction.StripePaymentIntentId);
            Assert.Equal("pi_test_client_secret", updatedTransaction.StripeClientSecret);
        }

        [Fact]
        public async Task CreatePaymentAsync_NegativeAmount_ReturnsBadRequest()
        {
            // Arrange
            var invalidRequest = new CreatePaymentRequest
            {
                UserId = "user-123",
                Amount = -10.00m,
                SubscriptionType = "premium",
                BillingCycle = 1
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(invalidRequest)
            };

            // Act
            var result = await _handler.CreatePaymentAsync(apiRequest, _mockContext.Object);

            // Assert
            Assert.Equal((int)HttpStatusCode.BadRequest, result.StatusCode);
            Assert.Contains("Invalid payment request", result.Body);
        }
    }
}