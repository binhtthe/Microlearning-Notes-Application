using Xunit;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System;
using System.Text.Json;
using Moq;
using UserProfileFunction.Services;
using UserProfileFunction.Handlers;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace UserProfileFunction.Tests;

public class CreateUserHandlerTests
{
    private readonly Mock<IUserService> _mockUserService;
    private readonly Mock<IUserProfileService> _mockUserProfileService;
    private readonly CreateUserHandler _handler;

    public CreateUserHandlerTests()
    {
        _mockUserService = new Mock<IUserService>();
        _mockUserProfileService = new Mock<IUserProfileService>();
        _handler = new CreateUserHandler(_mockUserService.Object, _mockUserProfileService.Object);
    }

    [Fact]
    public async Task CreateUser_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var createRequest = new CreateUserWithProfileRequest
        {
            User = new CreateUserRequest
            {
                Email = "newuser@example.com",
                FirstName = "New",
                LastName = "User",
                IsVerified = true,
                SubscriptionTier = "premium",
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
            },
            Profile = new CreateUserProfileRequest
            {
                Avatar = "new-avatar.jpg",
                Bio = "New user bio",
                Timezone = "PST",
                Language = "es-ES"
            }
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonSerializer.Serialize(createRequest)
        };

        var createdUser = new User
        {
            UserId = "new-user-123",
            Email = "newuser@example.com",
            FirstName = "New",
            LastName = "User",
            CreatedAt = DateTime.UtcNow,
            LastLogin = DateTime.UtcNow,
            IsVerified = true,
            SubscriptionTier = "premium",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
        };

        var createdProfile = new UserProfile
        {
            UserId = "new-user-123",
            Avatar = "new-avatar.jpg",
            Timezone = "PST",
            Language = "es-ES",
            Bio = "New user bio",
            UpdatedAt = DateTime.UtcNow
        };

        _mockUserService.Setup(x => x.CreateAsync(It.IsAny<User>()))
            .ReturnsAsync((User u) => 
            {
                u.UserId = createdUser.UserId;
                return createdUser;
            });

        _mockUserProfileService.Setup(x => x.CreateAsync(It.IsAny<UserProfile>()))
            .ReturnsAsync((UserProfile p) => 
            {
                p.UserId = createdProfile.UserId;
                return createdProfile;
            });

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Console.WriteLine($"Response StatusCode: {response.StatusCode}");
        Assert.Equal(201, response.StatusCode);
        Console.WriteLine($"Response Body: {response.Body}");
        
        // Try deserializing with different options
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body, options);
        Console.WriteLine($"Response Success: {responseBody?.Success}");
        Console.WriteLine($"Response Message: {responseBody?.Message}");
        Console.WriteLine($"Response Data: {responseBody?.Data?.UserId}");
        Assert.True(responseBody?.Success == true);
        Assert.Equal("new-user-123", responseBody.Data.UserId);
        Assert.Equal("newuser@example.com", responseBody.Data.Email);
        Assert.Equal("New", responseBody.Data.FirstName);
        Assert.Equal("User", responseBody.Data.LastName);
        Assert.Equal("new-avatar.jpg", responseBody.Data.Avatar);
        Assert.Equal("PST", responseBody.Data.Timezone);
        Assert.Equal("es-ES", responseBody.Data.Language);
        Assert.Equal("New user bio", responseBody.Data.Bio);
    }

    [Fact]
    public async Task CreateUser_InvalidRequest_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = "invalid json"
        };

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<object>(response.Body);
        Assert.Contains("Invalid user data", response.Body);
    }

    [Fact]
    public async Task CreateUser_OnlyUserData_ReturnsSuccess()
    {
        // Arrange
        var createRequest = new CreateUserWithProfileRequest
        {
            User = new CreateUserRequest
            {
                Email = "useronly@example.com",
                FirstName = "User",
                LastName = "Only",
                IsVerified = false,
                SubscriptionTier = "free"
            },
            Profile = null
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonSerializer.Serialize(createRequest)
        };

        var createdUser = new User
        {
            UserId = "user-only-123",
            Email = "useronly@example.com",
            FirstName = "User",
            LastName = "Only",
            CreatedAt = DateTime.UtcNow,
            LastLogin = DateTime.UtcNow,
            IsVerified = false,
            SubscriptionTier = "free",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(100)
        };

        var createdProfile = new UserProfile
        {
            UserId = "user-only-123",
            Avatar = string.Empty,
            Timezone = "UTC",
            Language = "en-US",
            Bio = string.Empty,
            UpdatedAt = DateTime.UtcNow
        };

        _mockUserService.Setup(x => x.CreateAsync(It.IsAny<User>()))
            .ReturnsAsync((User u) => 
            {
                u.UserId = createdUser.UserId;
                return createdUser;
            });

        _mockUserProfileService.Setup(x => x.CreateAsync(It.IsAny<UserProfile>()))
            .ReturnsAsync((UserProfile p) => 
            {
                p.UserId = createdProfile.UserId;
                return createdProfile;
            });

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(201, response.StatusCode);
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal("user-only-123", responseBody?.Data?.UserId);
        Assert.Equal("useronly@example.com", responseBody?.Data?.Email);
        Assert.Equal("User", responseBody?.Data?.FirstName);
        Assert.Equal("Only", responseBody?.Data?.LastName);
        Assert.Equal(string.Empty, responseBody?.Data?.Avatar);
        Assert.Equal("UTC", responseBody?.Data?.Timezone);
        Assert.Equal("en-US", responseBody?.Data?.Language);
        Assert.Equal(string.Empty, responseBody?.Data?.Bio);
    }
} 