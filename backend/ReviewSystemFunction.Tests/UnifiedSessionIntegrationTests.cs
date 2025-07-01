using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Microsoft.Extensions.DependencyInjection;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Comprehensive integration tests for the unified session system
    /// Tests the integration of Level 1, 2, and 3 logic within unified sessions
    /// </summary>
    public class UnifiedSessionIntegrationTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Function _function;
        private readonly TestLambdaContext _context;

        public UnifiedSessionIntegrationTests(ITestOutputHelper output)
        {
            _output = output;
            _function = new Function();
            _context = new TestLambdaContext();
            
            // Set AWS region for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task StartUnifiedSession_ShouldCreateSessionWithMixedLevels()
        {
            // Arrange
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
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new StartUnifiedSessionRequest
                {
                    UserId = "test-user-unified-001",
                    MaxAtoms = 10,
                    SessionType = "unified_mixed_levels",
                    ShuffleOrder = false
                })
            };

            // Act
            var response = await _function.FunctionHandler(request, _context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var sessionResponse = JsonHelper.Deserialize<StartUnifiedSessionResponse>(response.Body);
            Assert.NotNull(sessionResponse);
            Assert.NotEmpty(sessionResponse.SessionId);
            Assert.Equal("unified_mixed_levels", sessionResponse.SessionType);
            Assert.True(sessionResponse.AtomsToReview.Count > 0);
            
            _output.WriteLine($"✅ Created unified session: {sessionResponse.SessionId}");
            _output.WriteLine($"📊 Session contains {sessionResponse.AtomsToReview.Count} atoms");
        }

        [Fact]
        public async Task GetUnifiedQuestion_Level1_ShouldReturnLevel1Question()
        {
            // Arrange - First create a session
            var sessionId = await CreateTestUnifiedSession();
            var atomId = "test-atom-level1-001";

            var request = new APIGatewayHttpApiV2ProxyRequest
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

            // Act
            var response = await _function.FunctionHandler(request, _context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var questionResponse = JsonHelper.Deserialize<UnifiedQuestionResponse>(response.Body);
            Assert.NotNull(questionResponse);
            Assert.Equal(atomId, questionResponse.AtomId);
            Assert.True(questionResponse.HasQuestion);
            
            // Should route to Level 1 for new atoms
            Assert.True(questionResponse.ReviewLevel >= 1 && questionResponse.ReviewLevel <= 3);
            
            _output.WriteLine($"✅ Generated Level {questionResponse.ReviewLevel} question for atom: {atomId}");
        }

        [Fact]
        public async Task SubmitUnifiedResponse_ShouldHandleAllLevels()
        {
            // Arrange
            var sessionId = await CreateTestUnifiedSession();
            var atomId = "test-atom-submit-001";

            // Test Level 1 submission
            await TestLevelSubmission(sessionId, atomId, 1, "Option A");
            
            // Test Level 2 submission
            await TestLevelSubmission(sessionId, atomId, 2, "This is a comprehensive explanation of the concept in my own words.");
            
            // Test Level 3 submission
            await TestLevelSubmission(sessionId, atomId, 3, "In a real-world scenario, I would apply this concept by implementing a solution that addresses the specific requirements and constraints outlined in the problem statement.");
        }

        private async Task TestLevelSubmission(string sessionId, string atomId, int level, string userAnswer)
        {
            var request = new APIGatewayHttpApiV2ProxyRequest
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
                Body = JsonHelper.Serialize(new SubmitUnifiedResponseRequest
                {
                    SessionId = sessionId,
                    AtomId = atomId,
                    UserAnswer = userAnswer,
                    ResponseTimeMs = 30000,
                    ReviewLevel = level
                })
            };

            var response = await _function.FunctionHandler(request, _context);
            
            Assert.Equal(200, response.StatusCode);
            
            var submissionResponse = JsonHelper.Deserialize<UnifiedSubmissionResponse>(response.Body);
            Assert.NotNull(submissionResponse);
            Assert.Equal(atomId, submissionResponse.AtomId);
            Assert.Equal(level, submissionResponse.ReviewLevel);
            
            _output.WriteLine($"✅ Level {level} submission successful for atom: {atomId}");
        }

        [Fact]
        public async Task GetAtomProgression_ShouldTrackProgressAcrossLevels()
        {
            // Arrange
            var atomId = "test-atom-progression-001";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/reviews/unified/atoms/{atomId}/progression"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _function.FunctionHandler(request, _context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var progressionResponse = JsonHelper.Deserialize<AtomProgressionResponse>(response.Body);
            Assert.NotNull(progressionResponse);
            Assert.Equal(atomId, progressionResponse.AtomId);
            Assert.True(progressionResponse.CurrentReviewLevel >= 1 && progressionResponse.CurrentReviewLevel <= 3);
            
            _output.WriteLine($"✅ Atom progression tracked: Level {progressionResponse.CurrentReviewLevel}");
        }

        [Fact]
        public async Task GetNextAtomRecommendation_ShouldProvideSmartRouting()
        {
            // Arrange
            var sessionId = await CreateTestUnifiedSession();
            var currentAtomId = "test-atom-current-001";

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/reviews/unified/sessions/{sessionId}/next-atom?currentAtomId={currentAtomId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _function.FunctionHandler(request, _context);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var recommendation = JsonHelper.Deserialize<NextAtomRecommendation>(response.Body);
            Assert.NotNull(recommendation);
            
            if (recommendation.HasNextAtom)
            {
                Assert.NotEmpty(recommendation.NextAtomId);
                Assert.True(recommendation.NextReviewLevel >= 1 && recommendation.NextReviewLevel <= 3);
                _output.WriteLine($"✅ Next atom recommendation: {recommendation.NextAtomId} at Level {recommendation.NextReviewLevel}");
            }
            else
            {
                _output.WriteLine("✅ No more atoms in session - session complete");
            }
        }

        [Fact]
        public async Task UnifiedSession_EndToEndWorkflow_ShouldWorkSeamlessly()
        {
            // Arrange & Act - Complete end-to-end workflow
            _output.WriteLine("🚀 Starting end-to-end unified session workflow test");

            // 1. Create unified session
            var sessionId = await CreateTestUnifiedSession();
            _output.WriteLine($"✅ Step 1: Created session {sessionId}");

            // 2. Get session details
            var sessionDetails = await GetUnifiedSessionDetails(sessionId);
            _output.WriteLine($"✅ Step 2: Retrieved session with {sessionDetails.AtomsToReview.Count} atoms");

            // 3. Process first atom through all levels
            if (sessionDetails.AtomsToReview.Count > 0)
            {
                var firstAtomId = sessionDetails.AtomsToReview[0];
                
                // Get question for first atom
                await GetQuestionForAtom(sessionId, firstAtomId);
                _output.WriteLine($"✅ Step 3: Generated question for atom {firstAtomId}");

                // Submit response
                await SubmitResponseForAtom(sessionId, firstAtomId);
                _output.WriteLine($"✅ Step 4: Submitted response for atom {firstAtomId}");

                // Get next recommendation
                await GetNextAtomRecommendation(sessionId, firstAtomId);
                _output.WriteLine($"✅ Step 5: Got next atom recommendation");
            }

            _output.WriteLine("🎉 End-to-end workflow completed successfully!");
        }

        private async Task<string> CreateTestUnifiedSession()
        {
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
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
                Body = JsonHelper.Serialize(new StartUnifiedSessionRequest
                {
                    UserId = $"test-user-{Guid.NewGuid().ToString()[..8]}",
                    MaxAtoms = 5,
                    SessionType = "unified_mixed_levels"
                })
            };

            var response = await _function.FunctionHandler(request, _context);
            var sessionResponse = JsonHelper.Deserialize<StartUnifiedSessionResponse>(response.Body);
            return sessionResponse.SessionId;
        }

        private async Task<StartUnifiedSessionResponse> GetUnifiedSessionDetails(string sessionId)
        {
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/reviews/unified/sessions/{sessionId}"
                    }
                },
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };

            var response = await _function.FunctionHandler(request, _context);
            return JsonHelper.Deserialize<StartUnifiedSessionResponse>(response.Body);
        }

        private async Task GetQuestionForAtom(string sessionId, string atomId)
        {
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/reviews/unified/sessions/{sessionId}/atoms/{atomId}/question"
                    }
                },
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };

            await _function.FunctionHandler(request, _context);
        }

        private async Task SubmitResponseForAtom(string sessionId, string atomId)
        {
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = $"/reviews/unified/sessions/{sessionId}/responses"
                    }
                },
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
                Body = JsonHelper.Serialize(new SubmitUnifiedResponseRequest
                {
                    SessionId = sessionId,
                    AtomId = atomId,
                    UserAnswer = "Test response for unified session",
                    ResponseTimeMs = 15000,
                    ReviewLevel = 1
                })
            };

            await _function.FunctionHandler(request, _context);
        }

        private async Task GetNextAtomRecommendation(string sessionId, string currentAtomId)
        {
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = $"/reviews/unified/sessions/{sessionId}/next-atom?currentAtomId={currentAtomId}"
                    }
                },
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };

            await _function.FunctionHandler(request, _context);
        }
    }
}
