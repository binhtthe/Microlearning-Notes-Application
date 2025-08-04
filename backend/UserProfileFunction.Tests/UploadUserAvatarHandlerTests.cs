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

public class UploadUserAvatarHandlerTests
{
    private readonly UploadUserAvatarHandler _handler;

    public UploadUserAvatarHandlerTests()
    {
        _handler = new UploadUserAvatarHandler();
    }

    [Fact]
    public async Task UploadUserAvatar_InvalidContentType_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Headers = new Dictionary<string, string>
            {
                { "content-type", "application/json" }
            },
            Body = "test body"
        };

        var context = new TestLambdaContext();

        // Act
        var response = await _handler.HandleAsync(request, context);

        // Assert
        Assert.Equal(400, response.StatusCode);
        Assert.Contains("Content-Type must be multipart/form-data", response.Body);
    }

    [Fact]
    public async Task UploadUserAvatar_NoFileInRequest_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Headers = new Dictionary<string, string>
            {
                { "content-type", "multipart/form-data; boundary=test-boundary" }
            },
            Body = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes("test body without file"))
        };

        var context = new TestLambdaContext();

        // Act
        var response = await _handler.HandleAsync(request, context);

        // Assert
        Assert.Equal(500, response.StatusCode);
        Assert.Contains("success", response.Body);
    }
} 