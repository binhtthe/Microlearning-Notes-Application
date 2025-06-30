using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Models;
using Common.Repositories;
using Moq;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    /// <summary>
    /// Tests for Level 3 timeout handling and circuit breaker functionality
    /// </summary>
    public class Level3TimeoutTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;

        public Level3TimeoutTests(ITestOutputHelper output)
        {
            _output = output;
            _mockContext = new Mock<ILambdaContext>();
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();

            // Setup mock context
            var mockLogger = new Mock<ILambdaLogger>();
            mockLogger.Setup(x => x.LogInformation(It.IsAny<string>()))
                     .Callback<string>(msg => _output.WriteLine($"INFO: {msg}"));
            mockLogger.Setup(x => x.LogWarning(It.IsAny<string>()))
                     .Callback<string>(msg => _output.WriteLine($"WARN: {msg}"));
            mockLogger.Setup(x => x.LogError(It.IsAny<string>()))
                     .Callback<string>(msg => _output.WriteLine($"ERROR: {msg}"));

            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);

            // Set environment for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task RAGContextService_WithoutOpenAIKey_ShouldUseFallbackQuickly()
        {
            // Arrange
            _output.WriteLine("🧪 Testing RAG context service fallback without OpenAI key");

            // Ensure no OpenAI key is set
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", null);

            var ragService = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);

            var options = new RAGRetrievalOptions
            {
                MaxChunks = 3,
                MaxContextLength = 500,
                MinRelevanceScore = 0.3,
                UseHybridSearch = true
            };

            // Mock note data
            var testNote = new Note
            {
                NoteId = "test-note-1",
                UserId = "test-user",
                Content = "This is a test note with some content about machine learning algorithms and data science concepts."
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync("test-note-1"))
                              .ReturnsAsync(testNote);

            var startTime = DateTime.UtcNow;

            // Act
            var result = await ragService.RetrieveContextAsync(
                "machine learning",
                "test-note-1",
                "test-user",
                options,
                _mockContext.Object);

            var duration = DateTime.UtcNow - startTime;

            // Assert
            Assert.NotNull(result);
            Assert.True(duration.TotalSeconds < 5, $"Operation took {duration.TotalSeconds} seconds, should be under 5 seconds");
            _output.WriteLine($"✅ RAG context retrieval completed in {duration.TotalMilliseconds}ms");
        }

        [Fact]
        public async Task Level3QuestionGeneration_ShouldCompleteWithinTimeout()
        {
            // Arrange
            _output.WriteLine("🧪 Testing Level 3 question generation timeout handling");

            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            var mockRagService = new Mock<IRAGContextService>();
            var questionService = new Level3QuestionGenerationService(mockRagService.Object);

            // Mock RAG context to return quickly
            var mockRAGResult = new RAGContextResult
            {
                RetrievedChunks = new List<ContextChunk>
                {
                    new ContextChunk
                    {
                        ChunkId = "chunk-1",
                        Content = "Example content about the concept",
                        RelevanceScore = 0.8,
                        ChunkType = "semantic"
                    }
                },
                CombinedContext = "Example content about the concept",
                RelevanceScore = 0.8,
                SourceNoteId = "test-note-1"
            };

            mockRagService.Setup(x => x.RetrieveContextAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<RAGRetrievalOptions>(),
                It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockRAGResult);

            var preferences = new Level3QuestionPreferences
            {
                DifficultyLevel = "intermediate",
                IncludeRealWorldContext = true,
                MaxContextLength = 1000
            };

            var startTime = DateTime.UtcNow;

            // Act
            var result = await questionService.GenerateLevel3QuestionAsync(
                "test-atom-1",
                "Test concept about machine learning algorithms",
                "test-note-1",
                "test-user-1",
                preferences,
                _mockContext.Object);

            var duration = DateTime.UtcNow - startTime;

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.True(duration.TotalSeconds < 30, $"Question generation took {duration.TotalSeconds} seconds, should be under 30 seconds");
            _output.WriteLine($"✅ Level 3 question generation completed in {duration.TotalMilliseconds}ms");
        }

        [Fact]
        public async Task RAGContextService_WithSlowOpenAI_ShouldFallbackQuickly()
        {
            // Arrange
            _output.WriteLine("🧪 Testing RAG context service fallback with slow OpenAI simulation");

            // Set a dummy OpenAI key to enable hybrid search
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", "test-key");

            var ragService = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);

            var options = new RAGRetrievalOptions
            {
                MaxChunks = 2,
                MaxContextLength = 300,
                MinRelevanceScore = 0.3,
                UseHybridSearch = true // This will trigger OpenAI calls that should timeout
            };

            // Mock note data
            var testNote = new Note
            {
                NoteId = "test-note-1",
                UserId = "test-user",
                Content = "This is a test note with content about artificial intelligence and neural networks."
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync("test-note-1"))
                              .ReturnsAsync(testNote);

            var startTime = DateTime.UtcNow;

            // Act
            var result = await ragService.RetrieveContextAsync(
                "artificial intelligence",
                "test-note-1",
                "test-user",
                options,
                _mockContext.Object);

            var duration = DateTime.UtcNow - startTime;

            // Assert
            Assert.NotNull(result);
            // Should fallback to text similarity and complete quickly
            Assert.True(duration.TotalSeconds < 15, $"Operation took {duration.TotalSeconds} seconds, should be under 15 seconds with fallback");
            _output.WriteLine($"✅ RAG context retrieval with fallback completed in {duration.TotalMilliseconds}ms");

            // Clean up
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", null);
        }

        [Fact]
        public async Task Level3QuestionGeneration_WithRealAtomData_ShouldHandleTimeout()
        {
            // Arrange
            _output.WriteLine("🧪 Testing Level 3 question generation with real atom data and timeout handling");

            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            var mockRagService = new Mock<IRAGContextService>();
            var questionService = new Level3QuestionGenerationService(mockRagService.Object);

            // Simulate a realistic RAG context result
            var mockRAGResult = new RAGContextResult
            {
                RetrievedChunks = new List<ContextChunk>
                {
                    new ContextChunk
                    {
                        ChunkId = "chunk-1",
                        Content = "Machine learning algorithms are computational methods that enable systems to learn patterns from data without being explicitly programmed.",
                        RelevanceScore = 0.9,
                        ChunkType = "semantic",
                        SourceNoteId = "note-030"
                    },
                    new ContextChunk
                    {
                        ChunkId = "chunk-2", 
                        Content = "Common applications include recommendation systems, image recognition, and natural language processing.",
                        RelevanceScore = 0.7,
                        ChunkType = "application",
                        SourceNoteId = "note-030"
                    }
                },
                CombinedContext = "Machine learning algorithms are computational methods that enable systems to learn patterns from data. Common applications include recommendation systems, image recognition, and natural language processing.",
                RelevanceScore = 0.8,
                SourceNoteId = "note-030",
                RelatedAtomIds = new List<string> { "atom-2", "atom-3" }
            };

            mockRagService.Setup(x => x.RetrieveContextAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<RAGRetrievalOptions>(),
                It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockRAGResult);

            var preferences = new Level3QuestionPreferences
            {
                DifficultyLevel = "intermediate",
                IncludeRealWorldContext = true,
                RequireMultiStepSolution = false,
                MaxContextLength = 1500,
                IndustryFocus = "general"
            };

            var startTime = DateTime.UtcNow;

            // Act
            var result = await questionService.GenerateLevel3QuestionAsync(
                "00cd52c1-d633-4799-8826-2a3312f2c286",
                "Machine learning algorithms and their applications in data science",
                "note-030",
                "07ffc575-70f4-4eba-8ac9-8480f9d1bff6",
                preferences,
                _mockContext.Object);

            var duration = DateTime.UtcNow - startTime;

            // Assert
            Assert.NotNull(result);
            Assert.Equal("00cd52c1-d633-4799-8826-2a3312f2c286", result.AtomId);
            Assert.NotEmpty(result.QuestionId);
            Assert.NotEmpty(result.Scenario);
            Assert.NotEmpty(result.Task);
            Assert.NotNull(result.UsedContext);
            Assert.Equal(0.8, result.UsedContext.RelevanceScore);
            Assert.True(duration.TotalSeconds < 45, $"Question generation took {duration.TotalSeconds} seconds, should be under 45 seconds");
            
            _output.WriteLine($"✅ Level 3 question generation with real data completed in {duration.TotalMilliseconds}ms");
            _output.WriteLine($"📝 Generated question type: {result.QuestionType}");
            _output.WriteLine($"🎯 Scenario: {result.Scenario?.Substring(0, Math.Min(100, result.Scenario.Length))}...");
        }
    }
}
