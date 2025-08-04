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

public class UpdateUserHandlerTests
{
    private readonly Mock<IUserService> _mockUserService;
    private readonly Mock<IUserProfileService> _mockUserProfileService;
    private readonly UpdateUserHandler _handler;

    public UpdateUserHandlerTests()
    {
        _mockUserService = new Mock<IUserService>();
        _mockUserProfileService = new Mock<IUserProfileService>();
        _handler = new UpdateUserHandler(_mockUserService.Object, _mockUserProfileService.Object);
    }

    [Fact]
    public async Task UpdateUserProfile_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var userId = "test-user-123";
        var existingUser = new User
        {
            UserId = userId,
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            CreatedAt = DateTime.UtcNow.AddDays(-1),
            LastLogin = DateTime.UtcNow,
            IsVerified = true,
            SubscriptionTier = "free",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
        };

        var existingProfile = new UserProfile
        {
            UserId = userId,
            Avatar = "old-avatar.jpg",
            Timezone = "UTC",
            Language = "en-US",
            Bio = "Old bio",
            UpdatedAt = DateTime.UtcNow.AddDays(-1)
        };

        var updateRequest = new UpdateUserWithProfileRequest
        {
            User = new UpdateUserRequest
            {
                FirstName = "Huy",
                LastName = "Nguyen",
                Email = "johnny@example.com"
            },
            Profile = new UpdateUserProfileRequest
            {
                Avatar = "new-avatar.jpg",
                Bio = "New bio",
                Timezone = "EST",
                Language = "fr-FR"
            }
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
            Body = JsonSerializer.Serialize(updateRequest)
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync(existingUser);

        _mockUserProfileService.Setup(x => x.GetByUserIdAsync(userId))
            .ReturnsAsync(existingProfile);

        _mockUserService.Setup(x => x.UpdateAsync(It.IsAny<User>(), userId))
            .ReturnsAsync((User u, string id) => u);

        _mockUserProfileService.Setup(x => x.UpdateAsync(It.IsAny<UserProfile>(), userId))
            .ReturnsAsync((UserProfile p, string id) => p);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal("User updated successfully", responseBody?.Message);
        Assert.Equal("Johnny", responseBody?.Data?.FirstName);
        Assert.Equal("new-avatar.jpg", responseBody?.Data?.Avatar);
        Assert.Equal("New bio", responseBody?.Data?.Bio);
        Assert.Equal("EST", responseBody?.Data?.Timezone);
        Assert.Equal("fr-FR", responseBody?.Data?.Language);
    }

    [Fact]
    public async Task UpdateUserProfile_UserNotFound_ReturnsNotFound()
    {
        // Arrange
        var userId = "non-existent-user";
        var updateRequest = new UpdateUserWithProfileRequest
        {
            User = new UpdateUserRequest(),
            Profile = new UpdateUserProfileRequest()
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
            Body = JsonSerializer.Serialize(updateRequest)
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync((User)null);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(404, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<object>(response.Body);
        Assert.Contains($"User with ID {userId} not found", response.Body);
    }

    [Fact]
    public async Task UpdateUserProfile_InvalidRequest_ReturnsBadRequest()
    {
        // Arrange
        var userId = "test-user-123";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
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
    public async Task UpdateUserProfile_MissingUserId_ReturnsBadRequest()
    {
        // Arrange
        var updateRequest = new UpdateUserWithProfileRequest
        {
            User = new UpdateUserRequest(),
            Profile = new UpdateUserProfileRequest()
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string>(),
            Body = JsonSerializer.Serialize(updateRequest)
        };

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<object>(response.Body);
        Assert.Contains("User ID is required", response.Body);
    }

    [Fact]
    public async Task UpdateUserProfile_OnlyUserData_UpdatesUserOnly()
    {
        // Arrange
        var userId = "test-user-123";
        var existingUser = new User
        {
            UserId = userId,
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            CreatedAt = DateTime.UtcNow.AddDays(-1),
            LastLogin = DateTime.UtcNow,
            IsVerified = true,
            SubscriptionTier = "free",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
        };

        var existingProfile = new UserProfile
        {
            UserId = userId,
            Avatar = "old-avatar.jpg",
            Timezone = "UTC",
            Language = "en-US",
            Bio = "Old bio",
            UpdatedAt = DateTime.UtcNow.AddDays(-1)
        };

        var updateRequest = new UpdateUserWithProfileRequest
        {
            User = new UpdateUserRequest
            {
                FirstName = "Johnny",
                LastName = "Doe",
                Email = "johnny@example.com"
            },
            Profile = null
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
            Body = JsonSerializer.Serialize(updateRequest)
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync(existingUser);

        _mockUserProfileService.Setup(x => x.GetByUserIdAsync(userId))
            .ReturnsAsync(existingProfile);

        _mockUserService.Setup(x => x.UpdateAsync(It.IsAny<User>(), userId))
            .ReturnsAsync((User u, string id) => u);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal("Johnny", responseBody?.Data?.FirstName);
        Assert.Equal(string.Empty, responseBody?.Data?.Avatar); // Profile data not provided, so defaults to empty
        Assert.Equal(string.Empty, responseBody?.Data?.Bio);
    }

    [Fact]
    public async Task UpdateUserProfile_OnlyProfileData_UpdatesProfileOnly()
    {
        // Arrange
        var userId = "test-user-123";

        var existingProfile = new UserProfile
        {
            UserId = userId,
            Avatar = "old-avatar.jpg",
            Timezone = "UTC",
            Language = "en-US",
            Bio = "Old bio",
            UpdatedAt = DateTime.UtcNow.AddDays(-1)
        };

        var existingUser = new User
        {
            UserId = userId,
            Email = "test@example.com",
            FirstName = "John",
            LastName = "Doe",
            CreatedAt = DateTime.UtcNow.AddDays(-1),
            LastLogin = DateTime.UtcNow,
            IsVerified = true,
            SubscriptionTier = "free",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(1),
            Profile = existingProfile // Set the profile
        };

        var updateRequest = new UpdateUserWithProfileRequest
        {
            User = null,
            Profile = new UpdateUserProfileRequest
            {
                Avatar = "new-avatar.jpg",
                Bio = "New bio",
                Timezone = "EST",
                Language = "fr-FR"
            }
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
            Body = JsonSerializer.Serialize(updateRequest)
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync(existingUser);

        _mockUserService.Setup(x => x.UpdateAsync(It.IsAny<User>(), userId))
            .ReturnsAsync((User u, string id) => u);

        _mockUserProfileService.Setup(x => x.GetByUserIdAsync(userId))
            .ReturnsAsync(existingProfile);

        _mockUserProfileService.Setup(x => x.UpdateAsync(It.IsAny<UserProfile>(), userId))
            .ReturnsAsync((UserProfile p, string id) => p);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal("John", responseBody?.Data?.FirstName); // User data should remain unchanged
        Assert.Equal("new-avatar.jpg", responseBody?.Data?.Avatar);
        Assert.Equal("New bio", responseBody?.Data?.Bio);
        Assert.Equal("EST", responseBody?.Data?.Timezone);
        Assert.Equal("fr-FR", responseBody?.Data?.Language);
    }
} 