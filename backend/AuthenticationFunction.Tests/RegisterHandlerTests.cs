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
    public class RegisterHandlerTests
    {
        private readonly Mock<DynamoDBContext> _mockDbContext;
        private readonly RegisterHandler _handler;
        private readonly Dictionary<string, string> _corsHeaders;

        public RegisterHandlerTests()
        {
            _mockDbContext = new Mock<DynamoDBContext>();
            _handler = new RegisterHandler(_mockDbContext.Object);
            _corsHeaders = new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" }
            };
        }

        [Fact]
        public async Task HandleAsync_ValidRegistration_ReturnsSuccess()
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = "test@example.com",
                Password = "Password123!",
                FirstName = "Test",
                LastName = "User"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User>());

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.SaveAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(201, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Contains("User registered successfully", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmailAlreadyExists_ReturnsBadRequest()
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = "existing@example.com",
                Password = "Password123!",
                FirstName = "Test",
                LastName = "User"
            };

            var existingUser = new User
            {
                UserId = "existing-user-id",
                Email = "existing@example.com",
                IsVerified = true
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { existingUser });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Email already exists", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("", "Password123!", "John", "Doe", "Email is required")]
        [InlineData("invalid-email", "Password123!", "John", "Doe", "Please enter a valid email address")]
        [InlineData("test@example.com", "", "John", "Doe", "Password is required")]
        [InlineData("test@example.com", "123", "John", "Doe", "Password must be at least 8 characters long")]
        [InlineData("test@example.com", "password", "John", "Doe", "Password must contain at least one uppercase letter")]
        [InlineData("test@example.com", "PASSWORD123!", "John", "Doe", "Password must contain at least one lowercase letter")]
        [InlineData("test@example.com", "Password!", "John", "Doe", "Password must contain at least one number")]
        [InlineData("test@example.com", "Password123", "John", "Doe", "Password must contain at least one special character")]
        [InlineData("test@example.com", "Password123!", "", "Doe", "First name is required")]
        [InlineData("test@example.com", "Password123!", "John", "", "Last name is required")]
        [InlineData("test@example.com", "Password123!", "J", "Doe", "First name must be at least 2 characters long")]
        [InlineData("test@example.com", "Password123!", "John123", "Doe", "First name must contain only letters, spaces, hyphens, and apostrophes")]
        public async Task HandleAsync_InvalidInput_ReturnsBadRequest(
            string email, string password, string firstName, string lastName, string expectedError)
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = email,
                Password = password,
                FirstName = firstName,
                LastName = lastName
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal(expectedError, bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ExpiredUnverifiedUser_DeletesAndCreatesNew()
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = "test@example.com",
                Password = "Password123!",
                FirstName = "Test",
                LastName = "User"
            };

            var expiredUser = new User
            {
                UserId = "expired-user-id",
                Email = "test@example.com",
                IsVerified = false,
                VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(-10).ToUnixTimeSeconds() // Expired 10 minutes ago
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { expiredUser });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            _mockDbContext.Setup(x => x.SaveAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(201, (int)response.statusCode);

            // Verify that delete was called
            _mockDbContext.Verify(x => x.DeleteAsync(It.IsAny<User>(), default), Times.Once);
            // Verify that save was called for new user
            _mockDbContext.Verify(x => x.SaveAsync(It.IsAny<User>(), default), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_ActiveUnverifiedUser_ReturnsBadRequest()
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = "test@example.com",
                Password = "Password123!",
                FirstName = "Test",
                LastName = "User"
            };

            var activeUser = new User
            {
                UserId = "active-user-id",
                Email = "test@example.com",
                IsVerified = false,
                VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds() // Still active
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { activeUser });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Contains("Email already registered", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_WeakPassword_ReturnsBadRequest()
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = "test@example.com",
                Password = "password123", // Contains common password
                FirstName = "Test",
                LastName = "User"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Password is too common, please choose a stronger password", bodyJson.GetProperty("message").GetString());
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
            Assert.Equal(500, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Internal server error occurred", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("test@gmail.com")]
        [InlineData("user@domain.org")]
        [InlineData("test@university.edu")]
        [InlineData("contact@company.vn")]
        public async Task HandleAsync_ValidEmailFormats_PassesValidation(string email)
        {
            // Arrange
            var registerRequest = new RegisterRequest
            {
                Email = email,
                Password = "Password123!",
                FirstName = "Test",
                LastName = "User"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(registerRequest)
            };

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User>());

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.SaveAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(201, (int)response.statusCode);
        }
    }
}