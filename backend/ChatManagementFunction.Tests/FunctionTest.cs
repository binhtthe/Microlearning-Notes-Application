using Xunit;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using System.Threading.Tasks;

namespace ChatManagementFunction.Tests
{
    public class FunctionTest
    {
        [Fact]
        public async Task TestToUpperFunction()
        {
            var function = new Function();
            var context = new TestLambdaContext();

            // T?o request gi? l?p gi?ng nh? AWS Gateway s? g?i vào Lambda
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "hello world"
            };

            var response = await function.FunctionHandler(request, context);

            Assert.Equal(200, response.StatusCode);
            Assert.Equal("HELLO WORLD", response.Body);
        }
    }
}
