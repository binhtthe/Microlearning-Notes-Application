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
    public class LoginHandlerTests
    {
        private readonly Mock<DynamoDBContext> _mockDbContext;
        private readonly LoginHandler _handler;
        private readonly string _jwtSecret = "test-secret-key-for-unit-tests";
        private readonly Dictionary<string, string> _corsHeaders;

        public LoginHandlerTests()
        {
            _mockDbContext = new Mock<DynamoDBContext>();
            _handler = new LoginHandler(_mockDbContext.Object, _jwtSecret);
            _corsHeaders = new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" }
            };
        }

        [Fact]
        public async Task HandleAsync_ValidLogin_ReturnsSuccess()
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = "binhlop12b3@gmail.com",
                Password = "qgweAnTpL%"
            };

            var user = new User
            {
                UserId = "6cafeee2-7e69-4b54-8274-4f0a5bab0770",
                Email = "test@example.com",
                FirstName = "Tran",
                LastName = "Binh",
                Role = "basic",
                PasswordHash = PasswordHelper.HashPassword("qgweAnTpL%")
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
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
            Assert.NotNull(result);
            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.True(bodyJson.TryGetProperty("token", out _));
            Assert.True(bodyJson.TryGetProperty("refreshToken", out _));
            Assert.Equal("Login successful", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidEmail_ReturnsBadRequest()
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = "invalid-email",
                Password = "Password123!"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyEmail_ReturnsBadRequest()
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = "",
                Password = "Password123!"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonHelper.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Email is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ShortPassword_ReturnsBadRequest()
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = "test@example.com",
                Password = "123"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonHelper.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Password must be at least 8 characters long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_UserNotFound_ReturnsUnauthorized()
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = "notfound@example.com",
                Password = "Password123!"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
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
            Assert.Equal(401, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Invalid email or password", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_WrongPassword_ReturnsUnauthorized()
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = "test@example.com",
                Password = "WrongPassword123!"
            };

            var user = new User
            {
                UserId = "test-user-id",
                Email = "test@example.com",
                PasswordHash = PasswordHelper.HashPassword("CorrectPassword123!")
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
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
            Assert.Equal(401, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.Equal("Invalid email or password", bodyJson.GetProperty("message").GetString());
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

        [Theory]
        [InlineData("test@gmail.com", true)]
        [InlineData("user@domain.org", true)]
        [InlineData("test@vn", false)]
        [InlineData("invalid-email", false)]
        [InlineData("@domain.com", false)]
        [InlineData("test@", false)]
        public async Task HandleAsync_EmailValidation_ReturnsExpectedResult(string email, bool shouldBeValid)
        {
            // Arrange
            var loginRequest = new AuthRequests
            {
                Email = email,
                Password = "Password123!"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(loginRequest)
            };

            if (shouldBeValid)
            {
                var mockAsyncSearch = new Mock<AsyncSearch<User>>();
                mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                              .ReturnsAsync(new List<User>());

                _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                             .Returns(mockAsyncSearch.Object);
            }

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;

            if (shouldBeValid)
            {
                // Should reach authentication logic and fail with 401 (user not found)
                Assert.Equal(401, (int)response.statusCode);
            }
            else
            {
                // Should fail validation with 400
                Assert.Equal(400, (int)response.statusCode);
                var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
                Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());
            }
        }
    }
}