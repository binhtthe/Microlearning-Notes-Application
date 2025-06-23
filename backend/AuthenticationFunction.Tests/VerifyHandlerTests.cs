using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using AuthenticationFunction.Handlers;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using Moq;
using System.Text.Json;
using Xunit;

namespace AuthenticationFunction.Tests
{
    public class VerifyHandlerTests
    {
        private readonly Mock<DynamoDBContext> _mockDbContext;
        private readonly VerifyHandler _handler;
        private readonly Dictionary<string, string> _corsHeaders;

        public VerifyHandlerTests()
        {
            _mockDbContext = new Mock<DynamoDBContext>();
            _handler = new VerifyHandler(_mockDbContext.Object);
            _corsHeaders = new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" }
            };
        }

        [Fact]
        public async Task HandleAsync_ValidVerification_ReturnsSuccess()
        {
            // Arrange
            var verifyRequest = new VerifyRequest
            {
                Email = "test@example.com",
                Code = "123456"
            };

            var user = new User
            {
                UserId = "test-user-id",
                Email = "test@example.com",
                VerificationCode = "123456",
                VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds(),
                IsVerified = false
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(verifyRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { user });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.SaveAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Email verified successfully!", bodyJson.GetProperty("message").GetString());

            // Verify that the user was updated
            _mockDbContext.Verify(x => x.SaveAsync(It.Is<User>(u =>
                u.IsVerified == true &&
                u.VerificationCode == null &&
                u.VerificationExpiry == null), default), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_UserNotFound_ReturnsBadRequest()
        {
            // Arrange
            var verifyRequest = new VerifyRequest
            {
                Email = "notfound@example.com",
                Code = "123456"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(verifyRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User>());

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("User not found or verification session expired.", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ExpiredCode_DeletesUserAndReturnsBadRequest()
        {
            // Arrange
            var verifyRequest = new VerifyRequest
            {
                Email = "test@example.com",
                Code = "123456"
            };

            var user = new User
            {
                UserId = "test-user-id",
                Email = "test@example.com",
                VerificationCode = "123456",
                VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(-10).ToUnixTimeSeconds(), // Expired
                IsVerified = false
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(verifyRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { user });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Verification code expired. Your registration has been cancelled. Please register again.", bodyJson.GetProperty("message").GetString());

            // Verify that the user was deleted
            _mockDbContext.Verify(x => x.DeleteAsync(It.IsAny<User>(), default), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_InvalidCode_ReturnsBadRequest()
        {
            // Arrange
            var verifyRequest = new VerifyRequest
            {
                Email = "test@example.com",
                Code = "654321"
            };

            var user = new User
            {
                UserId = "test-user-id",
                Email = "test@example.com",
                VerificationCode = "123456", // Different code
                VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds(),
                IsVerified = false
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(verifyRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { user });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Invalid verification code.", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("", "123456", "Email and code are required.")]
        [InlineData("test@example.com", "", "Email and code are required.")]
        [InlineData(null, "123456", "Email and code are required.")]
        [InlineData("test@example.com", null, "Email and code are required.")]
        public async Task HandleAsync_MissingEmailOrCode_ReturnsBadRequest(string email, string code, string expectedMessage)
        {
            // Arrange
            var verifyRequest = new VerifyRequest
            {
                Email = email,
                Code = code
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(verifyRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal(expectedMessage, bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidRequestFormat_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid-json"
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_NullRequestBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_DeleteFailsButContinues_ReturnsExpiredMessage()
        {
            // Arrange
            var verifyRequest = new VerifyRequest
            {
                Email = "test@example.com",
                Code = "123456"
            };

            var user = new User
            {
                UserId = "test-user-id",
                Email = "test@example.com",
                VerificationCode = "123456",
                VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(-10).ToUnixTimeSeconds(), // Expired
                IsVerified = false
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(verifyRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { user });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Setup delete to throw exception
            _mockDbContext.Setup(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .ThrowsAsync(new Exception("Delete failed"));

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Verification code expired. Your registration has been cancelled. Please register again.", bodyJson.GetProperty("message").GetString());

            // Verify that delete was attempted
            _mockDbContext.Verify(x => x.DeleteAsync(It.IsAny<User>(), default), Times.Once);
        }
    }
}