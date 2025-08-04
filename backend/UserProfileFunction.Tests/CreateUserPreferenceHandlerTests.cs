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

public class CreateUserPreferenceHandlerTests
{
    private readonly Mock<IUserPreferenceService> _mockUserPreferenceService;
    private readonly CreateUserPreferenceHandler _handler;

    public CreateUserPreferenceHandlerTests()
    {
        _mockUserPreferenceService = new Mock<IUserPreferenceService>();
        _handler = new CreateUserPreferenceHandler(_mockUserPreferenceService.Object);
    }

    [Fact]
    public async Task CreateUserPreference_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var userId = "test-user-123";
        var createRequest = new CreateUserPreferenceRequest
        {
            Theme = "dark",
            NotificationSettings = "email, push",
            OptimalStudyTimes = 3,
            ReviewDifficulty = "hard",
            DailyReviewGoal = 20,
            LearningStyle = "visual",
            ReviewMode = "spaced",
            AutoExtractAtoms = true
        };

        var createdPreference = new UserPreferenceResponse
        {
            UserId = userId,
            Theme = "dark",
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
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
            Body = JsonSerializer.Serialize(createRequest)
        };

        _mockUserPreferenceService.Setup(x => x.CreateUserPreferenceAsync(userId, It.IsAny<CreateUserPreferenceRequest>()))
            .ReturnsAsync(createdPreference);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(201, response.StatusCode);
        Console.WriteLine($"Response Body: {response.Body}");
        
        var options = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        
        var responseBody = JsonSerializer.Deserialize<UserPreferenceResponse>(response.Body, options);
        Assert.NotNull(responseBody?.UserId);
        Assert.Equal(userId, responseBody?.UserId);
        Assert.Equal("dark", responseBody?.Theme);
        Assert.Equal("email, push", responseBody?.NotificationSettings);
        Assert.Equal(3, responseBody?.OptimalStudyTimes);
        Assert.Equal("hard", responseBody?.ReviewDifficulty);
        Assert.Equal(20, responseBody?.DailyReviewGoal);
    }

    [Fact]
    public async Task CreateUserPreference_MissingUserId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string>(),
            Body = JsonSerializer.Serialize(new CreateUserPreferenceRequest())
        };

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        Assert.Contains("User ID is missing", response.Body);
    }

    [Fact]
    public async Task CreateUserPreference_EmptyBody_ReturnsBadRequest()
    {
        // Arrange
        var userId = "test-user-123";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } },
            Body = ""
        };

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        Assert.Contains("Request body is required", response.Body);
    }
} 