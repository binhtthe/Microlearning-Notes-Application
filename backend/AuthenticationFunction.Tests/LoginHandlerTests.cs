using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using AuthenticationFunction.Handlers;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace AuthenticationFunction.Tests
{
    public class LoginHandlerTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly LoginHandler _loginHandler;
        private readonly string _jwtSecret;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public LoginHandlerTests(ITestOutputHelper output)
        {
            _output = output;
            _jwtSecret = "test-jwt-secret-key-for-unit-testing-minimum-32-characters-long";

            // Debug: Kiểm tra region và credentials
            _output.WriteLine($"AWS Region: {Amazon.RegionEndpoint.APSoutheast1.SystemName}");
            _output.WriteLine($"AWS Profile: {Environment.GetEnvironmentVariable("AWS_PROFILE") ?? "default"}");

            // Khởi tạo DynamoDB client cho môi trường test
            var config = new AmazonDynamoDBConfig
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1 // Thử region Singapore 
                // Hoặc thay bằng region chứa table Users của bạn
            };

            var client = new AmazonDynamoDBClient(config);
            var dbConfig = new DynamoDBContextConfig
            {
                TableNamePrefix = "", // Có thể thêm prefix nếu cần
                // ConsistentRead = true // Để đảm bảo đọc consistent
            };
            _dbContext = new DynamoDBContext(client, dbConfig);
            _loginHandler = new LoginHandler(_dbContext, _jwtSecret);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_ValidCredentials_ReturnsSuccessResponse()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("valid@example.com", "password123", true);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "valid@example.com",
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.True(bodyJson.TryGetProperty("token", out _));
            Assert.True(bodyJson.TryGetProperty("refreshToken", out _));
            Assert.Equal("Login successful", bodyJson.GetProperty("message").GetString());
            Assert.False(bodyJson.GetProperty("requiresVerification").GetBoolean());
        }

        [Fact]
        public async Task HandleAsync_InvalidEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "invalid-email",
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "",
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyPassword_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "test@example.com",
                    Password = ""
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ShortPassword_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "test@example.com",
                    Password = "123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password must be at least 8 characters long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_NonExistentUser_ReturnsUnauthorized()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "nonexistent@example.com",
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(401, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid email or password", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_WrongPassword_ReturnsUnauthorized()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("user@example.com", "correctpassword", true);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "user@example.com",
                    Password = "wrongpassword"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(401, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid email or password", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_UnverifiedUser_ReturnsForbidden()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("unverified@example.com", "password123", false);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "unverified@example.com",
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(403, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Please verify your email before logging in. We've sent a verification code to your email.",
                bodyJson.GetProperty("message").GetString());
            Assert.True(bodyJson.GetProperty("requiresVerification").GetBoolean());
            Assert.Equal("unverified@example.com", bodyJson.GetProperty("email").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidJsonBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid json"
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_NullBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);
        }

        [Fact]
        public async Task HandleAsync_EmailTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longEmail = new string('a', 250) + "@example.com"; // Tạo email dài hơn 254 ký tự
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = longEmail,
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email address is too long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_PasswordTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longPassword = new string('a', 130); // Tạo password dài hơn 128 ký tự
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "test@example.com",
                    Password = longPassword
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password is too long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_CaseInsensitiveEmail_ReturnsSuccess()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("case@example.com", "password123", true);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new AuthRequests
                {
                    Email = "CASE@EXAMPLE.COM", // Uppercase email
                    Password = "password123"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _loginHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);
        }

        // Helper method để extract response data
        private (int statusCode, string body) ExtractResponse(object response)
        {
            var responseType = response.GetType();
            var statusCodeProperty = responseType.GetProperty("statusCode");
            var bodyProperty = responseType.GetProperty("body");

            var statusCode = (int)statusCodeProperty.GetValue(response);
            var body = (string)bodyProperty.GetValue(response);

            return (statusCode, body);
        }

        // Helper method để tạo test user
        private async Task<User> CreateTestUserAsync(string email, string password, bool isVerified)
        {
            try
            {
                var user = new User
                {
                    UserId = Guid.NewGuid().ToString(),
                    Email = email.ToLower().Trim(),
                    PasswordHash = PasswordHelper.HashPassword(password),
                    FirstName = "Test",
                    LastName = "User",
                    Role = "User",
                    IsVerified = isVerified,
                    VerificationCode = isVerified ? null : "123456",
                    VerificationExpiry = isVerified ? (long?)null : DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds(),
                    CreatedAt = DateTime.UtcNow
                };

                _output.WriteLine($"Attempting to create user: {email}");
                await _dbContext.SaveAsync(user);
                _testUsers.Add(user);

                _output.WriteLine($"✅ Successfully created test user: {email} (Verified: {isVerified})");
                return user;
            }
            catch (Exception ex)
            {
                _output.WriteLine($"❌ Error creating test user {email}: {ex.Message}");
                _output.WriteLine($"Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        // Cleanup sau mỗi test
        public void Dispose()
        {
            Task.Run(async () =>
            {
                foreach (var user in _testUsers)
                {
                    try
                    {
                        await _dbContext.DeleteAsync(user);
                        _output.WriteLine($"Deleted test user: {user.Email}");
                    }
                    catch (Exception ex)
                    {
                        _output.WriteLine($"Error deleting test user {user.Email}: {ex.Message}");
                    }
                }
            }).Wait();

            _dbContext?.Dispose();
        }
    }
}