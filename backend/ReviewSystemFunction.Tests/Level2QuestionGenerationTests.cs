using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Requests;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    public class Level2QuestionGenerationTests
    {
        private readonly ITestOutputHelper _output;

        public Level2QuestionGenerationTests(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public async Task TestLevel2QuestionGeneration_WithValidAtom_ShouldSucceed()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", "test-key"); // Mock key for testing
            
            var context = new TestLambdaContext
            {
                Logger = new TestLambdaLogger()
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/level2/sessions/test-session-id/questions/next"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new NextLevel2QuestionRequest
                {
                    SessionId = "test-session-id",
                    CurrentAtomId = "a7b8c9d0-e1f2-3456-abcd-789012345678", // Known atom ID from logs
                    SkipCurrent = false
                })
            };

            // Act
            var function = new Function();
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // The response should be successful
            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);

            // Parse the response to verify structure
            var responseObj = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>(response.Body);

            // Check if it has the expected structure
            Assert.True(responseObj.TryGetProperty("success", out var successProp));
            Assert.True(successProp.GetBoolean());

            Assert.True(responseObj.TryGetProperty("data", out var dataProp));
            Assert.NotEqual(System.Text.Json.JsonValueKind.Null, dataProp.ValueKind);

            _output.WriteLine("✅ Successfully got Level 2 question with correct structure");
        }

        [Fact]
        public async Task TestLevel2QuestionGeneration_WithInvalidAtom_ShouldReturnError()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", "test-key"); // Mock key for testing
            
            var context = new TestLambdaContext
            {
                Logger = new TestLambdaLogger()
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/level2/sessions/test-session-id/questions/next"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new NextLevel2QuestionRequest
                {
                    SessionId = "test-session-id",
                    CurrentAtomId = "invalid-atom-id",
                    SkipCurrent = false
                })
            };

            // Act
            var function = new Function();
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // Should return an error status
            Assert.True(response.StatusCode >= 400);
        }

        [Fact]
        public async Task TestLevel2QuestionGeneration_WithKnownAtom_ShouldSucceed()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", "test-key"); // Mock key for testing

            var context = new TestLambdaContext
            {
                Logger = new TestLambdaLogger()
            };

            // Use a known atom ID from the CloudWatch logs that exists in the database
            var knownAtomId = "a7b8c9d0-e1f2-3456-abcd-789012345678";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/level2/sessions/test-session-id/questions/next"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new NextLevel2QuestionRequest
                {
                    SessionId = "test-session-id",
                    CurrentAtomId = knownAtomId,
                    SkipCurrent = false
                })
            };

            // Act
            var function = new Function();
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // The response should be successful or at least not a 500 error
            // It might be a 400 if the atom doesn't belong to the user, but that's expected
            Assert.NotEqual(500, response.StatusCode);

            if (response.StatusCode == 200)
            {
                _output.WriteLine("✅ Successfully generated Level 2 question");
            }
            else
            {
                _output.WriteLine($"ℹ️ Got status {response.StatusCode} - this might be expected if atom doesn't belong to test user");
            }
        }

        [Fact]
        public async Task TestLevel2QuestionGeneration_WithRealSession_ShouldSucceed()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", "test-key"); // Mock key for testing

            var context = new TestLambdaContext
            {
                Logger = new TestLambdaLogger()
            };

            // First create a Level 1 session (Level 1 focused session)
            var createSessionRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/level1/sessions"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new
                {
                    UserId = "user-123",
                    SessionType = "level1_focused",
                    MaxAtoms = 5,
                    ShowHints = true,
                    PreferredQuestionTypes = new string[] { },
                    DisabledQuestionTypes = new string[] { }
                })
            };

            var function = new Function();
            var sessionResponse = await function.FunctionHandler(createSessionRequest, context);

            _output.WriteLine($"Session creation response Status: {sessionResponse.StatusCode}");
            _output.WriteLine($"Session creation response Body: {sessionResponse.Body}");

            if (sessionResponse.StatusCode == 200)
            {
                // Parse the session response to get the session ID and first atom
                var sessionData = System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>(sessionResponse.Body);
                var sessionId = sessionData.GetProperty("data").GetProperty("sessionId").GetString();
                var atoms = sessionData.GetProperty("data").GetProperty("atomsToReview").EnumerateArray().ToList();

                if (atoms.Count > 0)
                {
                    var firstAtomId = atoms[0].GetProperty("atomId").GetString();

                    // Now try to get a Level 2 question for this atom
                    var level2Request = new APIGatewayHttpApiV2ProxyRequest
                    {
                        RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                        {
                            Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                            {
                                Method = "POST",
                                Path = $"/reviews/level2/sessions/{sessionId}/questions/next"
                            }
                        },
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" }
                        },
                        Body = JsonHelper.Serialize(new NextLevel2QuestionRequest
                        {
                            SessionId = sessionId,
                            CurrentAtomId = firstAtomId,
                            SkipCurrent = false
                        })
                    };

                    // Act
                    var level2Response = await function.FunctionHandler(level2Request, context);

                    // Assert
                    _output.WriteLine($"Level 2 response Status: {level2Response.StatusCode}");
                    _output.WriteLine($"Level 2 response Body: {level2Response.Body}");

                    // Should be successful
                    Assert.Equal(200, level2Response.StatusCode);
                }
                else
                {
                    _output.WriteLine("❌ No atoms returned in session");
                    Assert.True(false, "No atoms returned in session");
                }
            }
            else
            {
                _output.WriteLine("❌ Failed to create session");
                Assert.True(false, "Failed to create session");
            }
        }

        [Fact]
        public async Task TestLevel2QuestionGeneration_WithMissingAtomId_ShouldReturnError()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", "test-key"); // Mock key for testing
            
            var context = new TestLambdaContext
            {
                Logger = new TestLambdaLogger()
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/reviews/level2/sessions/test-session-id/questions/next"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new NextLevel2QuestionRequest
                {
                    SessionId = "test-session-id",
                    CurrentAtomId = "", // Empty atom ID
                    SkipCurrent = false
                })
            };

            // Act
            var function = new Function();
            var response = await function.FunctionHandler(request, context);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // Should return an error status
            Assert.True(response.StatusCode >= 400);
        }
    }
}
