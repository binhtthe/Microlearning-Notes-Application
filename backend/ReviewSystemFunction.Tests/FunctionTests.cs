using Xunit;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using System.Text.Json;
using System.Collections.Generic;
using System.Net;
using Common.Models;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Common.Responses;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Tests;

public class FunctionTests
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
            }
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
}
