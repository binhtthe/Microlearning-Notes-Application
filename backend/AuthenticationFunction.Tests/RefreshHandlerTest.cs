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

// RefreshTokenRequest model (nếu chưa có)
namespace Common.Requests
{
    public class RefreshTokenRequest
    {
        public string RefreshToken { get; set; }
    }
}

namespace AuthenticationFunction.Tests
{
    public class RefreshHandlerMinimalTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly RefreshHandler _refreshHandler;
        private readonly string _jwtSecret;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public RefreshHandlerMinimalTests(ITestOutputHelper output)
        {
            _output = output;
            _jwtSecret = "test-jwt-secret-key-for-unit-testing-minimum-32-characters-long";

            var config = new AmazonDynamoDBConfig
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1
            };

            var client = new AmazonDynamoDBClient(config);
            _dbContext = new DynamoDBContext(client);
            _refreshHandler = new RefreshHandler(_dbContext, _jwtSecret);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_ValidRefreshToken_ReturnsNewToken()
        {
            // ✅ CRITICAL - Success scenario
            var validRefreshToken = "valid_refresh_token_12345";
            var user = await CreateTestUserWithRefreshTokenAsync("user@example.com", validRefreshToken, futureExpiry: true);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RefreshTokenRequest
                {
                    RefreshToken = validRefreshToken
                })
            };

            var response = await _refreshHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(200, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.True(bodyJson.TryGetProperty("token", out _));
            Assert.Equal("Token refreshed successfully", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ExpiredRefreshToken_ReturnsForbidden()
        {
            // ✅ CRITICAL - Security: expired token rejection
            var expiredRefreshToken = "expired_refresh_token_12345";
            var user = await CreateTestUserWithRefreshTokenAsync("expired@example.com", expiredRefreshToken, futureExpiry: false);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RefreshTokenRequest
                {
                    RefreshToken = expiredRefreshToken
                })
            };

            var response = await _refreshHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(403, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid or expired refresh token", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_NonExistentRefreshToken_ReturnsForbidden()
        {
            // ✅ CRITICAL - Security: invalid token rejection
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RefreshTokenRequest
                {
                    RefreshToken = "non_existent_token_12345"
                })
            };

            var response = await _refreshHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(403, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid or expired refresh token", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_MissingRefreshToken_ReturnsBadRequest()
        {
            // ✅ HIGH - Most common validation error
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new { wrongField = "value" })
            };

            var response = await _refreshHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(400, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Refresh token is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyRefreshToken_ReturnsBadRequest()
        {
            // ✅ HIGH - Common edge case
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RefreshTokenRequest
                {
                    RefreshToken = ""
                })
            };

            var response = await _refreshHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(400, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Refresh token is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidJsonBody_ReturnsBadRequest()
        {
            // ✅ MEDIUM - Error handling
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid json string"
            };

            var response = await _refreshHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(400, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());
        }

        // Helper methods
        private (int statusCode, string body) ExtractResponse(object response)
        {
            var responseType = response.GetType();
            var statusCodeProperty = responseType.GetProperty("statusCode");
            var bodyProperty = responseType.GetProperty("body");

            var statusCode = (int)statusCodeProperty.GetValue(response);
            var body = (string)bodyProperty.GetValue(response);

            return (statusCode, body);
        }

        private async Task<User> CreateTestUserWithRefreshTokenAsync(string email, string refreshToken, bool futureExpiry)
        {
            var expiryTime = futureExpiry
                ? DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds()  // Valid for 7 days
                : DateTimeOffset.UtcNow.AddDays(-1).ToUnixTimeSeconds(); // Expired 1 day ago

            var user = new User
            {
                UserId = Guid.NewGuid().ToString(),
                Email = email.ToLower().Trim(),
                PasswordHash = PasswordHelper.HashPassword("TestPassword123!"),
                FirstName = "Test",
                LastName = "User",
                Role = "User",
                IsVerified = true,
                RefreshToken = refreshToken,
                RefreshTokenExpiry = expiryTime,
                CreatedAt = DateTime.UtcNow,
                // Add missing required fields to prevent null values
                LastLogin = DateTime.UtcNow,
                SubscriptionTier = "free",
                SubscriptionExpiry = DateTime.UtcNow.AddDays(30),
                VerificationCode = null, // Explicitly set nullable fields
                VerificationExpiry = null,
                ResetCode = null,
                ResetCodeExpiry = null
            };

            try
            {
                await _dbContext.SaveAsync(user);
                _testUsers.Add(user);
                _output.WriteLine($"✅ Created test user: {email} (Token expires: {(futureExpiry ? "Future" : "Past")})");

                return user;
            }
            catch (Exception ex)
            {
                _output.WriteLine($"❌ Error creating test user {email}: {ex.Message}");
                throw;
            }
        }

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