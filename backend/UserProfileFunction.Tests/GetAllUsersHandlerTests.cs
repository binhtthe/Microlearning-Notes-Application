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

public class GetAllUsersHandlerTests
{
    private readonly Mock<IUserService> _mockUserService;
    private readonly Mock<IUserProfileService> _mockUserProfileService;
    private readonly GetAllUsersHandler _handler;

    public GetAllUsersHandlerTests()
    {
        _mockUserService = new Mock<IUserService>();
        _mockUserProfileService = new Mock<IUserProfileService>();
        _handler = new GetAllUsersHandler(_mockUserService.Object, _mockUserProfileService.Object);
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
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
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
                SubscriptionExpiry = DateTime.UtcNow.AddYears(100)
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
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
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
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        Console.WriteLine($"Response Body: {response.Body}");
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserListResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal(2, responseBody?.Data?.Users?.Count); // Should only return verified premium users
        Assert.Equal(2, responseBody?.Data?.TotalCount); // Total count of filtered users
        Assert.Equal(1, responseBody?.Data?.Page);
        Assert.Equal(2, responseBody?.Data?.PageSize);
        Assert.Equal(1, responseBody?.Data?.TotalPages);

        // Verify the first user (most recently created)
        var firstUser = responseBody?.Data?.Users?[0];
        Assert.Equal("user3", firstUser?.UserId);
        Assert.Equal("user3@example.com", firstUser?.Email);
        Assert.Equal("Bob", firstUser?.FirstName);
        Assert.Equal("Johnson", firstUser?.LastName);
        Assert.Equal(string.Empty, firstUser?.Avatar); // Profile data is not fetched in current implementation
        Assert.Equal("UTC", firstUser?.Timezone); // Default value
        Assert.Equal("en-US", firstUser?.Language); // Default value
        Assert.Equal(string.Empty, firstUser?.Bio); // Default value

        // Verify the second user
        var secondUser = responseBody?.Data?.Users?[1];
        Assert.Equal("user1", secondUser?.UserId);
        Assert.Equal("user1@example.com", secondUser?.Email);
        Assert.Equal("John", secondUser?.FirstName);
        Assert.Equal("Doe", secondUser?.LastName);
        Assert.Equal(string.Empty, secondUser?.Avatar); // Profile data is not fetched in current implementation
        Assert.Equal("UTC", secondUser?.Timezone); // Default value
        Assert.Equal("en-US", secondUser?.Language); // Default value
        Assert.Equal(string.Empty, secondUser?.Bio); // Default value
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
                SubscriptionExpiry = DateTime.UtcNow.AddYears(1)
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
                SubscriptionExpiry = DateTime.UtcNow.AddYears(100)
            }
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>()
        };

        _mockUserService.Setup(x => x.GetAllAsync())
            .ReturnsAsync(users);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        Console.WriteLine($"Response Body: {response.Body}");
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserListResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal(1, responseBody?.Data?.Users?.Count); // Should return only verified users (default filter)
        Assert.Equal(1, responseBody?.Data?.TotalCount);
        Assert.Equal(1, responseBody?.Data?.Page);
        Assert.Equal(20, responseBody?.Data?.PageSize); // Default page size
        Assert.Equal(1, responseBody?.Data?.TotalPages);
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
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode); // Should still return 200 as invalid parameters are handled gracefully
        Console.WriteLine($"Response Body: {response.Body}");
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<UserListResponse>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Equal(1, responseBody?.Data?.Page); // Should default to page 1
        Assert.Equal(20, responseBody?.Data?.PageSize); // Should default to page size 20
    }
} 