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

public class GetUserByIdHandlerTests
{
    private readonly Mock<IUserService> _mockUserService;
    private readonly Mock<IUserProfileService> _mockUserProfileService;
    private readonly GetUserByIdHandler _handler;

    public GetUserByIdHandlerTests()
    {
        _mockUserService = new Mock<IUserService>();
        _mockUserProfileService = new Mock<IUserProfileService>();
        _handler = new GetUserByIdHandler(_mockUserService.Object, _mockUserProfileService.Object);
    }

    [Fact]
    public async Task GetUserById_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var userId = "test-user-123";
        var existingUser = new User
        {
            UserId = userId,
            Email = "test@example.com",
            FirstName = "Test",
            LastName = "User",
            CreatedAt = DateTime.UtcNow.AddDays(-1),
            LastLogin = DateTime.UtcNow,
            IsVerified = true,
            SubscriptionTier = "premium",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
        };

        var existingProfile = new UserProfile
        {
            UserId = userId,
            Avatar = "test-avatar.jpg",
            Timezone = "UTC",
            Language = "en-US",
            Bio = "Test user bio"
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync(existingUser);

        _mockUserProfileService.Setup(x => x.GetByUserIdAsync(userId))
            .ReturnsAsync(existingProfile);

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
        Assert.Equal(userId, responseBody?.Data?.UserId);
        Assert.Equal("test@example.com", responseBody?.Data?.Email);
        Assert.Equal("Test", responseBody?.Data?.FirstName);
        Assert.Equal("User", responseBody?.Data?.LastName);
        Assert.Equal("test-avatar.jpg", responseBody?.Data?.Avatar);
        Assert.Equal("UTC", responseBody?.Data?.Timezone);
        Assert.Equal("en-US", responseBody?.Data?.Language);
        Assert.Equal("Test user bio", responseBody?.Data?.Bio);
    }

    [Fact]
    public async Task GetUserById_UserNotFound_ReturnsNotFound()
    {
        // Arrange
        var userId = "non-existent-user";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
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
    public async Task GetUserById_MissingUserId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string>()
        };

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<object>(response.Body);
        Assert.Contains("User ID is required", response.Body);
    }

    [Fact]
    public async Task GetUserById_UserWithoutProfile_CreatesDefaultProfile()
    {
        // Arrange
        var userId = "user-no-profile";
        var existingUser = new User
        {
            UserId = userId,
            Email = "noprofile@example.com",
            FirstName = "No",
            LastName = "Profile",
            CreatedAt = DateTime.UtcNow.AddDays(-1),
            LastLogin = DateTime.UtcNow,
            IsVerified = true,
            SubscriptionTier = "free",
            SubscriptionExpiry = DateTime.UtcNow.AddYears(100)
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync(existingUser);

        _mockUserProfileService.Setup(x => x.GetByUserIdAsync(userId))
            .ReturnsAsync((UserProfile)null);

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
        Assert.Equal(userId, responseBody?.Data?.UserId);
        Assert.Equal("noprofile@example.com", responseBody?.Data?.Email);
        Assert.Equal("No", responseBody?.Data?.FirstName);
        Assert.Equal("Profile", responseBody?.Data?.LastName);
        Assert.Equal(string.Empty, responseBody?.Data?.Avatar);
        Assert.Equal("UTC", responseBody?.Data?.Timezone);
        Assert.Equal("en-US", responseBody?.Data?.Language);
        Assert.Equal(string.Empty, responseBody?.Data?.Bio);
    }
} 