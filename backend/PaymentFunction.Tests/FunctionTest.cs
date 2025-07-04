using Xunit;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace PaymentFunction.Tests;

public class FunctionTest
{
    [Fact]
    public async Task TestToUpperFunction()
    {
        // Arrange
        var function = new Function();
        var context = new TestLambdaContext();

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = "\"hello world\"",
            Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
            RawPath = "/test", // ? dùng RawPath thay vì Path
            RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
            {
                Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                {
                    Method = "POST" // ? set method ?úng cách
                }
            }
        };

        // Act
        var response = await function.FunctionHandler(request, context);

        // Assert
        Assert.Equal(200, response.StatusCode);
        Assert.Equal("\"HELLO WORLD\"", response.Body);
    }
}
