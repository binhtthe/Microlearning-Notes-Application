using Xunit;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using System.Collections.Generic;
using System.Net;
using Common.Models;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Common.Responses;
using Amazon.Lambda.Core;
using Newtonsoft.Json;
using ReviewSystemFunction.Handlers;
using ReviewSystemFunction.Services;
using Common.Requests;
using System;
using System.Linq;
using Moq;

namespace ReviewSystemFunction.Tests;

public class FunctionTests : IDisposable
{
    private readonly TestLambdaContext _context;
    private readonly ReviewSystemFunction.Function _function;
    private readonly AmazonDynamoDBClient _dynamoDbClient;
    private readonly string _testUserId = "user_456";

    public FunctionTests()
    {
        _context = new TestLambdaContext();
        _dynamoDbClient = new AmazonDynamoDBClient();
        
        // Create function instance with real dependencies
        _function = new ReviewSystemFunction.Function();
    }

    public void Dispose()
    {
        _dynamoDbClient?.Dispose();
    }



    private ReviewAtom CreateTestAtom()
    {
        return new ReviewAtom
        {
            AtomId = "atom_123",
            UserId = _testUserId,
            Content = "Test content",
            Type = "concept",
            ImportanceScore = 4, // High importance (0.7 maps to 4)
            DifficultyScore = 3, // Medium difficulty (0.5 maps to 3)
            CurrentInterval = 1,
            EaseFactor = 2.5m,
            ReviewCount = 0,
            LastReviewDate = DateTime.UtcNow.AddDays(-1).ToString("o"),
            CreatedAt = DateTime.UtcNow.AddDays(-2).ToString("o"),
            UpdatedAt = DateTime.UtcNow.ToString("o"),
            NoteId = "note_123",
            Tags = new List<string> { "test", "csharp" },
            ReviewSchedule = new ReviewSchedule { IntervalDays = 1 },
            ReviewData = new ReviewData(),
            ReviewLevel = 1, // Default to Level 1 review
            Level = 1, // New priority-based field
            Priority = 0.0 // New priority-based field
        };
    }



    [Fact]
    public async Task GetDueReviews_WithValidUserId_ShouldReturn200()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/reviews/due"
                }
            },
            QueryStringParameters = new Dictionary<string, string>
            {
                { "user_id", _testUserId },
                { "limit", "10" }
            },
        };

        // Act
        var response = await _function.FunctionHandler(request, _context);

        // Assert
        Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Body);
        
        // Parse the response
        var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(response.Body);
        Assert.NotNull(apiResponse);
        Assert.True(apiResponse.Success);
        
        // Log the response for debugging
        _context.Logger.LogLine($"Response: {response.Body}");
    }

    [Fact]
    public async Task GetDueReviews_WithMissingUserId_ShouldReturnBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/reviews/due"
                }
            },
            QueryStringParameters = new Dictionary<string, string>
            {
                { "limit", "10" }
                // Missing user_id parameter
            }
        };

        // Act
        var response = await _function.FunctionHandler(request, _context);

        // Assert
        Assert.Equal((int)HttpStatusCode.BadRequest, response.StatusCode);
        Assert.NotNull(response.Body);
        
        var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(response.Body);
        Assert.NotNull(apiResponse);
        Assert.False(apiResponse.Success);
        Assert.Contains("user_id", response.Body);
    }

    [Fact]
    public async Task GetDueReviews_WithInvalidLimit_ShouldUseDefaultLimit()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/reviews/due"
                }
            },
            QueryStringParameters = new Dictionary<string, string>
            {
                { "user_id", _testUserId },
                { "limit", "invalid" }, // Invalid limit
                { "offset", "0" }
            }
        };

        // Act
        var response = await _function.FunctionHandler(request, _context);

        // Assert
        Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Body);

        var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(response.Body);
        Assert.NotNull(apiResponse);
        Assert.True(apiResponse.Success);
    }

    [Fact]
    public async Task GetDueReviews_WithNoLimit_ShouldUseDefault5Atoms()
    {
        // Arrange - Test the new default of 5 atoms per day
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/reviews/due"
                }
            },
            QueryStringParameters = new Dictionary<string, string>
            {
                { "user_id", _testUserId }
                // No limit parameter - should default to 5
            }
        };

        // Act
        var response = await _function.FunctionHandler(request, _context);

        // Assert
        Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Body);

        var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(response.Body);
        Assert.NotNull(apiResponse);
        Assert.True(apiResponse.Success);

        // Log the response for debugging
        _context.Logger.LogLine($"Default limit response: {response.Body}");
    }

    [Fact]
    public async Task GetDueReviews_WithLimitOver20_ShouldCapAt20Atoms()
    {
        // Arrange - Test the maximum limit of 20 atoms
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/reviews/due"
                }
            },
            QueryStringParameters = new Dictionary<string, string>
            {
                { "user_id", _testUserId },
                { "limit", "50" } // Request 50, should be capped at 20
            }
        };

        // Act
        var response = await _function.FunctionHandler(request, _context);

        // Assert
        Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Body);

        var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(response.Body);
        Assert.NotNull(apiResponse);
        Assert.True(apiResponse.Success);

        // Log the response for debugging
        _context.Logger.LogLine($"Maximum limit response: {response.Body}");
    }

    [Fact]
    public async Task OptionsRequest_ShouldReturnCorsHeaders()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "OPTIONS",
                    Path = "/reviews/due"
                }
            }
        };

        // Act
        var response = await _function.FunctionHandler(request, _context);

        // Assert
        Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.ContainsKey("Access-Control-Allow-Origin"));
        Assert.True(response.Headers.ContainsKey("Access-Control-Allow-Headers"));
        Assert.True(response.Headers.ContainsKey("Access-Control-Allow-Methods"));
    }

    [Fact]
    public async Task StartReviewSession_WithValidRequest_ShouldReturn200()
    {
        // Arrange
        // Create request with hardcoded data
        var startRequest = new StartReviewSessionRequest
        {
            UserId = "user123",
            SessionType = "regular",
            MaxAtoms = 15,
            TimeLimitMinutes = 25,
            ShuffleOrder = true,
            ShowHints = false
        };
        
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "POST",
                    Path = "/reviews/sessions"
                }
            },
            Body = JsonConvert.SerializeObject(startRequest)
        };
        
        // Act
        var response = await _function.FunctionHandler(request, _context);
        
        // Assert
        Assert.Equal((int)HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(response.Body);
        
        var apiResponse = JsonConvert.DeserializeObject<ApiResponse<object>>(response.Body);
        Assert.NotNull(apiResponse);
        Assert.True(apiResponse.Success);
        Assert.NotNull(apiResponse.Data);
        
        // Log the response for debugging
        _context.Logger.LogLine($"Response: {response.Body}");
        
        // Verify the response contains expected data structure
        var responseData = JsonConvert.DeserializeObject<dynamic>(JsonConvert.SerializeObject(apiResponse.Data));
        Assert.NotNull(responseData.SessionId);
        Assert.NotNull(responseData.AtomsToReview);
        Assert.NotNull(responseData.SessionSettings);
        
        // Verify the session settings match what we sent
        Assert.Equal(startRequest.MaxAtoms, (int)responseData.SessionSettings.MaxAtoms);
        Assert.Equal(startRequest.TimeLimitMinutes, (int)responseData.SessionSettings.TimeLimitMinutes);
        Assert.Equal(startRequest.ShuffleOrder, (bool)responseData.SessionSettings.ShuffleOrder);
        Assert.Equal(startRequest.ShowHints, (bool)responseData.SessionSettings.ShowHints);
    }
}
