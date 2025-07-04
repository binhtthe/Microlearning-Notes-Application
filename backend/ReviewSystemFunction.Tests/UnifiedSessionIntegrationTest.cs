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
    public class UnifiedSessionIntegrationTest
    {
        private readonly ITestOutputHelper _output;
        private readonly Function _function;

        public UnifiedSessionIntegrationTest(ITestOutputHelper output)
        {
            _output = output;
            _function = new Function();
            
            // Set AWS region for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task TestUnifiedSessionFlow()
        {
            var context = new TestLambdaContext
            {
                Logger = new TestLambdaLogger()
            };

            // Step 1: Create a unified session
            var createSessionRequest = new APIGatewayHttpApiV2ProxyRequest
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
                    { "Content-Type", "application/json" }
                },
                Body = @"{
                    ""userId"": ""test-user-123"",
                    ""maxAtoms"": 5
                }"
            };

            _output.WriteLine("🚀 Testing unified session creation...");
            var createResponse = await _function.FunctionHandler(createSessionRequest, context);
            
            _output.WriteLine($"Create Session Response: {createResponse.StatusCode}");
            _output.WriteLine($"Create Session Body: {createResponse.Body}");
            
            Assert.Equal(200, createResponse.StatusCode);
            
            // Extract session ID from response
            var sessionData = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(createResponse.Body);
            var sessionId = sessionData["sessionId"].ToString();
            
            _output.WriteLine($"✅ Created unified session: {sessionId}");

            // Step 2: Get the unified session
            var getSessionRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/reviews/unified/sessions/{sessionId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            _output.WriteLine("🔍 Testing unified session retrieval...");
            var getResponse = await _function.FunctionHandler(getSessionRequest, context);
            
            _output.WriteLine($"Get Session Response: {getResponse.StatusCode}");
            _output.WriteLine($"Get Session Body: {getResponse.Body}");
            
            Assert.Equal(200, getResponse.StatusCode);

            // Step 3: Test unified question generation (if atoms are available)
            var sessionDetails = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(getResponse.Body);
            
            if (sessionDetails.ContainsKey("atoms") && sessionDetails["atoms"] is System.Text.Json.JsonElement atomsElement && atomsElement.GetArrayLength() > 0)
            {
                var firstAtom = atomsElement[0];
                var atomId = firstAtom.GetProperty("atomId").GetString();
                
                _output.WriteLine($"🎯 Testing unified question generation for atom: {atomId}");

                var questionRequest = new APIGatewayHttpApiV2ProxyRequest
                {
                    RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                    {
                        Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                        {
                            Method = "GET",
                            Path = $"/reviews/unified/sessions/{sessionId}/atoms/{atomId}/question"
                        }
                    },
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" }
                    }
                };

                var questionResponse = await _function.FunctionHandler(questionRequest, context);
                
                _output.WriteLine($"Question Response: {questionResponse.StatusCode}");
                _output.WriteLine($"Question Body: {questionResponse.Body}");
                
                Assert.Equal(200, questionResponse.StatusCode);

                // Step 4: Test unified response submission
                var responseRequest = new APIGatewayHttpApiV2ProxyRequest
                {
                    RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                    {
                        Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                        {
                            Method = "POST",
                            Path = $"/reviews/unified/sessions/{sessionId}/responses"
                        }
                    },
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" }
                    },
                    Body = $@"{{
                        ""atomId"": ""{atomId}"",
                        ""reviewLevel"": 1,
                        ""userAnswer"": ""Test answer"",
                        ""responseTimeMs"": 5000,
                        ""usedHint"": false
                    }}"
                };

                _output.WriteLine("📝 Testing unified response submission...");
                var submitResponse = await _function.FunctionHandler(responseRequest, context);
                
                _output.WriteLine($"Submit Response: {submitResponse.StatusCode}");
                _output.WriteLine($"Submit Body: {submitResponse.Body}");
                
                Assert.Equal(200, submitResponse.StatusCode);
                
                _output.WriteLine("✅ Unified session flow test completed successfully!");
            }
            else
            {
                _output.WriteLine("⚠️ No atoms available in session for question testing");
            }
        }
    }
}
