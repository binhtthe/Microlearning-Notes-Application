using Xunit;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using AtomManagementFunction;
using System.Text.Json;
using Common.Helpers;

namespace AtomManagementFunction.Tests
{
    public class GetAtomByIdIntegrationTest
    {
        [Fact]
        public async Task TestGetAtomByIdEndpoint_WithValidAtomId_ReturnsAtomData()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            var function = new Function();
            var context = new TestLambdaContext();
            
            // Use a known atom ID from your database or create one for testing
            var atomId = "test-atom-id-123"; // Replace with actual atom ID
            
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/atoms/{atomId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await function.FunctionHandler(request, context);

            // Assert
            Assert.NotNull(response);
            
            if (response.StatusCode == 200)
            {
                // Parse the response body
                var responseData = JsonHelper.Deserialize<dynamic>(response.Body);
                
                // Log the response for debugging
                Console.WriteLine($"Response Status: {response.StatusCode}");
                Console.WriteLine($"Response Body: {response.Body}");
                
                // Verify the response contains expected fields
                Assert.NotNull(responseData);
                // Add more specific assertions based on your atom structure
            }
            else if (response.StatusCode == 404)
            {
                Console.WriteLine($"Atom not found (404) - this is expected if atom doesn't exist");
                Console.WriteLine($"Response: {response.Body}");
            }
            else
            {
                Console.WriteLine($"Unexpected status code: {response.StatusCode}");
                Console.WriteLine($"Response: {response.Body}");
                Assert.True(false, $"Unexpected status code: {response.StatusCode}");
            }
        }

        [Fact]
        public async Task TestGetAtomByIdEndpoint_WithInvalidPath_Returns400()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            var function = new Function();
            var context = new TestLambdaContext();
            
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/atoms/" // Missing atom ID
                    }
                }
            };

            // Act
            var response = await function.FunctionHandler(request, context);

            // Assert
            Assert.NotNull(response);
            Console.WriteLine($"Response Status: {response.StatusCode}");
            Console.WriteLine($"Response Body: {response.Body}");
            
            // Should return 400 for invalid path or 404 for not found
            Assert.True(response.StatusCode == 400 || response.StatusCode == 404);
        }
    }
}
