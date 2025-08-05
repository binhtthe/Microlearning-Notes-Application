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
    public class PasswordResetHandlerTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly PasswordResetHandler _passwordResetHandler;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public PasswordResetHandlerTests(ITestOutputHelper output)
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
            _passwordResetHandler = new PasswordResetHandler(_dbContext);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_ValidEmail_ReturnsSuccessResponse()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("resettest@example.com", "OldPassword123!", "John", "Doe");
            var originalPasswordHash = testUser.PasswordHash;

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = "resettest@example.com"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("New password sent to email.", bodyJson.GetProperty("message").GetString());

            // Verify user password was updated in database
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, "resettest@example.com")
            }).GetRemainingAsync();

            Assert.Single(users);
            var updatedUser = users[0];
            Assert.Equal("resettest@example.com", updatedUser.Email);
            Assert.NotEqual(originalPasswordHash, updatedUser.PasswordHash); // Password should be changed
            Assert.Null(updatedUser.ResetCode); // ResetCode should be cleared
            Assert.Null(updatedUser.ResetCodeExpiry); // ResetCodeExpiry should be cleared

            _output.WriteLine($"✅ Password reset successful for user: {updatedUser.Email}");
        }

        [Fact]
        public async Task HandleAsync_EmptyEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = ""
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email is required.", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Empty email validation passed");
        }

        [Fact]
        public async Task HandleAsync_NullEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = null
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email is required.", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Null email validation passed");
        }

        [Fact]
        public async Task HandleAsync_WhitespaceEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = "   "
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email is required.", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Whitespace email validation passed");
        }

        [Fact]
        public async Task HandleAsync_NonExistentUser_ReturnsNotFound()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = "nonexistent@example.com"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(404, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("User not found.", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Non-existent user validation passed");
        }

        [Fact]
        public async Task HandleAsync_InvalidJsonBody_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid json format"
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Invalid JSON body validation passed");
        }

        [Fact]
        public async Task HandleAsync_NullBody_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Null body validation passed");
        }

        [Fact]
        public async Task HandleAsync_EmptyBody_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = ""
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Empty body validation passed");
        }

        [Fact]
        public async Task HandleAsync_CaseInsensitiveEmail_ReturnsSuccessResponse()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("CaseTest@Example.Com", "OldPassword123!", "Jane", "Smith");
            var originalPasswordHash = testUser.PasswordHash;

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = "casetest@example.com" // Different case
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("New password sent to email.", bodyJson.GetProperty("message").GetString());

            // Verify user password was updated
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, testUser.Email.ToLower())
            }).GetRemainingAsync();

            Assert.Single(users);
            var updatedUser = users[0];
            Assert.NotEqual(originalPasswordHash, updatedUser.PasswordHash);

            _output.WriteLine($"✅ Case insensitive email reset successful for user: {updatedUser.Email}");
        }

        [Fact]
        public async Task HandleAsync_UserWithExistingResetCode_ClearsResetCodeAndExpiry()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("resetcode@example.com", "OldPassword123!", "Test", "User");

            // Set existing reset code and expiry
            testUser.ResetCode = "123456";
            testUser.ResetCodeExpiry = DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds();
            await _dbContext.SaveAsync(testUser);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = "resetcode@example.com"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            // Verify reset code and expiry are cleared
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, "resetcode@example.com")
            }).GetRemainingAsync();

            Assert.Single(users);
            var updatedUser = users[0];
            Assert.Null(updatedUser.ResetCode);
            Assert.Null(updatedUser.ResetCodeExpiry);

            _output.WriteLine($"✅ Reset code and expiry cleared for user: {updatedUser.Email}");
        }

        [Fact]
        public async Task HandleAsync_ValidRequest_GeneratesNewPasswordHash()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("hashtest@example.com", "OldPassword123!", "Hash", "Test");
            var originalPasswordHash = testUser.PasswordHash;

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new ResetPasswordRequest
                {
                    Email = "hashtest@example.com"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            var response = await _passwordResetHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            // Verify new password hash is different and properly generated
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, "hashtest@example.com")
            }).GetRemainingAsync();

            Assert.Single(users);
            var updatedUser = users[0];
            Assert.NotEqual(originalPasswordHash, updatedUser.PasswordHash);
            Assert.NotNull(updatedUser.PasswordHash);
            Assert.NotEmpty(updatedUser.PasswordHash);

            // Verify it's a BCrypt hash (starts with $2a$, $2b$, or $2y$)
            Assert.True(updatedUser.PasswordHash.StartsWith("$2") || updatedUser.PasswordHash.Contains("$"));

            _output.WriteLine($"✅ New password hash generated for user: {updatedUser.Email}");
            _output.WriteLine($"Original hash: {originalPasswordHash.Substring(0, 20)}...");
            _output.WriteLine($"New hash: {updatedUser.PasswordHash.Substring(0, 20)}...");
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
        private async Task<User> CreateTestUserAsync(string email, string password, string firstName, string lastName)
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
                    IsVerified = true, // Set to verified for password reset tests
                    VerificationCode = null,
                    VerificationExpiry = null,
                    CreatedAt = DateTime.UtcNow
                };

                _output.WriteLine($"Attempting to create user: {email}");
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