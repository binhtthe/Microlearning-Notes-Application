using Xunit;
using Xunit.Abstractions;
using Moq;
using Moq.Protected;
using Amazon.Lambda.Core;
using Common.Models;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Net.Http;
using System.Net;
using System.Text;
using System.Threading;
using System.Text.Json;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    /// <summary>
    /// Comprehensive unit tests for Level3QuestionGenerationService
    /// Tests both AI service success and fallback scenarios
    /// </summary>
    public class Level3QuestionGenerationServiceTests : IDisposable
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<IRAGContextService> _mockRagContextService;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly Mock<HttpMessageHandler> _mockHttpMessageHandler;
        private readonly HttpClient _mockHttpClient;
        private readonly Level3QuestionGenerationService _service;

        // Test data constants
        private const string TestAtomId = "d0e1f2g3-h4i5-6789-defg-012345678901";
        private const string TestNoteId = "note-030";
        private const string TestUserId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6";
        private const string TestAtomContent = "The Transformer architecture revolutionized natural language processing by using self-attention mechanisms instead of recurrent or convolutional layers. It's the foundation for models like BERT and GPT.";

        public Level3QuestionGenerationServiceTests(ITestOutputHelper output)
        {
            _output = output;
            
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL", "https://test-api.example.com/generate");
            
            // Create mocks
            _mockRagContextService = new Mock<IRAGContextService>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockHttpMessageHandler = new Mock<HttpMessageHandler>();
            
            // Set up context
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            
            // Create mock HTTP client
            _mockHttpClient = new HttpClient(_mockHttpMessageHandler.Object);
            
            // Create service instance with mocked HTTP client
            _service = new Level3QuestionGenerationService(_mockRagContextService.Object, _mockHttpClient);
        }

        private Level3QuestionPreferences CreateTestPreferences()
        {
            return new Level3QuestionPreferences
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
        }

        private RAGContextResult CreateTestRAGContext(bool withChunks = true)
        {
            var chunks = withChunks ? new List<ContextChunk>
            {
                new ContextChunk
                {
                    ChunkId = "chunk-1",
                    Content = "The Transformer architecture uses self-attention mechanisms to process sequences in parallel, making it more efficient than RNNs.",
                    RelevanceScore = 0.85,
                    SourceNoteId = TestNoteId,
                    StartPosition = 0,
                    EndPosition = 100,
                    Metadata = new Dictionary<string, object> { ["section"] = "introduction" }
                },
                new ContextChunk
                {
                    ChunkId = "chunk-2", 
                    Content = "Key applications include BERT for understanding tasks and GPT for generation tasks, both built on the Transformer foundation.",
                    RelevanceScore = 0.78,
                    SourceNoteId = TestNoteId,
                    StartPosition = 500,
                    EndPosition = 600,
                    Metadata = new Dictionary<string, object> { ["section"] = "applications" }
                }
            } : new List<ContextChunk>();

            return new RAGContextResult
            {
                RetrievedChunks = chunks,
                CombinedContext = withChunks ? "The Transformer architecture uses self-attention mechanisms to process sequences in parallel. Key applications include BERT for understanding tasks and GPT for generation tasks." : "",
                RelevanceScore = withChunks ? 0.82 : 0.0,
                SourceNoteId = TestNoteId,
                RelatedAtomIds = new List<string> { TestAtomId },
                Metadata = new Dictionary<string, object>
                {
                    ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    ["total_chunks_found"] = withChunks ? 2 : 0
                }
            };
        }

        private string CreateMockAIResponse()
        {
            var response = new
            {
                QuestionType = "scenario",
                Scenario = "You are working as a senior AI engineer at a technology company. Your team is tasked with improving the performance of a natural language processing system that currently uses RNN-based models.",
                Task = "Design and propose a migration strategy from RNN-based models to Transformer architecture, considering the specific advantages of self-attention mechanisms.",
                Constraints = new[]
                {
                    "Budget limitations require phased implementation",
                    "System must maintain 99.9% uptime during migration",
                    "Performance improvements must be measurable"
                },
                ExpectedOutput = "A comprehensive migration plan with technical specifications, timeline, and success metrics (minimum 200 words)",
                EvaluationCriteria = new[]
                {
                    new { Criterion = "Technical Accuracy", Description = "Demonstrates understanding of Transformer architecture", MaxPoints = 25, Weight = 0.3 },
                    new { Criterion = "Implementation Strategy", Description = "Provides realistic migration plan", MaxPoints = 25, Weight = 0.3 },
                    new { Criterion = "Risk Assessment", Description = "Identifies and addresses potential challenges", MaxPoints = 25, Weight = 0.2 },
                    new { Criterion = "Business Impact", Description = "Considers business requirements and constraints", MaxPoints = 25, Weight = 0.2 }
                },
                DifficultyLevel = "intermediate",
                EstimatedTimeMinutes = 20,
                Hints = new[]
                {
                    "Consider the parallel processing advantages of Transformers",
                    "Think about the impact on training time and model performance",
                    "Address potential challenges in the migration process"
                },
                SampleAnswerOutline = "1. Current system analysis 2. Transformer architecture benefits 3. Migration strategy 4. Implementation timeline 5. Success metrics and validation"
            };

            return JsonSerializer.Serialize(response);
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithValidRAGContext_ReturnsAIGeneratedQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Testing AI service success scenario");
            
            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();
            var mockAIResponse = CreateMockAIResponse();

            // Mock successful HTTP response
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ReturnsAsync(new HttpResponseMessage
                {
                    StatusCode = HttpStatusCode.OK,
                    Content = new StringContent(mockAIResponse, Encoding.UTF8, "application/json")
                });

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.True(result.Constraints.Count > 0);
            Assert.Equal(ragContext, result.UsedContext);
            
            _output.WriteLine($"✅ Generated question type: {result.QuestionType}");
            _output.WriteLine($"✅ Question ID: {result.QuestionId}");
            _output.WriteLine($"✅ Scenario length: {result.Scenario.Length} characters");
            
            // Verify HTTP call was made
            _mockHttpMessageHandler.Protected().Verify(
                "SendAsync",
                Times.Once(),
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>());
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WhenAIServiceFails_ReturnsFallbackQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Testing AI service failure and fallback scenario");
            
            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();

            // Mock HTTP failure (timeout)
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new TaskCanceledException("Request timed out"));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.Equal(ragContext, result.UsedContext);
            
            // Verify it's a fallback question
            Assert.True(result.Metadata.ContainsKey("generation_method"));
            Assert.Equal("template_based_fallback", result.Metadata["generation_method"]);
            Assert.True(result.Metadata.ContainsKey("fallback_reason"));
            
            _output.WriteLine($"✅ Fallback question generated successfully");
            _output.WriteLine($"✅ Generation method: {result.Metadata["generation_method"]}");
            _output.WriteLine($"✅ Fallback reason: {result.Metadata["fallback_reason"]}");
            
            // Verify warning was logged
            _mockLogger.Verify(
                x => x.LogWarning(It.Is<string>(s => s.Contains("AI service failed") && s.Contains("falling back"))),
                Times.Once);
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithEmptyRAGContext_GeneratesFallbackWithoutContext()
        {
            // Arrange
            _output.WriteLine("🧪 Testing fallback with empty RAG context");
            
            var ragContext = CreateTestRAGContext(withChunks: false);
            var preferences = CreateTestPreferences();

            // Mock HTTP failure
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new HttpRequestException("Service unavailable"));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.Equal(ragContext, result.UsedContext);
            
            // Verify fallback metadata
            Assert.Equal("template_based_fallback", result.Metadata["generation_method"]);
            Assert.False((bool)result.Metadata["rag_context_used"]);
            Assert.Equal(0.0, (double)result.Metadata["context_relevance_score"]);
            
            _output.WriteLine($"✅ Fallback question without RAG context generated");
            _output.WriteLine($"✅ RAG context used: {result.Metadata["rag_context_used"]}");
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithHttpTimeout_ReturnsFallbackQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Testing HTTP timeout scenario");

            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();

            // Mock timeout exception
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new TaskCanceledException("The operation was canceled.", new TimeoutException()));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal("template_based_fallback", result.Metadata["generation_method"]);

            _output.WriteLine($"✅ Timeout handled correctly with fallback");

            // Verify timeout warning was logged
            _mockLogger.Verify(
                x => x.LogWarning(It.Is<string>(s => s.Contains("AI service failed") && s.Contains("timed out"))),
                Times.Once);
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithInvalidAIResponse_ReturnsFallbackQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Testing invalid AI response scenario");

            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();

            // Mock invalid JSON response
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ReturnsAsync(new HttpResponseMessage
                {
                    StatusCode = HttpStatusCode.OK,
                    Content = new StringContent("invalid json", Encoding.UTF8, "application/json")
                });

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal("template_based_fallback", result.Metadata["generation_method"]);

            _output.WriteLine($"✅ Invalid AI response handled with fallback");
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithDifferentQuestionTypes_GeneratesVariedQuestions()
        {
            // Arrange
            _output.WriteLine("🧪 Testing different question types");

            var ragContext = CreateTestRAGContext(withChunks: true);
            var questionTypes = new[] { "scenario", "problem_solving", "analysis" };

            foreach (var questionType in questionTypes)
            {
                var preferences = CreateTestPreferences();
                preferences.PreferredQuestionTypes = new List<string> { questionType };

                // Mock HTTP failure to force fallback (easier to test template variations)
                _mockHttpMessageHandler.Protected()
                    .Setup<Task<HttpResponseMessage>>(
                        "SendAsync",
                        ItExpr.IsAny<HttpRequestMessage>(),
                        ItExpr.IsAny<CancellationToken>())
                    .ThrowsAsync(new HttpRequestException("Service unavailable"));

                // Act
                var result = await _service.GenerateLevel3QuestionAsync(
                    TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

                // Assert
                Assert.NotNull(result);
                Assert.Contains(result.QuestionType, questionTypes);

                _output.WriteLine($"✅ Generated {result.QuestionType} question successfully");
            }
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithRAGContextIntegration_IncludesContextInQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Testing RAG context integration in fallback questions");

            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();

            // Mock HTTP failure to test fallback with context integration
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new HttpRequestException("Service unavailable"));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Scenario.Contains("Based on the following context") ||
                       result.Scenario.Contains("Consider this background information"));
            Assert.True((bool)result.Metadata["rag_context_used"]);
            Assert.Equal(0.82, (double)result.Metadata["context_relevance_score"]);

            _output.WriteLine($"✅ RAG context successfully integrated into fallback question");
            _output.WriteLine($"✅ Context relevance score: {result.Metadata["context_relevance_score"]}");
        }

        [Theory]
        [InlineData("beginner")]
        [InlineData("intermediate")]
        [InlineData("advanced")]
        public async Task GenerateLevel3QuestionAsync_WithDifferentDifficultyLevels_AdjustsQuestionComplexity(string difficultyLevel)
        {
            // Arrange
            _output.WriteLine($"🧪 Testing difficulty level: {difficultyLevel}");

            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();
            preferences.DifficultyLevel = difficultyLevel;

            // Mock HTTP failure to test fallback
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new HttpRequestException("Service unavailable"));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(difficultyLevel, result.DifficultyLevel);
            Assert.True(result.EstimatedTimeMinutes > 0);

            _output.WriteLine($"✅ Question generated for {difficultyLevel} level");
            _output.WriteLine($"✅ Estimated time: {result.EstimatedTimeMinutes} minutes");
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithRealAtomData_RetrievesRAGContextAndGeneratesQuestion()
        {
            // Arrange
            _output.WriteLine("🧪 Testing with real atom data and note-030");

            var preferences = CreateTestPreferences();
            var expectedRAGContext = CreateTestRAGContext(withChunks: true);

            // Mock RAG context service to return realistic data
            _mockRagContextService
                .Setup(x => x.RetrieveContextAsync(
                    It.IsAny<string>(),
                    TestNoteId,
                    It.IsAny<string>(),
                    It.IsAny<RAGRetrievalOptions>(),
                    It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedRAGContext);

            // Mock HTTP failure to test fallback with real data
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new HttpRequestException("Service unavailable"));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(TestAtomId, result.AtomId);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.Equal(expectedRAGContext, result.UsedContext);

            _output.WriteLine($"✅ Generated question for real atom: {TestAtomId}");
            _output.WriteLine($"✅ Question type: {result.QuestionType}");
            _output.WriteLine($"✅ Used RAG context with {result.UsedContext.RetrievedChunks.Count} chunks");

            // Verify RAG context service was called
            _mockRagContextService.Verify(
                x => x.RetrieveContextAsync(
                    TestAtomContent,
                    TestNoteId,
                    "user",
                    It.IsAny<RAGRetrievalOptions>(),
                    _mockContext.Object),
                Times.Once);
        }

        [Fact]
        public async Task RetrieveContextAsync_WithValidParameters_CallsRAGService()
        {
            // Arrange
            _output.WriteLine("🧪 Testing RAG context retrieval");

            var expectedContext = CreateTestRAGContext(withChunks: true);

            _mockRagContextService
                .Setup(x => x.RetrieveContextAsync(
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<RAGRetrievalOptions>(),
                    It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedContext);

            // Act
            var result = await _service.RetrieveContextAsync(
                TestAtomContent, TestNoteId, TestUserId, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(expectedContext.RetrievedChunks.Count, result.RetrievedChunks.Count);
            Assert.Equal(expectedContext.RelevanceScore, result.RelevanceScore);
            Assert.Equal(expectedContext.SourceNoteId, result.SourceNoteId);

            _output.WriteLine($"✅ RAG context retrieved successfully");
            _output.WriteLine($"✅ Retrieved {result.RetrievedChunks.Count} chunks");
            _output.WriteLine($"✅ Relevance score: {result.RelevanceScore}");

            // Verify correct parameters were passed
            _mockRagContextService.Verify(
                x => x.RetrieveContextAsync(
                    TestAtomContent,
                    TestNoteId,
                    TestUserId,
                    It.Is<RAGRetrievalOptions>(opts =>
                        opts.MaxChunks == 5 &&
                        opts.MaxContextLength == 1500 &&
                        opts.MinRelevanceScore == 0.3),
                    _mockContext.Object),
                Times.Once);
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_LogsDetailedInformation()
        {
            // Arrange
            _output.WriteLine("🧪 Testing detailed logging");

            var ragContext = CreateTestRAGContext(withChunks: true);
            var preferences = CreateTestPreferences();

            // Mock HTTP failure to test fallback logging
            _mockHttpMessageHandler.Protected()
                .Setup<Task<HttpResponseMessage>>(
                    "SendAsync",
                    ItExpr.IsAny<HttpRequestMessage>(),
                    ItExpr.IsAny<CancellationToken>())
                .ThrowsAsync(new HttpRequestException("Service unavailable"));

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                TestAtomId, TestAtomContent, TestNoteId, TestUserId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);

            // Verify logging calls
            _mockLogger.Verify(
                x => x.LogInformation(It.Is<string>(s => s.Contains("Generating question from context"))),
                Times.Once);

            _mockLogger.Verify(
                x => x.LogInformation(It.Is<string>(s => s.Contains("Attempting AI service call"))),
                Times.Once);

            _mockLogger.Verify(
                x => x.LogWarning(It.Is<string>(s => s.Contains("AI service failed"))),
                Times.Once);

            _mockLogger.Verify(
                x => x.LogInformation(It.Is<string>(s => s.Contains("Successfully generated fallback question"))),
                Times.Once);

            _output.WriteLine($"✅ All expected log messages were generated");
        }

        protected virtual void Dispose(bool disposing)
        {
            if (disposing)
            {
                _mockHttpClient?.Dispose();
            }
        }

        void IDisposable.Dispose()
        {
            Dispose(true);
            GC.SuppressFinalize(this);
        }
    }
}
