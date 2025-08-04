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

public class DeleteUserPreferenceHandlerTests
{
    private readonly Mock<IUserPreferenceService> _mockUserPreferenceService;
    private readonly DeleteUserPreferenceHandler _handler;

    public DeleteUserPreferenceHandlerTests()
    {
        _mockUserPreferenceService = new Mock<IUserPreferenceService>();
        _handler = new DeleteUserPreferenceHandler(_mockUserPreferenceService.Object);
    }

    [Fact]
    public async Task DeleteUserPreference_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var userId = "test-user-123";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            PathParameters = new Dictionary<string, string> { { "userId", userId } }
        };

        _mockUserPreferenceService.Setup(x => x.DeleteUserPreferenceAsync(userId))
            .Returns(Task.CompletedTask);

        // Act
        var response = await _handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        var responseBody = JsonSerializer.Deserialize<object>(response.Body);
        Assert.Contains("User preferences deleted successfully", response.Body);
    }

    [Fact]
    public async Task DeleteUserPreference_MissingUserId_ReturnsBadRequest()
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
} 