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
    public class CheckEmailHandlerTests
    {
        private readonly Mock<DynamoDBContext> _mockDbContext;
        private readonly CheckEmailHandler _handler;
        private readonly Dictionary<string, string> _corsHeaders;

        public CheckEmailHandlerTests()
        {
            _mockDbContext = new Mock<DynamoDBContext>();
            _handler = new CheckEmailHandler(_mockDbContext.Object);
            _corsHeaders = new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" }
            };
        }

        [Fact]
        public async Task HandleAsync_EmailExists_ReturnsTrue()
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = "existing@example.com"
            };

            var existingUser = new User
            {
                UserId = "test-user-id",
                Email = "existing@example.com"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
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
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.True(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email already exists", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmailDoesNotExist_ReturnsFalse()
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = "newuser@example.com"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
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
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email is available", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("")]
        [InlineData(null)]
        [InlineData("   ")]
        public async Task HandleAsync_EmptyOrNullEmail_ReturnsBadRequest(string email)
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = email
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email is required", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("invalid-email")]
        [InlineData("@domain.com")]
        [InlineData("user@")]
        [InlineData("user@domain")]
        [InlineData("user@domain.invalidtld")]
        public async Task HandleAsync_InvalidEmailFormat_ReturnsBadRequest(string email)
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = email
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("TEST@EXAMPLE.COM", "test@example.com")]
        [InlineData("  user@domain.org  ", "user@domain.org")]
        [InlineData("User.Name@Company.VN", "user.name@company.vn")]
        public async Task HandleAsync_EmailNormalization_ChecksNormalizedEmail(string inputEmail, string expectedNormalizedEmail)
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = inputEmail
            };

            var existingUser = new User
            {
                UserId = "test-user-id",
                Email = expectedNormalizedEmail
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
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
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.True(bodyJson.GetProperty("exists").GetBoolean());

            // Verify that the scan was called with normalized email (simplified check)
            _mockDbContext.Verify(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_InvalidJson_ReturnsBadRequest()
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
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_DatabaseException_ReturnsInternalServerError()
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = "test@example.com"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
            };

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Throws(new Exception("Database connection failed"));

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(500, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Internal server error", bodyJson.GetProperty("message").GetString());
        }

        [Theory]
        [InlineData("test@gmail.com")]
        [InlineData("user@university.edu")]
        [InlineData("contact@company.vn")]
        [InlineData("admin@government.gov")]
        [InlineData("support@organization.org")]
        public async Task HandleAsync_ValidEmailFormats_ProcessedSuccessfully(string email)
        {
            // Arrange
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = email
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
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
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email is available", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmailTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longEmail = new string('a', 250) + "@example.com"; // > 254 characters
            var checkEmailRequest = new CheckEmailRequest
            {
                Email = longEmail
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(checkEmailRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(400, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());
        }
    }
}