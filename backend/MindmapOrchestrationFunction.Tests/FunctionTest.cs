using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using MindmapOrchestrationFunction;
using Xunit;

namespace MindmapOrchestrationFunction.Tests
{
    public class FunctionTest
    {
        [Fact]
        public async Task TestEmptyRequestReturns404()
        {
            var function = new Function();
            var context = new TestLambdaContext();

            // Fake Request
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/test"
                    }
                }
            };

            var response = await function.FunctionHandler(request, context);

            Assert.Equal(404, response.StatusCode);
        }
    }
}
