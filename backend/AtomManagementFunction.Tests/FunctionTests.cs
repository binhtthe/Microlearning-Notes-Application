using Xunit;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using System.Text.Json;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests;

public class FunctionTests
{
    [Fact]
    public async Task TestGetAllAtomsEndpoint()
    {
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/atoms"
                }
            }
        };

        var context = new TestLambdaContext();
        var function = new AtomManagementFunction.Function();

        var response = await function.FunctionHandler(request, context);

        // The scan operation should succeed and return an empty list
        Assert.Equal(200, response.StatusCode);
        Assert.Contains("application/json", response.Headers["Content-Type"]);

        // Verify the response can be deserialized to GetAllAtomsResponse
        var responseBody = JsonSerializer.Deserialize<GetAllAtomsResponse>(response.Body);
        Assert.NotNull(responseBody);
        Assert.NotNull(responseBody.Atoms);
        Assert.Equal(0, responseBody.TotalCount); // Should be empty since no data exists
    }

    [Fact]
    public async Task TestGetAtomsByUserEndpoint_WithoutDynamoDB_ReturnsInternalServerError()
    {
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/atoms/user"
                }
            },
            QueryStringParameters = new Dictionary<string, string>
            {
                ["userId"] = "test-user-123"
            }
        };

        var context = new TestLambdaContext();
        var function = new AtomManagementFunction.Function();

        var response = await function.FunctionHandler(request, context);

        // Since we don't have a real DynamoDB table, we expect a 500 error
        Assert.Equal(500, response.StatusCode);
        Assert.Contains("application/json", response.Headers["Content-Type"]);
        Assert.Contains("Internal server error", response.Body);
    }

    [Fact]
    public async Task TestGetAtomsByUserEndpoint_MissingUserId_ReturnsBadRequest()
    {
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/atoms/user"
                }
            }
            // No QueryStringParameters
        };

        var context = new TestLambdaContext();
        var function = new AtomManagementFunction.Function();

        var response = await function.FunctionHandler(request, context);

        Assert.Equal(400, response.StatusCode);
        Assert.Contains("UserId query parameter is required", response.Body);
    }

    [Fact]
    public async Task TestGetAtomByIdEndpoint_ValidPath_RoutesToCorrectHandler()
    {
        var atomId = "a1b2c3d4-e5f6-7890-abcd-123456789001";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = $"/atoms/{atomId}"
                }
            }
        };

        var context = new TestLambdaContext();
        var function = new AtomManagementFunction.Function();

        var response = await function.FunctionHandler(request, context);

        // Since we don't have a real DynamoDB table, we expect a 404 (atom not found) or 500 (internal error)
        // But we should NOT get a 400 (bad request) which would indicate path extraction failed
        Assert.True(response.StatusCode == 404 || response.StatusCode == 500);
        Assert.DoesNotContain("AtomId path parameter is required", response.Body);
    }

    [Fact]
    public async Task TestGetAtomByIdEndpoint_DifferentAtomIds_ExtractsCorrectly()
    {
        var testCases = new[]
        {
            "a1b2c3d4-e5f6-7890-abcd-123456789001",
            "different-atom-id-12345",
            "12345678-1234-1234-1234-123456789012"
        };

        foreach (var atomId in testCases)
        {
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/atoms/{atomId}"
                    }
                }
            };

            var context = new TestLambdaContext();
            var function = new AtomManagementFunction.Function();

            var response = await function.FunctionHandler(request, context);

            // Verify that the path extraction worked (no 400 error about missing AtomId)
            Assert.True(response.StatusCode == 404 || response.StatusCode == 500,
                $"Expected 404 or 500 for atom ID {atomId}, but got {response.StatusCode}");
            Assert.DoesNotContain("AtomId path parameter is required", response.Body);
        }
    }

    [Fact]
    public async Task TestGetAtomByIdEndpoint_NonExistentAtom_ReturnsNotFound()
    {
        var nonExistentAtomId = "non-existent-atom-id-12345";
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = $"/atoms/{nonExistentAtomId}"
                }
            }
        };

        var context = new TestLambdaContext();
        var function = new AtomManagementFunction.Function();

        var response = await function.FunctionHandler(request, context);

        // Should return 404 for non-existent atom
        Assert.Equal(404, response.StatusCode);
        Assert.Contains("Atom not found", response.Body);
    }

    [Fact]
    public async Task TestUnknownEndpoint_ReturnsNotFound()
    {
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "GET",
                    Path = "/unknown"
                }
            }
        };

        var context = new TestLambdaContext();
        var function = new AtomManagementFunction.Function();

        var response = await function.FunctionHandler(request, context);

        Assert.Equal(404, response.StatusCode);
        Assert.Contains("Endpoint not found", response.Body);
    }
}
