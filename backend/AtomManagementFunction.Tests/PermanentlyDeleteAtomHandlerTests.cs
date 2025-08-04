using Xunit;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Responses;
using System;
using System.Text.Json;
using AtomManagementFunction.Services;
using AtomManagementFunction.Handlers;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;
using Common.Helpers;
using Moq;
using Amazon.DynamoDBv2;
using Common.Repositories;
using Common.Requests;

namespace AtomManagementFunction.Tests;

public class PermanentlyDeleteAtomHandlerTests
{
    private readonly Mock<IAtomRepository> _mockAtomRepository;
    private readonly Mock<INoteRepository> _mockNoteRepository;
    private readonly AtomService _atomService;

    public PermanentlyDeleteAtomHandlerTests()
    {
        _mockAtomRepository = new Mock<IAtomRepository>();
        _mockNoteRepository = new Mock<INoteRepository>();
        _atomService = new AtomService(_mockAtomRepository.Object, _mockNoteRepository.Object);
    }

    [Fact]
    public async Task PermanentlyDeleteAtom_MissingAtomId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
            {
                UserId = "test-user-123"
                // AtomId is missing
            })
        };

        // Act
        var handler = new PermanentlyDeleteAtomHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("AtomId and UserId are required", responseBody?.Message);
    }

    [Fact]
    public async Task PermanentlyDeleteAtom_MissingUserId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
            {
                AtomId = "test-atom-123"
                // UserId is missing
            })
        };

        // Act
        var handler = new PermanentlyDeleteAtomHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("AtomId and UserId are required", responseBody?.Message);
    }

    [Fact]
    public async Task PermanentlyDeleteAtom_AtomNotFound_ReturnsNotFound()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
            {
                AtomId = "test-atom-123",
                UserId = "test-user-123"
            })
        };

        _mockAtomRepository.Setup(x => x.GetByIdAsync("test-atom-123"))
            .ReturnsAsync((Atom)null);

        // Act
        var handler = new PermanentlyDeleteAtomHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(404, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Atom not found", responseBody?.Message);
    }

    [Fact]
    public async Task PermanentlyDeleteAtom_AtomBelongsToDifferentUser_ReturnsForbidden()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
            {
                AtomId = "test-atom-123",
                UserId = "test-user-123"
            })
        };

        var atom = new Atom
        {
            AtomId = "test-atom-123",
            UserId = "different-user-456",
            Title = "Test Atom",
            Content = "Test Content"
        };

        _mockAtomRepository.Setup(x => x.GetByIdAsync("test-atom-123"))
            .ReturnsAsync(atom);

        // Act
        var handler = new PermanentlyDeleteAtomHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(403, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Forbidden: You do not own this atom", responseBody?.Message);
    }

    [Fact]
    public async Task PermanentlyDeleteAtom_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
            {
                AtomId = "test-atom-123",
                UserId = "test-user-123"
            })
        };

        var atom = new Atom
        {
            AtomId = "test-atom-123",
            UserId = "test-user-123",
            Title = "Test Atom",
            Content = "Test Content",
            IsDeleted = true
        };

        _mockAtomRepository.Setup(x => x.GetByIdAsync("test-atom-123"))
            .ReturnsAsync(atom);
        _mockAtomRepository.Setup(x => x.DeleteAsync("test-atom-123"))
            .ReturnsAsync(true);

        // Act
        var handler = new PermanentlyDeleteAtomHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
    }

    [Fact]
    public async Task PermanentlyDeleteAtom_ServiceReturnsFalse_ReturnsNotFound()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
            {
                AtomId = "test-atom-123",
                UserId = "test-user-123"
            })
        };

        var atom = new Atom
        {
            AtomId = "test-atom-123",
            UserId = "test-user-123",
            Title = "Test Atom",
            Content = "Test Content",
            IsDeleted = true
        };

        _mockAtomRepository.Setup(x => x.GetByIdAsync("test-atom-123"))
            .ReturnsAsync(atom);
        _mockAtomRepository.Setup(x => x.DeleteAsync("test-atom-123"))
            .ReturnsAsync(false);

        // Act
        var handler = new PermanentlyDeleteAtomHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(404, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.False(responseBody?.Success);
    }

    #region Helper Classes

    private class ErrorResponse
    {
        public string? Message { get; set; }
    }

    private class SuccessResponse
    {
        public bool Success { get; set; }
    }

    #endregion
} 