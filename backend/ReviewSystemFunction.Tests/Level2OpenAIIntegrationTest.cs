using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Responses;
using Microsoft.Extensions.Logging;
using Moq;
using ReviewSystemFunction.Services.Level2;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Integration test for Level 2 OpenAI evaluation service
    /// This test validates the actual OpenAI API integration
    /// </summary>
    public class Level2OpenAIIntegrationTest
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILambdaContext> _mockContext;

        public Level2OpenAIIntegrationTest(ITestOutputHelper output)
        {
            _output = output;
            _mockContext = new Mock<ILambdaContext>();
            
            // Setup mock logger
            var mockLogger = new Mock<ILambdaLogger>();
            mockLogger.Setup(x => x.LogInformation(It.IsAny<string>()))
                     .Callback<string>(message => _output.WriteLine($"[INFO] {message}"));
            mockLogger.Setup(x => x.LogError(It.IsAny<string>()))
                     .Callback<string>(message => _output.WriteLine($"[ERROR] {message}"));
            mockLogger.Setup(x => x.LogWarning(It.IsAny<string>()))
                     .Callback<string>(message => _output.WriteLine($"[WARN] {message}"));
            
            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);
            
            // Set AWS region for Lambda context
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task Level2OpenAIEvaluationService_WithRealAPI_ShouldEvaluateCorrectly()
        {
            // Skip test if no OpenAI API key is available
            var apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(apiKey))
            {
                _output.WriteLine("⚠️ SKIPPED: OPENAI_API_KEY environment variable not set");
                return;
            }

            // Arrange
            var service = new Level2OpenAIEvaluationService();
            var question = new Level2QuestionResponse
            {
                AtomId = "test-atom-integration",
                NoteParagraph = "Machine Learning is a subset of artificial intelligence that enables computers to learn and make decisions from data without being explicitly programmed. It uses algorithms to identify patterns in data and make predictions or decisions based on those patterns.",
                KeyConcepts = new List<string> { "Machine Learning", "artificial intelligence", "algorithms", "patterns", "data" }
            };

            _output.WriteLine("🧪 Testing Level 2 OpenAI Integration");
            _output.WriteLine($"📝 Original Content: {question.NoteParagraph}");
            _output.WriteLine($"🔑 Key Concepts: {string.Join(", ", question.KeyConcepts)}");

            // Test Case 1: Good response
            var goodResponse = "Machine Learning is a branch of AI that allows computers to learn from data automatically. It uses various algorithms to find patterns in datasets and can make predictions without explicit programming.";
            
            _output.WriteLine($"\n✅ Testing GOOD response: {goodResponse}");

            // Act
            var result1 = await service.EvaluateLevel2ResponseAsync(question, goodResponse, _mockContext.Object);

            // Assert
            Assert.NotNull(result1);
            _output.WriteLine($"📊 Score: {result1.Score}%");
            _output.WriteLine($"🎯 Evaluation Level: {result1.EvaluationLevel}");
            _output.WriteLine($"🔗 Semantic Similarity: {result1.SemanticSimilarity:F3}");
            _output.WriteLine($"📋 Concept Coverage: {result1.ConceptCoverage:F3}");
            _output.WriteLine($"💬 Feedback: {result1.Feedback}");
            _output.WriteLine($"📝 Detailed Feedback: {result1.DetailedFeedback}");
            _output.WriteLine($"✅ Identified Concepts: {string.Join(", ", result1.IdentifiedConcepts)}");
            _output.WriteLine($"❌ Missing Concepts: {string.Join(", ", result1.MissingConcepts)}");

            // Good response should have decent scores
            Assert.True(result1.Score >= 50, $"Good response should score at least 50%, got {result1.Score}%");
            Assert.True(result1.SemanticSimilarity >= 0.3, $"Good response should have semantic similarity >= 0.3, got {result1.SemanticSimilarity:F3}");

            // Test Case 2: Poor response
            var poorResponse = "Cats are fluffy animals that like to sleep and play with yarn.";
            
            _output.WriteLine($"\n❌ Testing POOR response: {poorResponse}");

            // Act
            var result2 = await service.EvaluateLevel2ResponseAsync(question, poorResponse, _mockContext.Object);

            // Assert
            Assert.NotNull(result2);
            _output.WriteLine($"📊 Score: {result2.Score}%");
            _output.WriteLine($"🎯 Evaluation Level: {result2.EvaluationLevel}");
            _output.WriteLine($"🔗 Semantic Similarity: {result2.SemanticSimilarity:F3}");
            _output.WriteLine($"📋 Concept Coverage: {result2.ConceptCoverage:F3}");
            _output.WriteLine($"💬 Feedback: {result2.Feedback}");

            // Poor response should have low scores
            Assert.True(result2.Score <= 50, $"Poor response should score at most 50%, got {result2.Score}%");
            Assert.True(result2.SemanticSimilarity <= 0.5, $"Poor response should have semantic similarity <= 0.5, got {result2.SemanticSimilarity:F3}");
            Assert.Equal(Level2EvaluationLevel.Inadequate, result2.EvaluationLevel);

            _output.WriteLine("\n🎉 Level 2 OpenAI Integration Test PASSED!");
        }

        [Fact]
        public async Task Level2OpenAIEvaluationService_WithEmptyResponse_ShouldHandleGracefully()
        {
            // Skip test if no OpenAI API key is available
            var apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(apiKey))
            {
                _output.WriteLine("⚠️ SKIPPED: OPENAI_API_KEY environment variable not set");
                return;
            }

            // Arrange
            var service = new Level2OpenAIEvaluationService();
            var question = new Level2QuestionResponse
            {
                AtomId = "test-atom-empty",
                NoteParagraph = "Test content for empty response handling",
                KeyConcepts = new List<string> { "test", "content" }
            };

            _output.WriteLine("🧪 Testing Empty Response Handling");

            // Act
            var result = await service.EvaluateLevel2ResponseAsync(question, "", _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(0, result.Score);
            Assert.False(result.IsCorrect);
            Assert.Equal(Level2EvaluationLevel.Inadequate, result.EvaluationLevel);
            
            _output.WriteLine($"✅ Empty response handled correctly - Score: {result.Score}%");
        }

        [Fact]
        public async Task Level2OpenAIEvaluationService_WithNullResponse_ShouldHandleGracefully()
        {
            // Skip test if no OpenAI API key is available
            var apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(apiKey))
            {
                _output.WriteLine("⚠️ SKIPPED: OPENAI_API_KEY environment variable not set");
                return;
            }

            // Arrange
            var service = new Level2OpenAIEvaluationService();
            var question = new Level2QuestionResponse
            {
                AtomId = "test-atom-null",
                NoteParagraph = "Test content for null response handling",
                KeyConcepts = new List<string> { "test", "content" }
            };

            _output.WriteLine("🧪 Testing Null Response Handling");

            // Act
            var result = await service.EvaluateLevel2ResponseAsync(question, null, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(0, result.Score);
            Assert.False(result.IsCorrect);
            Assert.Equal(Level2EvaluationLevel.Inadequate, result.EvaluationLevel);
            
            _output.WriteLine($"✅ Null response handled correctly - Score: {result.Score}%");
        }

        [Fact]
        public void Level2OpenAIEvaluationService_WithoutAPIKey_ShouldThrowException()
        {
            // Arrange - temporarily remove API key
            var originalKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            Environment.SetEnvironmentVariable("OPENAI_API_KEY", null);

            try
            {
                // Act & Assert
                var exception = Assert.Throws<InvalidOperationException>(() => new Level2OpenAIEvaluationService());
                Assert.Contains("OPENAI_API_KEY environment variable is required", exception.Message);
                
                _output.WriteLine("✅ Correctly throws exception when API key is missing");
            }
            finally
            {
                // Restore original API key
                Environment.SetEnvironmentVariable("OPENAI_API_KEY", originalKey);
            }
        }
    }
}
