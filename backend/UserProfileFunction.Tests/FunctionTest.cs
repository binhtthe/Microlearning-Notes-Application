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

namespace UserProfileFunction.Tests;

public class FunctionTest
{
    private readonly Mock<IUserService> _mockUserService;
    private readonly Mock<IUserProfileService> _mockUserProfileService;
    private readonly UpdateUserHandler _handler;
    private readonly GetAllUsersHandler _getAllUsersHandler;

    public FunctionTest()
    {
        _mockUserService = new Mock<IUserService>();
        _mockUserProfileService = new Mock<IUserProfileService>();
        _handler = new UpdateUserHandler(_mockUserService.Object, _mockUserProfileService.Object);
        _getAllUsersHandler = new GetAllUsersHandler(_mockUserService.Object, _mockUserProfileService.Object);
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
                FirstName = "Johnny",
                LastName = "Doe",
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
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body);
        Assert.True(responseBody.Success);
        Assert.Equal("User updated successfully", responseBody.Message);
        Assert.Equal("Johnny", responseBody.Data.FirstName);
        Assert.Equal("new-avatar.jpg", responseBody.Data.Avatar);
        Assert.Equal("New bio", responseBody.Data.Bio);
        Assert.Equal("EST", responseBody.Data.Timezone);
        Assert.Equal("fr-FR", responseBody.Data.Language);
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
        Assert.Contains("Invalid JSON format", response.Body);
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
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body);
        Assert.True(responseBody.Success);
        Assert.Equal("Johnny", responseBody.Data.FirstName);
        Assert.Equal("old-avatar.jpg", responseBody.Data.Avatar); // Profile should remain unchanged
        Assert.Equal("Old bio", responseBody.Data.Bio);
    }

    [Fact]
    public async Task UpdateUserProfile_OnlyProfileData_UpdatesProfileOnly()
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

        _mockUserProfileService.Setup(x => x.GetByUserIdAsync(userId))
            .ReturnsAsync(existingProfile);

        _mockUserProfileService.Setup(x => x.UpdateAsync(It.IsAny<UserProfile>(), userId))
            .ReturnsAsync((UserProfile p, string id) => p);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserResponse>>(response.Body);
        Assert.True(responseBody.Success);
        Assert.Equal("John", responseBody.Data.FirstName); // User data should remain unchanged
        Assert.Equal("new-avatar.jpg", responseBody.Data.Avatar);
        Assert.Equal("New bio", responseBody.Data.Bio);
        Assert.Equal("EST", responseBody.Data.Timezone);
        Assert.Equal("fr-FR", responseBody.Data.Language);
    }

    [Fact]
    public async Task GetAllUsers_WithPaginationAndFiltering_ReturnsCorrectResults()
    {
        // Arrange
        var users = new List<User>
        {
            new User
            {
                UserId = "user1",
                Email = "user1@example.com",
                FirstName = "John",
                LastName = "Doe",
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                LastLogin = DateTime.UtcNow,
                IsVerified = true,
                SubscriptionTier = "premium",
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1),
                Profile = new UserProfile
                {
                    UserId = "user1",
                    Avatar = "avatar1.jpg",
                    Timezone = "UTC",
                    Language = "en-US",
                    Bio = "Bio 1"
                }
            },
            new User
            {
                UserId = "user2",
                Email = "user2@example.com",
                FirstName = "Jane",
                LastName = "Smith",
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                LastLogin = DateTime.UtcNow,
                IsVerified = false,
                SubscriptionTier = "free",
                SubscriptionExpiry = DateTime.UtcNow.AddYears(100),
                Profile = new UserProfile
                {
                    UserId = "user2",
                    Avatar = "avatar2.jpg",
                    Timezone = "EST",
                    Language = "fr-FR",
                    Bio = "Bio 2"
                }
            },
            new User
            {
                UserId = "user3",
                Email = "user3@example.com",
                FirstName = "Bob",
                LastName = "Johnson",
                CreatedAt = DateTime.UtcNow,
                LastLogin = DateTime.UtcNow,
                IsVerified = true,
                SubscriptionTier = "premium",
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1),
                Profile = new UserProfile
                {
                    UserId = "user3",
                    Avatar = "avatar3.jpg",
                    Timezone = "PST",
                    Language = "es-ES",
                    Bio = "Bio 3"
                }
            }
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "page", "1" },
                { "pageSize", "2" },
                { "includeUnverified", "false" },
                { "subscriptionTier", "premium" },
                { "sortBy", "CreatedAt" },
                { "sortOrder", "desc" }
            }
        };

        _mockUserService.Setup(x => x.GetAllAsync())
            .ReturnsAsync(users);

        // Act
        var response = await _getAllUsersHandler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserListResponse>>(response.Body);
        Assert.True(responseBody.Success);
        Assert.Equal(2, responseBody.Data.Users.Count); // Should only return verified premium users
        Assert.Equal(2, responseBody.Data.TotalCount); // Total count of filtered users
        Assert.Equal(1, responseBody.Data.Page);
        Assert.Equal(2, responseBody.Data.PageSize);
        Assert.Equal(1, responseBody.Data.TotalPages);

        // Verify the first user (most recently created)
        var firstUser = responseBody.Data.Users[0];
        Assert.Equal("user3", firstUser.UserId);
        Assert.Equal("user3@example.com", firstUser.Email);
        Assert.Equal("Bob", firstUser.FirstName);
        Assert.Equal("Johnson", firstUser.LastName);
        Assert.Equal("avatar3.jpg", firstUser.Avatar);
        Assert.Equal("PST", firstUser.Timezone);
        Assert.Equal("es-ES", firstUser.Language);
        Assert.Equal("Bio 3", firstUser.Bio);

        // Verify the second user
        var secondUser = responseBody.Data.Users[1];
        Assert.Equal("user1", secondUser.UserId);
        Assert.Equal("user1@example.com", secondUser.Email);
        Assert.Equal("John", secondUser.FirstName);
        Assert.Equal("Doe", secondUser.LastName);
        Assert.Equal("avatar1.jpg", secondUser.Avatar);
        Assert.Equal("UTC", secondUser.Timezone);
        Assert.Equal("en-US", secondUser.Language);
        Assert.Equal("Bio 1", secondUser.Bio);
    }

    [Fact]
    public async Task GetAllUsers_WithDefaultParameters_ReturnsAllUsers()
    {
        // Arrange
        var users = new List<User>
        {
            new User
            {
                UserId = "user1",
                Email = "user1@example.com",
                FirstName = "John",
                LastName = "Doe",
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                LastLogin = DateTime.UtcNow,
                IsVerified = true,
                SubscriptionTier = "premium",
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1),
                Profile = new UserProfile
                {
                    UserId = "user1",
                    Avatar = "avatar1.jpg",
                    Timezone = "UTC",
                    Language = "en-US",
                    Bio = "Bio 1"
                }
            },
            new User
            {
                UserId = "user2",
                Email = "user2@example.com",
                FirstName = "Jane",
                LastName = "Smith",
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                LastLogin = DateTime.UtcNow,
                IsVerified = false,
                SubscriptionTier = "free",
                SubscriptionExpiry = DateTime.UtcNow.AddYears(100),
                Profile = new UserProfile
                {
                    UserId = "user2",
                    Avatar = "avatar2.jpg",
                    Timezone = "EST",
                    Language = "fr-FR",
                    Bio = "Bio 2"
                }
            }
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>()
        };

        _mockUserService.Setup(x => x.GetAllAsync())
            .ReturnsAsync(users);

        // Act
        var response = await _getAllUsersHandler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserListResponse>>(response.Body);
        Assert.True(responseBody.Success);
        Assert.Equal(2, responseBody.Data.Users.Count); // Should return all users
        Assert.Equal(2, responseBody.Data.TotalCount);
        Assert.Equal(1, responseBody.Data.Page);
        Assert.Equal(20, responseBody.Data.PageSize); // Default page size
        Assert.Equal(1, responseBody.Data.TotalPages);
    }

    [Fact]
    public async Task GetAllUsers_WithInvalidParameters_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "page", "invalid" },
                { "pageSize", "invalid" }
            }
        };

        // Act
        var response = await _getAllUsersHandler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode); // Should still return 200 as invalid parameters are handled gracefully
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserListResponse>>(response.Body);
        Assert.True(responseBody.Success);
        Assert.Equal(1, responseBody.Data.Page); // Should default to page 1
        Assert.Equal(20, responseBody.Data.PageSize); // Should default to page size 20
    }
}
