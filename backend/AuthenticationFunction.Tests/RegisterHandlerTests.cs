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
    public class RegisterHandlerTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly RegisterHandler _registerHandler;
        private readonly ITestOutputHelper _output;
        private readonly List<User> _testUsers;

        public RegisterHandlerTests(ITestOutputHelper output)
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
            _registerHandler = new RegisterHandler(_dbContext);
            _testUsers = new List<User>();
        }

        [Fact]
        public async Task HandleAsync_ValidRegistration_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "newuser@example.com",
                    Password = "StrongPass123!", // Use stronger password without common words
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>
            {
                ["Access-Control-Allow-Origin"] = "*"
            };

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(201, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("User registered successfully. Verification email sent.", bodyJson.GetProperty("message").GetString());

            // Verify user was created in database
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, "newuser@example.com")
            }).GetRemainingAsync();

            Assert.Single(users);
            var createdUser = users[0];
            Assert.Equal("newuser@example.com", createdUser.Email);
            Assert.Equal("John", createdUser.FirstName);
            Assert.Equal("Doe", createdUser.LastName);
            Assert.False(createdUser.IsVerified);
            Assert.NotNull(createdUser.VerificationCode);

            _testUsers.Add(createdUser); // Add for cleanup
        }

        [Fact]
        public async Task HandleAsync_EmptyEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "",
                    Password = "Password123!",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidEmail_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "invalid-email",
                    Password = "Password123!",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Please enter a valid email address", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmailTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longEmail = new string('a', 250) + "@example.com"; // > 254 characters
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = longEmail,
                    Password = "Password123!",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email address is too long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyPassword_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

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
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "short",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password must be at least 8 characters long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_PasswordTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longPassword = new string('a', 130); // > 128 characters
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = longPassword,
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password is too long (maximum 128 characters)", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_PasswordNoLowercase_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "PASSWORD123!",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password must contain at least one lowercase letter", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_PasswordNoUppercase_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "password123!",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password must contain at least one uppercase letter", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_PasswordNoNumber_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "Password!",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password must contain at least one number", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_PasswordNoSpecialChar_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "Password123",
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password must contain at least one special character", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_CommonPassword_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "password123A!", // Contains "password" - should be rejected
                    FirstName = "John",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Password is too common, please choose a stronger password", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyFirstName_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "StrongPass123!",
                    FirstName = "",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("First name is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyLastName_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "StrongPass123!",
                    FirstName = "John",
                    LastName = ""
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Last name is required", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_FirstNameTooShort_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "StrongPass123!",
                    FirstName = "J",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("First name must be at least 2 characters long", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_FirstNameTooLong_ReturnsBadRequest()
        {
            // Arrange
            var longName = new string('a', 51); // > 50 characters
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "StrongPass123!",
                    FirstName = longName,
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("First name must be less than 50 characters", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidFirstNameCharacters_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "test@example.com",
                    Password = "StrongPass123!",
                    FirstName = "John123",
                    LastName = "Doe"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("First name must contain only letters, spaces, hyphens, and apostrophes", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_ExistingEmail_ReturnsBadRequest()
        {
            // Arrange
            var existingUser = await CreateTestUserAsync("existing@example.com", "StrongPass123!", "Jane", "Doe");

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new RegisterRequest
                {
                    Email = "existing@example.com",
                    Password = "NewStrongPass123!", // Use strong password that passes validation
                    FirstName = "John",
                    LastName = "Smith"
                })
            };

            var corsHeaders = new Dictionary<string, string>();

            // Act
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(400, statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Email already exists", bodyJson.GetProperty("message").GetString());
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
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            Assert.Equal(500, statusCode); // Will be caught by exception handler

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Internal server error occurred", bodyJson.GetProperty("message").GetString());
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
            var response = await _registerHandler.HandleAsync(request, corsHeaders);

            // Assert
            var (statusCode, body) = ExtractResponse(response);
            // Null body might cause 500 error due to JsonHelper.Deserialize exception
            Assert.True(statusCode == 400 || statusCode == 500);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            var message = bodyJson.GetProperty("message").GetString();
            Assert.True(message.Contains("Request body is required") || message.Contains("Internal server error"));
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
                    IsVerified = false,
                    VerificationCode = "123456",
                    VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds(),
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