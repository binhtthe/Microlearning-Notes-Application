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
    public class CheckEmailHandlerTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly CheckEmailHandler _checkEmailHandler;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public CheckEmailHandlerTests(ITestOutputHelper output)
        {
            _output = output;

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
            _checkEmailHandler = new CheckEmailHandler(_dbContext);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_EmailExists_ReturnsEmailExistsResponse()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("existing@example.com", "password123", true);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new CheckEmailRequest
                {
                    Email = "existing@example.com"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            Console.WriteLine($"Request body: {request.Body}");
            Console.WriteLine($"Parsed email: existing@example.com");
            Console.WriteLine($"Checking normalized email: existing@example.com");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.True(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email already exists", bodyJson.GetProperty("message").GetString());

            Console.WriteLine($"Email check result: exists=True, message=Email already exists");
            _output.WriteLine($"✅ Email exists check passed for: {testUser.Email}");
        }

        [Fact]
        public async Task HandleAsync_EmailAvailable_ReturnsEmailAvailableResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new CheckEmailRequest
                {
                    Email = "available@example.com"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            Console.WriteLine($"Request body: {request.Body}");
            Console.WriteLine($"Parsed email: available@example.com");
            Console.WriteLine($"Checking normalized email: available@example.com");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email is available", bodyJson.GetProperty("message").GetString());

            Console.WriteLine($"Email check result: exists=False, message=Email is available");
            _output.WriteLine("✅ Email available check passed");
        }

        [Fact]
        public async Task HandleAsync_EmptyEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new CheckEmailRequest
                {
                    Email = ""
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            Console.WriteLine($"Request body: {request.Body}");
            Console.WriteLine($"Parsed email: ");
            Console.WriteLine("Email is empty or null");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email is required", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Empty email validation passed");
        }

        [Fact]
        public async Task HandleAsync_InvalidEmailFormat_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new CheckEmailRequest
                {
                    Email = "invalid-email"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            Console.WriteLine($"Request body: {request.Body}");
            Console.WriteLine($"Parsed email: invalid-email");
            Console.WriteLine("Invalid email format");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Invalid email format validation passed");
        }

        [Fact]
        public async Task HandleAsync_CaseInsensitiveEmail_ReturnsCorrectResult()
        {
            // Arrange
            var testUser = await CreateTestUserAsync("CaseTest@Example.Com", "password123", true);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new CheckEmailRequest
                {
                    Email = "casetest@EXAMPLE.com" // Different case
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            Console.WriteLine($"Request body: {request.Body}");
            Console.WriteLine($"Parsed email: casetest@EXAMPLE.com");
            Console.WriteLine($"Checking normalized email: casetest@example.com");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(200, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.True(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Email already exists", bodyJson.GetProperty("message").GetString());

            Console.WriteLine($"Email check result: exists=True, message=Email already exists");
            _output.WriteLine($"✅ Case insensitive email check passed");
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
            Console.WriteLine($"Request body: invalid json format");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Invalid request format", bodyJson.GetProperty("message").GetString());

            Console.WriteLine($"JSON parsing error: [Error message would be logged]");
            _output.WriteLine("✅ Invalid JSON body validation passed");
        }

        [Fact]
        public async Task HandleAsync_EmailTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longEmail = new string('a', 250) + "@example.com"; // > 254 characters
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new CheckEmailRequest
                {
                    Email = longEmail
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            Console.WriteLine($"Request body: {request.Body}");
            Console.WriteLine($"Parsed email: {longEmail}");
            Console.WriteLine("Invalid email format");

            var response = await _checkEmailHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.False(bodyJson.GetProperty("exists").GetBoolean());
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());

            _output.WriteLine("✅ Email too long validation passed");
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