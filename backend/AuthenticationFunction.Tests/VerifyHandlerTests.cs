using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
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
    public class VerifyHandlerTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly VerifyHandler _verifyHandler;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public VerifyHandlerTests(ITestOutputHelper output)
        {
            _output = output;

            // Debug: Kiểm tra region và credentials
            _output.WriteLine($"AWS Region: {Amazon.RegionEndpoint.APSoutheast1.SystemName}");
            _output.WriteLine($"AWS Profile: {Environment.GetEnvironmentVariable("AWS_PROFILE") ?? "default"}");

            // Khởi tạo DynamoDB client cho môi trường test
            var config = new AmazonDynamoDBConfig
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1 // Singapore region
            };

            var client = new AmazonDynamoDBClient(config);
            var dbConfig = new DynamoDBContextConfig
            {
                TableNamePrefix = "", // Có thể thêm prefix nếu cần
            };
            _dbContext = new DynamoDBContext(client, dbConfig);
            _verifyHandler = new VerifyHandler(_dbContext);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_ValidVerification_ReturnsSuccessResponse()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("verify@example.com", "Password123!", "John", "Doe", false, "123456");

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new VerifyRequest
                {
                    Email = "verify@example.com",
                    Code = "123456"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email verified successfully! You can now login to your account.", bodyJson.GetProperty("message").GetString());

            // Verify user is now verified in database
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, "verify@example.com")
            }).GetRemainingAsync();

            Assert.Single(users);
            var updatedUser = users[0];
            Assert.True(updatedUser.IsVerified);
            Assert.Null(updatedUser.VerificationCode);
            Assert.Null(updatedUser.VerificationExpiry);

            _output.WriteLine($"✅ User verified successfully: {updatedUser.Email}");
        }

        [Fact]
        public async Task HandleAsync_EmptyEmailOrCode_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new VerifyRequest
                {
                    Email = "",
                    Code = "123456"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email and code are required.", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_NonExistentUser_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new VerifyRequest
                {
                    Email = "nonexistent@example.com",
                    Code = "123456"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("User not found. Please check your email or register again.", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_AlreadyVerifiedUser_ReturnsBadRequest()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("verified@example.com", "Password123!", "Jane", "Smith", true, null);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new VerifyRequest
                {
                    Email = "verified@example.com",
                    Code = "123456"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("This email has already been verified. You can proceed to login.", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidVerificationCode_ReturnsBadRequest()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("wrongcode@example.com", "Password123!", "Test", "User", false, "123456");

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new VerifyRequest
                {
                    Email = "wrongcode@example.com",
                    Code = "654321" // Wrong code
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid verification code. Please check the code and try again.", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ExpiredVerificationCode_ReturnsBadRequest()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("expired@example.com", "Password123!", "Expired", "User", false, "123456");

            // Set expired verification code
            testUser.VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(-5).ToUnixTimeSeconds(); // Expired 5 minutes ago
            await _dbContext.SaveAsync(testUser);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new VerifyRequest
                {
                    Email = "expired@example.com",
                    Code = "123456"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Verification code has expired. Please request a new verification code.", bodyJson.GetProperty("message").GetString());

            var expiredTime = DateTimeOffset.FromUnixTimeSeconds(testUser.VerificationExpiry.Value);
            _output.WriteLine($"⚠️ Verification code expired for user: {testUser.Email} at {expiredTime:yyyy-MM-dd HH:mm:ss} UTC");
        }

        [Fact]
        public async Task HandleAsync_InvalidJsonBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid json format"
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            _output.WriteLine("🔍 Request body: " + request.Body);
            var response = await _verifyHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("Deserialization error: [Error message would be logged]");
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
        private async Task<User> CreateTestUserAsync(string email, string password, string firstName, string lastName, bool isVerified, string verificationCode)
        {
            try
            {
                var user = new User
                {
                    UserId = Guid.NewGuid().ToString(),
                    Email = email.ToLower().Trim(),
                    PasswordHash = PasswordHelper.HashPassword(password),
                    FirstName = firstName,
                    LastName = lastName,
                    Role = "User",
                    IsVerified = isVerified,
                    VerificationCode = verificationCode,
                    VerificationExpiry = isVerified ? null : DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds(),
                    CreatedAt = DateTime.UtcNow
                };

                _output.WriteLine($"Attempting to create user: {email} (IsVerified: {isVerified})");
                await _dbContext.SaveAsync(user);
                _testUsers.Add(user);

                _output.WriteLine($"✅ Successfully created test user: {email}");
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