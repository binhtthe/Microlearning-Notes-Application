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

public class DeleteUserHandlerTests
{
    private readonly Mock<IUserService> _mockUserService;
    private readonly Mock<IUserProfileService> _mockUserProfileService;
    private readonly DeleteUserHandler _handler;

    public DeleteUserHandlerTests()
    {
        _mockUserService = new Mock<IUserService>();
        _mockUserProfileService = new Mock<IUserProfileService>();
        _handler = new DeleteUserHandler(_mockUserService.Object, _mockUserProfileService.Object);
    }

    [Fact]
    public async Task DeleteUser_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var userId = "user-to-delete";
        var existingUser = new User
        {
            UserId = userId,
            Email = "delete@example.com",
            FirstName = "Delete",
            LastName = "User"
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
        };

        _mockUserService.Setup(x => x.GetByIdAsync(userId))
            .ReturnsAsync(existingUser);

        _mockUserService.Setup(x => x.DeleteUserPreferencesAsync(userId))
            .ReturnsAsync(true);

        _mockUserService.Setup(x => x.DeleteUserContentAsync(userId))
            .ReturnsAsync(true);

        _mockUserProfileService.Setup(x => x.DeleteAsync(userId))
            .ReturnsAsync(true);

        _mockUserService.Setup(x => x.DeleteAsync(userId))
            .ReturnsAsync(true);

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
        
        var responseBody = JsonSerializer.Deserialize<ApiResponse<bool>>(response.Body, options);
        Assert.True(responseBody?.Success == true);
        Assert.Contains("deleted", responseBody?.Message);
    }

    [Fact]
    public async Task DeleteUser_UserNotFound_ReturnsNotFound()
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
    public async Task DeleteUser_MissingUserId_ReturnsBadRequest()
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
} 