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

public class GetTrashAtomsHandlerTests
{
    private readonly Mock<IAtomRepository> _mockAtomRepository;
    private readonly Mock<INoteRepository> _mockNoteRepository;
    private readonly AtomService _atomService;

    public GetTrashAtomsHandlerTests()
    {
        _mockAtomRepository = new Mock<IAtomRepository>();
        _mockNoteRepository = new Mock<INoteRepository>();
        _atomService = new AtomService(_mockAtomRepository.Object, _mockNoteRepository.Object);
    }

    [Fact]
    public async Task GetTrashAtoms_MissingUserId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.GetTrashAtomsRequest
            {
                // UserId is missing
            })
        };

        // Act
        var handler = new GetTrashAtomsHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("userId is required", responseBody?.Message);
    }

    [Fact]
    public async Task GetTrashAtoms_EmptyUserId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.GetTrashAtomsRequest
            {
                UserId = ""
            })
        };

        // Act
        var handler = new GetTrashAtomsHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("userId is required", responseBody?.Message);
    }

    [Fact]
    public async Task GetTrashAtoms_ValidRequest_ReturnsSuccess()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.GetTrashAtomsRequest
            {
                UserId = "test-user-123"
            })
        };

        var trashAtoms = new List<Atom>
        {
            new Atom
            {
                AtomId = "atom-1",
                UserId = "test-user-123",
                Title = "Trash Atom 1",
                Content = "Content 1",
                IsDeleted = true,
                DeletedAt = DateTime.UtcNow
            },
            new Atom
            {
                AtomId = "atom-2",
                UserId = "test-user-123",
                Title = "Trash Atom 2",
                Content = "Content 2",
                IsDeleted = true,
                DeletedAt = DateTime.UtcNow
            }
        };

        _mockAtomRepository.Setup(x => x.GetAllByUserIdAsync("test-user-123"))
            .ReturnsAsync(trashAtoms);

        // Act
        var handler = new GetTrashAtomsHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<GetTrashAtomsResponse>(response.Body);
        Assert.NotNull(responseBody?.Atoms);
        Assert.Equal(2, responseBody.Atoms.Count);
        Assert.Equal("atom-1", responseBody.Atoms[0].AtomId);
        Assert.Equal("atom-2", responseBody.Atoms[1].AtomId);
    }

    [Fact]
    public async Task GetTrashAtoms_EmptyTrash_ReturnsEmptyList()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(new AtomRequests.GetTrashAtomsRequest
            {
                UserId = "test-user-123"
            })
        };

        _mockAtomRepository.Setup(x => x.GetAllByUserIdAsync("test-user-123"))
            .ReturnsAsync(new List<Atom>());

        // Act
        var handler = new GetTrashAtomsHandler(_atomService);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<GetTrashAtomsResponse>(response.Body);
        Assert.NotNull(responseBody?.Atoms);
        Assert.Empty(responseBody.Atoms);
    }

    #region Helper Classes

    private class ErrorResponse
    {
        public string? Message { get; set; }
    }

    private class GetTrashAtomsResponse
    {
        public List<Common.Responses.AtomResponses.AtomResponse>? Atoms { get; set; }
    }

    #endregion
} 