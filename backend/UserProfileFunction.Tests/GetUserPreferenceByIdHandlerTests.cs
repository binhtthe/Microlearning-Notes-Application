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

public class GetUserPreferenceByIdHandlerTests
{
    private readonly Mock<IUserPreferenceService> _mockUserPreferenceService;
    private readonly GetUserPreferenceByIdHandler _handler;

    public GetUserPreferenceByIdHandlerTests()
    {
        _mockUserPreferenceService = new Mock<IUserPreferenceService>();
        _handler = new GetUserPreferenceByIdHandler(_mockUserPreferenceService.Object);
    }

    [Fact]
    public async Task GetUserPreferenceById_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var userId = "test-user-123";
        var userPreference = new UserPreferenceResponse
        {
            UserId = userId,
            Theme = "light",
            NotificationSettings = "email, push",
            OptimalStudyTimes = 3,
            ReviewDifficulty = "hard",
            DailyReviewGoal = 20,
            LearningStyle = "visual",
            ReviewMode = "spaced",
            AutoExtractAtoms = true,
            UpdatedAt = DateTime.UtcNow
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
        };

        _mockUserPreferenceService.Setup(x => x.GetUserPreferenceByIdAsync(userId))
            .ReturnsAsync(userPreference);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<UserPreferenceResponse>(response.Body, options);
        Assert.Equal(userId, responseBody?.UserId);
        Assert.Equal("light", responseBody?.Theme);
        Assert.Equal("email, push", responseBody?.NotificationSettings);
        Assert.Equal(3, responseBody?.OptimalStudyTimes);
        Assert.Equal("hard", responseBody?.ReviewDifficulty);
        Assert.Equal(20, responseBody?.DailyReviewGoal);
    }

    [Fact]
    public async Task GetUserPreferenceById_MissingUserId_ReturnsBadRequest()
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
        Assert.Contains("User ID is missing", response.Body);
    }

    [Fact]
    public async Task GetUserPreferenceById_UserNotFound_ReturnsNotFound()
    {
        // Arrange
        var userId = "non-existent-user";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
        };

        _mockUserPreferenceService.Setup(x => x.GetUserPreferenceByIdAsync(userId))
            .ReturnsAsync((UserPreferenceResponse)null);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(404, response.StatusCode);
        Assert.Contains("User preferences not found for this user", response.Body);
    }
} 