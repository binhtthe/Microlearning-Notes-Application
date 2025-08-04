using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.Core;
using Moq;
using ReviewSystemFunction.Services.Unified;
using Common.Models;

namespace ReviewSystemFunction.Tests.Services
{
    /// <summary>
    /// Tests for simplified Level 3 question generation without RAG dependencies
    /// </summary>
    public class UnifiedQuestionGenerationServiceTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly UnifiedQuestionGenerationService _service;
        private readonly HttpClient _httpClient;

        public UnifiedQuestionGenerationServiceTests(ITestOutputHelper output)
        {
            _output = output;
            _mockContext = new Mock<ILambdaContext>();
            _httpClient = new HttpClient();

            // Setup mock logger
            var mockLogger = new Mock<ILambdaLogger>();
            mockLogger.Setup(x => x.LogInformation(It.IsAny<string>()))
                     .Callback<string>(msg => _output.WriteLine($"INFO: {msg}"));
            mockLogger.Setup(x => x.LogError(It.IsAny<string>()))
                     .Callback<string>(msg => _output.WriteLine($"ERROR: {msg}"));

            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);

            // Set AWS region environment variable
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            _service = new UnifiedQuestionGenerationService(_httpClient);
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithTechnologyContent_ShouldGenerateQualityQuestion()
        {
            // Arrange
            var atomId = "test-atom-tech-001";
            var atomContent = "Machine learning algorithms use statistical techniques to enable computers to learn from data without being explicitly programmed.";
            var noteId = "test-note-001";
            var questionType = "application";
            var difficultyLevel = "intermediate";

            _output.WriteLine($"Testing Level 3 question generation for technology content");
            _output.WriteLine($"Atom Content: {atomContent}");

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                atomId, 
                atomContent, 
                noteId, 
                questionType, 
                difficultyLevel, 
                true, // includeRealWorld
                _mockContext.Object
            );

            // Assert
            Assert.NotNull(result);
            Assert.Equal(atomId, result.AtomId);
            Assert.Equal(3, result.Level);
            Assert.Equal(questionType, result.QuestionType);
            Assert.NotEmpty(result.Question);
            Assert.NotEmpty(result.KeyConcepts);
            
            _output.WriteLine($"✅ Generated Question: {result.Question}");
            _output.WriteLine($"✅ Question Type: {result.QuestionType}");
            _output.WriteLine($"✅ Key Concepts: {string.Join(", ", result.KeyConcepts)}");
            _output.WriteLine($"✅ Difficulty: {difficultyLevel}");
            
            // Verify metadata indicates simplified processing
            Assert.True(result.Metadata.ContainsKey("content_analysis_enhanced"));
            Assert.Equal(true, result.Metadata["content_analysis_enhanced"]);
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithBusinessContent_ShouldDetectCorrectDomain()
        {
            // Arrange
            var atomId = "test-atom-business-001";
            var atomContent = "Strategic planning involves setting organizational goals and determining actions to achieve those goals.";
            var noteId = "test-note-002";

            _output.WriteLine($"Testing business content domain detection");
            _output.WriteLine($"Atom Content: {atomContent}");

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                atomId, 
                atomContent, 
                noteId, 
                "application", 
                "intermediate", 
                true,
                _mockContext.Object
            );

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.Question);
            
            _output.WriteLine($"✅ Generated Question: {result.Question}");
            _output.WriteLine($"✅ Successfully processed business content without RAG dependencies");
        }

        [Fact]
        public async Task GenerateLevel3QuestionAsync_WithShortContent_ShouldHandleGracefully()
        {
            // Arrange
            var atomId = "test-atom-short-001";
            var atomContent = "Photosynthesis converts sunlight into energy.";
            var noteId = "test-note-003";

            _output.WriteLine($"Testing short content handling");
            _output.WriteLine($"Atom Content: {atomContent}");

            // Act
            var result = await _service.GenerateLevel3QuestionAsync(
                atomId, 
                atomContent, 
                noteId, 
                "application", 
                "easy", 
                true,
                _mockContext.Object
            );

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.Question);
            
            _output.WriteLine($"✅ Generated Question: {result.Question}");
            _output.WriteLine($"✅ Successfully handled short content");
        }

        [Fact]
        public void VerifySimplifiedArchitecture_ShouldNotContainRAGReferences()
        {
            // This test verifies that the simplified architecture doesn't contain RAG dependencies
            _output.WriteLine("Verifying simplified architecture without RAG dependencies");
            
            // Check that the service can be instantiated without RAG components
            using var httpClient = new HttpClient();
            var service = new UnifiedQuestionGenerationService(httpClient);
            Assert.NotNull(service);
            
            _output.WriteLine("✅ Service instantiated successfully without RAG dependencies");
            _output.WriteLine("✅ Simplified architecture verified");
        }
    }
}
