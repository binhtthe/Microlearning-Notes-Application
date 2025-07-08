using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using ReviewSystemFunction;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    public class TestUnifiedSessionStart
    {
        private readonly ITestOutputHelper _output;

        public TestUnifiedSessionStart(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public async Task TestStartUnifiedSession_WithValidJWT()
        {
            // Set environment variables
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            // Create a test JWT token (this should match the one from your browser request)
            var testToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwN2ZmYzU3NS03MGY0LTRlYmEtOGFjOS04NDgwZjlkMWJmZjYiLCJ1c2VyaWQiOiIwN2ZmYzU3NS03MGY0LTRlYmEtOGFjOS04NDgwZjlkMWJmZjYiLCJlbWFpbCI6ImxldGhpbmdvY2FuaDE2MDUwM0BnbWFpbC5jb20iLCJmaXJzdG5hbWUiOiJOZ29jIEFuaCIsImxhc3RuYW1lIjoiTmd1eWVuIiwicm9sZSI6ImJhc2ljIiwibmJmIjoxNzUxOTYwMjgxLCJleHAiOjE3NTE5NjM4ODEsImlhdCI6MTc1MTk2MDI4MX0.d62nsmlKu9T6E3tPhfIXswFB56l0OAhCvtVSszz3X0k";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/unified/sessions"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", $"Bearer {testToken}" }
                },
                Body = @"{
                    ""maxAtoms"": 15,
                    ""settings"": {
                        ""showHints"": true,
                        ""useAIEvaluation"": true,
                        ""useRAGContext"": true,
                        ""enableDetailedFeedback"": true,
                        ""trackResponseTime"": true
                    }
                }"
            };

            var context = new TestLambdaContext();
            var function = new Function();

            var response = await function.FunctionHandler(request, context);

            _output.WriteLine($"Status Code: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // The test should not return 400 "User ID not found in request"
            Assert.NotEqual(400, response.StatusCode);
        }
    }
}
