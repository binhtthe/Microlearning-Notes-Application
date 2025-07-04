using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Models;
using Common.Repositories;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Net.Http;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    /// <summary>
    /// Integration tests for Level3QuestionGenerationService with real DynamoDB data
    /// Tests the complete flow from atom to question generation using note-030
    /// </summary>
    public class Level3QuestionGenerationIntegrationTests : IDisposable
    {
        private readonly ITestOutputHelper _output;
        private readonly TestLambdaContext _context;
        private readonly Level3QuestionGenerationService _service;
        private readonly RAGContextService _ragService;
        private readonly HttpClient _httpClient;

        // Test data constants - using real data from the system
        private const string TestAtomId = "d0e1f2g3-h4i5-6789-defg-012345678901";
        private const string TestNoteId = "note-030";
        private const string TestUserId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6";
        private const string TestAtomContent = "The Transformer architecture revolutionized natural language processing by using self-attention mechanisms instead of recurrent or convolutional layers. It's the foundation for models like BERT and GPT.";

        public Level3QuestionGenerationIntegrationTests(ITestOutputHelper output)
        {
            _output = output;
            
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL", "https://test-api.example.com/generate");
            
            // Create real context
            _context = new TestLambdaContext();
            
            // Create real services (will use actual DynamoDB if available)
            _ragService = new RAGContextService();
            _httpClient = new HttpClient();
            _service = new Level3QuestionGenerationService(_ragService, _httpClient);
        }

        [Fact]
        public async Task GenerateLevel3Question_WithRealNote030_ShouldRetrieveContextAndGenerateQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Integration test: Level 3 question generation with real note-030");
            
            var preferences = new Level3QuestionPreferences
            {
                LastQuestionType = "",
                PreferredQuestionTypes = new List<string> { "scenario", "problem_solving", "analysis" },
                DisabledQuestionTypes = new List<string>(),
                DifficultyLevel = "intermediate",
                IncludeRealWorldContext = true,
                RequireMultiStepSolution = false,
                MaxContextLength = 1500,
                IndustryFocus = "general"
            };

            try
            {
                // Act - This will attempt to use real DynamoDB data
                _output.WriteLine($"📝 Attempting to generate Level 3 question for atom: {TestAtomId}");
                _output.WriteLine($"📝 Using note: {TestNoteId}");
                _output.WriteLine($"📝 Atom content: {TestAtomContent}");

                var result = await _service.GenerateLevel3QuestionAsync(
                    TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _context);

                // Assert
                Assert.NotNull(result);
                Assert.Equal(TestAtomId, result.AtomId);
                Assert.NotEmpty(result.QuestionId);
                Assert.NotEmpty(result.Scenario);
                Assert.NotEmpty(result.Task);
                Assert.NotNull(result.Constraints);
                Assert.NotNull(result.UsedContext);

                _output.WriteLine($"✅ Successfully generated Level 3 question!");
                _output.WriteLine($"✅ Question ID: {result.QuestionId}");
                _output.WriteLine($"✅ Question Type: {result.QuestionType}");
                _output.WriteLine($"✅ Difficulty Level: {result.DifficultyLevel}");
                _output.WriteLine($"✅ Estimated Time: {result.EstimatedTimeMinutes} minutes");
                
                // Check RAG context
                if (result.UsedContext != null)
                {
                    _output.WriteLine($"✅ RAG Context Retrieved:");
                    _output.WriteLine($"   - Retrieved Chunks: {result.UsedContext.RetrievedChunks.Count}");
                    _output.WriteLine($"   - Relevance Score: {result.UsedContext.RelevanceScore}");
                    _output.WriteLine($"   - Source Note ID: {result.UsedContext.SourceNoteId}");
                    _output.WriteLine($"   - Combined Context Length: {result.UsedContext.CombinedContext.Length}");
                    
                    if (result.UsedContext.RetrievedChunks.Count > 0)
                    {
                        _output.WriteLine($"✅ Successfully retrieved context from note-030!");
                        
                        // Verify the context contains relevant information about Transformers
                        var contextText = result.UsedContext.CombinedContext.ToLower();
                        Assert.True(contextText.Contains("transformer") || contextText.Contains("attention") || 
                                   contextText.Contains("bert") || contextText.Contains("gpt"),
                                   "Context should contain relevant information about Transformers");
                        
                        _output.WriteLine($"✅ Context contains relevant Transformer information");
                    }
                    else
                    {
                        _output.WriteLine($"⚠️  No context chunks retrieved - using fallback mechanism");
                    }
                }

                // Check metadata
                if (result.Metadata != null && result.Metadata.Count > 0)
                {
                    _output.WriteLine($"✅ Question Metadata:");
                    foreach (var kvp in result.Metadata)
                    {
                        _output.WriteLine($"   - {kvp.Key}: {kvp.Value}");
                    }
                }

                // Verify question quality
                Assert.True(result.Scenario.Length > 50, "Scenario should be substantial");
                Assert.True(result.Task.Length > 30, "Task should be detailed");
                Assert.True(result.EstimatedTimeMinutes > 0, "Should have estimated time");
                
                _output.WriteLine($"✅ Question quality checks passed");

            }
            catch (Exception ex)
            {
                _output.WriteLine($"❌ Integration test failed: {ex.Message}");
                _output.WriteLine($"❌ Stack trace: {ex.StackTrace}");
                
                // This is expected if DynamoDB is not available or note-030 doesn't exist
                // We'll treat this as a warning rather than a failure for CI/CD purposes
                _output.WriteLine($"⚠️  This may be expected if running without DynamoDB access");
                
                // Re-throw for now to see the actual error
                throw;
            }
        }

        [Fact]
        public async Task RetrieveRAGContext_WithNote030_ShouldFindRelevantContent()
        {
            // Arrange
            _output.WriteLine("🧪 Integration test: RAG context retrieval from note-030");

            try
            {
                // Act
                var result = await _service.RetrieveContextAsync(
                    TestAtomContent, TestNoteId, TestUserId, _context);

                // Assert
                Assert.NotNull(result);
                _output.WriteLine($"✅ RAG context retrieval completed");
                _output.WriteLine($"✅ Source Note ID: {result.SourceNoteId}");
                _output.WriteLine($"✅ Retrieved Chunks: {result.RetrievedChunks.Count}");
                _output.WriteLine($"✅ Relevance Score: {result.RelevanceScore}");
                _output.WriteLine($"✅ Combined Context Length: {result.CombinedContext.Length}");

                if (result.RetrievedChunks.Count > 0)
                {
                    _output.WriteLine($"✅ Successfully found relevant content in note-030!");
                    
                    // Check that we got meaningful content
                    Assert.True(result.CombinedContext.Length > 0, "Should have combined context");
                    Assert.True(result.RelevanceScore >= 0, "Should have valid relevance score");
                    
                    // Log some sample content
                    var sampleContent = result.CombinedContext.Length > 200 
                        ? result.CombinedContext.Substring(0, 200) + "..."
                        : result.CombinedContext;
                    _output.WriteLine($"✅ Sample context: {sampleContent}");
                }
                else
                {
                    _output.WriteLine($"⚠️  No relevant chunks found in note-030");
                    _output.WriteLine($"⚠️  This may indicate the note content doesn't match the query");
                }

            }
            catch (Exception ex)
            {
                _output.WriteLine($"❌ RAG context retrieval failed: {ex.Message}");
                _output.WriteLine($"⚠️  This may be expected if running without DynamoDB access");
                throw;
            }
        }

        [Fact]
        public async Task GenerateQuestionFromContext_WithFallback_ShouldAlwaysSucceed()
        {
            // Arrange
            _output.WriteLine("🧪 Integration test: Fallback question generation");
            
            var preferences = new Level3QuestionPreferences
            {
                DifficultyLevel = "intermediate",
                PreferredQuestionTypes = new List<string> { "scenario" }
            };

            // Create a mock RAG context (simulating when real data isn't available)
            var mockContext = new RAGContextResult
            {
                RetrievedChunks = new List<ContextChunk>(),
                CombinedContext = "Mock context about Transformer architecture",
                RelevanceScore = 0.5,
                SourceNoteId = TestNoteId,
                RelatedAtomIds = new List<string> { TestAtomId },
                Metadata = new Dictionary<string, object>
                {
                    ["test_mode"] = true
                }
            };

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _context);

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.Equal(mockContext, result.UsedContext);

            _output.WriteLine($"✅ Fallback question generation successful");
            _output.WriteLine($"✅ Question Type: {result.QuestionType}");
            _output.WriteLine($"✅ Generation Method: {result.Metadata.GetValueOrDefault("generation_method", "unknown")}");
            
            // Should use fallback since we're not hitting a real AI service
            Assert.True(result.Metadata.ContainsKey("generation_method"));
            _output.WriteLine($"✅ Used generation method: {result.Metadata["generation_method"]}");
        }

        void IDisposable.Dispose()
        {
            _httpClient?.Dispose();
            GC.SuppressFinalize(this);
        }
    }
}
