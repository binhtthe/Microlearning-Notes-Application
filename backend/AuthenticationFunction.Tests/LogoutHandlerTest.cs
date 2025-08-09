using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using AuthenticationFunction.Handlers;
using Common.Helpers;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace AuthenticationFunction.Tests
{
    public class LogoutHandlerTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly LogoutHandler _logoutHandler;
        private readonly string _jwtSecret;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public LogoutHandlerTests(ITestOutputHelper output)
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
            _logoutHandler = new LogoutHandler(_dbContext, _jwtSecret);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_ValidToken_ReturnsSuccessResponse()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("logout@example.com", "password123", true);

            // Set refresh token for user
            testUser.RefreshToken = "test-refresh-token";
            testUser.RefreshTokenExpiry = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds();
            await _dbContext.SaveAsync(testUser);

            var token = GenerateValidJwtToken(testUser.UserId, testUser.Email, testUser.FirstName, testUser.LastName, testUser.Role);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Headers = new Dictionary<string, string>
                {
                    ["Authorization"] = $"Bearer {token}"
                }
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            // Debug: Log all headers
            foreach (var header in request.Headers)
            {
                Console.WriteLine($"Header: {header.Key} = {header.Value}");
            }

            var response = await _logoutHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Logout successful.", bodyJson.GetProperty("message").GetString());

            // Verify refresh token was cleared in database
            var updatedUser = await _dbContext.LoadAsync<User>(testUser.UserId);
            Assert.Null(updatedUser.RefreshToken);
            Assert.Equal(0, updatedUser.RefreshTokenExpiry);

            // Debug: Log claims for debugging
            var principal = JwtHelper.ValidateToken(token, _jwtSecret);
            if (principal != null)
            {
                foreach (var claim in principal.Claims)
                {
                    Console.WriteLine($"Claim: {claim.Type} = {claim.Value}");
                }
            }

            _output.WriteLine($"✅ User logged out successfully: {updatedUser.Email}");
        }

        [Fact]
        public async Task HandleAsync_MissingAuthorizationHeader_ReturnsUnauthorized()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Headers = new Dictionary<string, string>()
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            // Debug: Log all headers
            foreach (var header in request.Headers)
            {
                Console.WriteLine($"Header: {header.Key} = {header.Value}");
            }

            var response = await _logoutHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(401, statusCode);

            // The response body is a JSON string literal, so we need to deserialize it as string
            var message = JsonSerializer.Deserialize<string>(body);
            Assert.Equal("Missing Authorization header.", message);
        }

        [Fact]
        public async Task HandleAsync_InvalidToken_ReturnsUnauthorized()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Headers = new Dictionary<string, string>
                {
                    ["Authorization"] = "Bearer invalid-token"
                }
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            // Debug: Log all headers
            foreach (var header in request.Headers)
            {
                Console.WriteLine($"Header: {header.Key} = {header.Value}");
            }

            var response = await _logoutHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(401, statusCode);

            // The response body is a JSON string literal, so we need to deserialize it as string
            var message = JsonSerializer.Deserialize<string>(body);
            Assert.Equal("Invalid token.", message);
        }

        [Fact]
        public async Task HandleAsync_UserNotFound_ReturnsNotFound()
        {
            // Arrange
            var nonExistentUserId = Guid.NewGuid().ToString();
            var token = GenerateValidJwtToken(nonExistentUserId, "test@example.com", "Test", "User", "User");

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Headers = new Dictionary<string, string>
                {
                    ["Authorization"] = $"Bearer {token}"
                }
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            // Debug: Log all headers
            foreach (var header in request.Headers)
            {
                Console.WriteLine($"Header: {header.Key} = {header.Value}");
            }

            var response = await _logoutHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(404, statusCode);

            // The response body is a JSON string literal, so we need to deserialize it as string
            var message = JsonSerializer.Deserialize<string>(body);
            Assert.Equal("User not found.", message);
        }

        [Fact]
        public async Task HandleAsync_LowercaseAuthorizationHeader_ReturnsSuccess()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("lowercase@example.com", "password123", true);

            testUser.RefreshToken = "test-refresh-token";
            testUser.RefreshTokenExpiry = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds();
            await _dbContext.SaveAsync(testUser);

            var token = GenerateValidJwtToken(testUser.UserId, testUser.Email, testUser.FirstName, testUser.LastName, testUser.Role);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Headers = new Dictionary<string, string>
                {
                    ["authorization"] = $"Bearer {token}" // lowercase header
                }
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            // Debug: Log all headers
            foreach (var header in request.Headers)
            {
                Console.WriteLine($"Header: {header.Key} = {header.Value}");
            }

            var response = await _logoutHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Logout successful.", bodyJson.GetProperty("message").GetString());

            _output.WriteLine($"✅ User logged out successfully with lowercase header: {testUser.Email}");
        }

        // Helper method để generate valid JWT token
        private string GenerateValidJwtToken(string userId, string email, string firstName, string lastName, string role)
        {
            return JwtHelper.GenerateToken(
                userId: userId,
                email: email,
                firstName: firstName,
                lastName: lastName,
                role: role,
                secret: _jwtSecret,
                expiryMinutes: 60
            );
        }

        // Helper method để extract response data
        private (int statusCode, string body) ExtractResponse(object response)
        {
            if (response is APIGatewayHttpApiV2ProxyResponse apiResponse)
            {
                return (apiResponse.StatusCode, apiResponse.Body);
            }

            // Fallback for other response types
            var responseType = response.GetType();
            var statusCodeProperty = responseType.GetProperty("statusCode") ?? responseType.GetProperty("StatusCode");
            var bodyProperty = responseType.GetProperty("body") ?? responseType.GetProperty("Body");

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
                    CreatedAt = DateTime.UtcNow,
                    RefreshToken = null,
                    RefreshTokenExpiry = 0,
                    LastLogin = DateTime.UtcNow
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