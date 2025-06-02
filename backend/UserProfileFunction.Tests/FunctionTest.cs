using Xunit;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;

namespace UserProfileFunction.Tests;

public class FunctionTest
{
    [Fact]
    public async void TestToUpperFunction()
    {

        var request = new APIGatewayHttpApiV2ProxyRequest();
        var context = new TestLambdaContext();
        var function = new UserProfileFunction.Function();

        var response = await function.FunctionHandler(request, context);

        Assert.Equal(200, response.StatusCode);
        Assert.Contains("UserProfileFunction is working!", response.Body);
    }
}
