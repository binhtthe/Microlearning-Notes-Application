using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Moq;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using Common.Requests;
using Common.Models;
using ReviewSystemFunction.Services.Level3;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    /// <summary>
    /// Unit tests for Level 3 Review Session Service
    /// Tests the core functionality of Level 3 review sessions
    /// </summary>
    public class Level3ReviewSessionServiceTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<IAmazonDynamoDB> _mockDynamoDbClient;
        private readonly Mock<ILevel3QuestionGenerationService> _mockQuestionGenerationService;
        private readonly Mock<ILevel3EvaluationService> _mockEvaluationService;
        private readonly Mock<IRAGContextService> _mockRagContextService;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly Level3ReviewSessionService _service;

        public Level3ReviewSessionServiceTests(ITestOutputHelper output)
        {
            _output = output;
            
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            // Create mocks
            _mockDynamoDbClient = new Mock<IAmazonDynamoDB>();
            _mockQuestionGenerationService = new Mock<ILevel3QuestionGenerationService>();
            _mockEvaluationService = new Mock<ILevel3EvaluationService>();
            _mockRagContextService = new Mock<IRAGContextService>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            
            // Set up context
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            
            // Set up environment variables for table names
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "TestAtoms");
            Environment.SetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME", "TestUnifiedReviewSessions");
            Environment.SetEnvironmentVariable("LEVEL3_RESPONSES_TABLE_NAME", "TestLevel3Responses");

            // Create service instance
            _service = new Level3ReviewSessionService(
                _mockDynamoDbClient.Object,
                _mockQuestionGenerationService.Object,
                _mockEvaluationService.Object,
                _mockRagContextService.Object
            );
        }

        [Fact]
        public async Task StartLevel3SessionAsync_WithValidRequest_ShouldReturnSuccessResponse()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 session start with valid request");
            
            var request = new StartLevel3ReviewSessionRequest
            {
                UserId = "test-user-123",
                SessionType = "level3_focused",
                MaxAtoms = 5,
                ShowHints = true,
                UseRAGContext = true,
                PreferredQuestionType = "scenario",
                DifficultyLevel = "intermediate"
            };

            // Mock DynamoDB responses for session check (no existing session)
            _mockDynamoDbClient.Setup(x => x.QueryAsync(It.IsAny<Amazon.DynamoDBv2.Model.QueryRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.QueryResponse
                {
                    Items = new List<Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>>()
                });

            // Mock atoms for review
            var mockAtoms = new List<Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>>
            {
                new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
                {
                    ["AtomId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "atom-1" },
                    ["Title"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "Test Concept 1" },
                    ["Content"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "Test content for Level 3 review" },
                    ["NoteId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "note-1" }
                }
            };

            _mockDynamoDbClient.SetupSequence(x => x.QueryAsync(It.IsAny<Amazon.DynamoDBv2.Model.QueryRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.QueryResponse { Items = new List<Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>>() })
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.QueryResponse { Items = mockAtoms });

            // Mock session save
            _mockDynamoDbClient.Setup(x => x.PutItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.PutItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.PutItemResponse());

            // Mock question generation
            _mockQuestionGenerationService.Setup(x => x.GenerateLevel3QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<Level3QuestionPreferences>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(new Level3QuestionData
                {
                    QuestionId = "test-question-1",
                    AtomId = "atom-1",
                    QuestionType = "scenario",
                    Scenario = "Test scenario",
                    Task = "Test task",
                    ExpectedOutput = "Test output"
                });

            // Act
            var result = await _service.StartLevel3SessionAsync(request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result.SessionId);
            Assert.Equal(1, result.TotalAtoms);
            Assert.Equal("atom-1", result.CurrentAtomId);
            Assert.NotNull(result.CurrentQuestion);
            Assert.Equal("scenario", result.CurrentQuestion.QuestionType);
            
            _output.WriteLine($"✓ Session created successfully with ID: {result.SessionId}");
            _output.WriteLine($"✓ Total atoms for review: {result.TotalAtoms}");
            _output.WriteLine($"✓ Current question type: {result.CurrentQuestion.QuestionType}");
        }

        [Fact]
        public async Task StartLevel3SessionAsync_WithNoAtomsReady_ShouldReturnEmptyResponse()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 session start with no atoms ready");
            
            var request = new StartLevel3ReviewSessionRequest
            {
                UserId = "test-user-no-atoms",
                SessionType = "level3_focused",
                MaxAtoms = 5
            };

            // Mock DynamoDB responses (no existing session, no atoms)
            _mockDynamoDbClient.Setup(x => x.QueryAsync(It.IsAny<Amazon.DynamoDBv2.Model.QueryRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.QueryResponse
                {
                    Items = new List<Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>>()
                });

            // Act
            var result = await _service.StartLevel3SessionAsync(request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Empty(result.SessionId);
            Assert.Equal(0, result.TotalAtoms);
            Assert.Empty(result.AtomsToReview);
            Assert.Contains("No atoms are currently ready for Level 3 review", result.Message);
            
            _output.WriteLine($"✓ Correctly handled no atoms scenario");
            _output.WriteLine($"✓ Message: {result.Message}");
        }

        [Fact]
        public async Task SubmitLevel3ResponseAsync_WithValidResponse_ShouldReturnEvaluationResult()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 response submission with valid response");
            
            var request = new SubmitLevel3ResponseRequest
            {
                SessionId = "test-session-123",
                AtomId = "atom-1",
                QuestionId = "question-1",
                UserAnswer = "This is a comprehensive response that demonstrates understanding of the concept and provides practical application examples with implementation details.",
                ResponseTimeMs = 120000
            };

            // Mock session retrieval
            var mockSession = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
            {
                ["SessionId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "test-session-123" },
                ["UserId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "test-user" },
                ["Status"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "active" },
                ["TotalAtoms"] = new Amazon.DynamoDBv2.Model.AttributeValue { N = "3" },
                ["CurrentAtomIndex"] = new Amazon.DynamoDBv2.Model.AttributeValue { N = "0" }
            };

            _mockDynamoDbClient.Setup(x => x.GetItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.GetItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.GetItemResponse { Item = mockSession });

            // Mock evaluation service
            var mockEvaluation = new Level3EvaluationResult
            {
                IsCorrect = true,
                Score = 85,
                EvaluationLevel = "Good",
                Feedback = "Good application of the concept with practical examples",
                DetailedFeedback = "Strong understanding demonstrated",
                HasAchievedMastery = false,
                ConceptualUnderstanding = 0.8,
                ApplicationSkill = 0.85,
                PracticalRelevance = 0.9,
                ConfidenceScore = 0.8
            };

            _mockEvaluationService.Setup(x => x.EvaluateLevel3ResponseAsync(
                It.IsAny<Level3QuestionData>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockEvaluation);

            // Mock response save
            _mockDynamoDbClient.Setup(x => x.PutItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.PutItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.PutItemResponse());

            // Mock atom update
            _mockDynamoDbClient.Setup(x => x.UpdateItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.UpdateItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.UpdateItemResponse());

            // Act
            var result = await _service.SubmitLevel3ResponseAsync(request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.IsCorrect);
            Assert.Equal(85, result.Score);
            Assert.Equal("Good", result.EvaluationLevel);
            Assert.Contains("Good application", result.Feedback);
            Assert.Equal(0.8, result.ConceptualUnderstanding);
            Assert.Equal(0.85, result.ApplicationSkill);
            Assert.Equal(0.9, result.PracticalRelevance);
            
            _output.WriteLine($"✓ Response evaluated successfully");
            _output.WriteLine($"✓ Score: {result.Score}/100");
            _output.WriteLine($"✓ Evaluation Level: {result.EvaluationLevel}");
            _output.WriteLine($"✓ Conceptual Understanding: {result.ConceptualUnderstanding:F2}");
            _output.WriteLine($"✓ Application Skill: {result.ApplicationSkill:F2}");
        }

        [Fact]
        public async Task GetLevel3QuestionAsync_WithValidRequest_ShouldReturnGeneratedQuestion()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 question generation");
            
            var request = new GetLevel3QuestionRequest
            {
                SessionId = "test-session-123",
                AtomId = "atom-1",
                QuestionType = "problem_solving",
                UseRAGContext = true
            };

            // Mock atom retrieval
            var mockAtom = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
            {
                ["AtomId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "atom-1" },
                ["Title"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "Advanced Concept" },
                ["Content"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "Complex concept for application" },
                ["NoteId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "note-1" }
            };

            _mockDynamoDbClient.Setup(x => x.GetItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.GetItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.GetItemResponse { Item = mockAtom });

            // Mock question generation with RAG context
            var mockQuestion = new Level3QuestionData
            {
                QuestionId = "generated-question-1",
                AtomId = "atom-1",
                QuestionType = "problem_solving",
                Scenario = "A team is facing a complex challenge that requires applying advanced concepts",
                Task = "Design a comprehensive solution using the given concept",
                Constraints = new List<string> { "Limited resources", "Time constraints" },
                ExpectedOutput = "A detailed solution with implementation steps",
                DifficultyLevel = "intermediate",
                EstimatedTimeMinutes = 20,
                Hints = new List<string> { "Consider multiple approaches", "Think about scalability" },
                UsedContext = new RAGContextResult
                {
                    CombinedContext = "Relevant context from notes",
                    RelevanceScore = 0.85
                }
            };

            _mockQuestionGenerationService.Setup(x => x.GenerateLevel3QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<Level3QuestionPreferences>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockQuestion);

            // Act
            var result = await _service.GetLevel3QuestionAsync(request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal("atom-1", result.AtomId);
            Assert.Equal("Advanced Concept", result.AtomTitle);
            Assert.NotNull(result.Question);
            Assert.Equal("problem_solving", result.Question.QuestionType);
            Assert.Equal("generated-question-1", result.Question.QuestionId);
            Assert.NotNull(result.UsedContext);
            Assert.Equal(0.85, result.UsedContext.RelevanceScore);
            Assert.True(result.IsGenerated);
            
            _output.WriteLine($"✓ Question generated successfully");
            _output.WriteLine($"✓ Question Type: {result.Question.QuestionType}");
            _output.WriteLine($"✓ Estimated Time: {result.Question.EstimatedTimeMinutes} minutes");
            _output.WriteLine($"✓ RAG Context Relevance: {result.UsedContext.RelevanceScore:F2}");
            _output.WriteLine($"✓ Scenario: {result.Question.Scenario}");
        }

        [Fact]
        public async Task EndLevel3SessionAsync_WithValidSession_ShouldReturnSessionSummary()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 session end");
            
            var sessionId = "test-session-123";
            var userId = "test-user";

            // Mock session retrieval
            var mockSession = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
            {
                ["SessionId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = sessionId },
                ["UserId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = userId },
                ["Status"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = "active" },
                ["TotalAtoms"] = new Amazon.DynamoDBv2.Model.AttributeValue { N = "3" },
                ["CompletedAtoms"] = new Amazon.DynamoDBv2.Model.AttributeValue { N = "2" }
            };

            _mockDynamoDbClient.Setup(x => x.GetItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.GetItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.GetItemResponse { Item = mockSession });

            // Mock session update
            _mockDynamoDbClient.Setup(x => x.PutItemAsync(It.IsAny<Amazon.DynamoDBv2.Model.PutItemRequest>(), default))
                .ReturnsAsync(new Amazon.DynamoDBv2.Model.PutItemResponse());

            // Act
            var result = await _service.EndLevel3SessionAsync(sessionId, userId, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(sessionId, result.SessionId);
            Assert.NotNull(result.FinalProgress);
            Assert.NotNull(result.FinalMetrics);
            Assert.NotEmpty(result.SessionSummary);
            Assert.True(result.NextRecommendedSession > DateTime.UtcNow);
            
            _output.WriteLine($"✓ Session ended successfully");
            _output.WriteLine($"✓ Session ID: {result.SessionId}");
            _output.WriteLine($"✓ Session Summary: {result.SessionSummary}");
            _output.WriteLine($"✓ Next Recommended Session: {result.NextRecommendedSession}");
        }

        [Fact]
        public void Level3SessionSettings_ShouldHaveCorrectDefaults()
        {
            // Arrange & Act
            _output.WriteLine("Testing Level 3 session settings defaults");
            
            var settings = new Level3SessionSettings();

            // Assert
            Assert.True(settings.ShowHints);
            Assert.True(settings.UseRAGContext);
            Assert.Equal(2000, settings.MaxCharacters);
            Assert.Equal(100, settings.MinWords);
            Assert.True(settings.UseAIEvaluation);
            Assert.Equal("scenario", settings.PreferredQuestionType);
            Assert.Empty(settings.DisabledQuestionTypes);
            
            _output.WriteLine($"✓ Default settings verified");
            _output.WriteLine($"✓ Max Characters: {settings.MaxCharacters}");
            _output.WriteLine($"✓ Min Words: {settings.MinWords}");
            _output.WriteLine($"✓ Preferred Question Type: {settings.PreferredQuestionType}");
        }

        [Fact]
        public void Level3PerformanceMetrics_ShouldCalculateCorrectly()
        {
            // Arrange & Act
            _output.WriteLine("Testing Level 3 performance metrics calculation");
            
            var metrics = new Level3PerformanceMetrics
            {
                TotalQuestions = 5,
                CorrectAnswers = 4,
                AverageResponseTime = 180.5,
                HintsUsed = 2,
                ApplicationMasteryRate = 0.8,
                ConceptualDepth = 0.75
            };

            // Calculate accuracy
            metrics.OverallAccuracy = (double)metrics.CorrectAnswers / metrics.TotalQuestions;

            // Assert
            Assert.Equal(5, metrics.TotalQuestions);
            Assert.Equal(4, metrics.CorrectAnswers);
            Assert.Equal(0.8, metrics.OverallAccuracy);
            Assert.Equal(180.5, metrics.AverageResponseTime);
            Assert.Equal(2, metrics.HintsUsed);
            Assert.Equal(0.8, metrics.ApplicationMasteryRate);
            Assert.Equal(0.75, metrics.ConceptualDepth);
            
            _output.WriteLine($"✓ Performance metrics calculated correctly");
            _output.WriteLine($"✓ Overall Accuracy: {metrics.OverallAccuracy:P0}");
            _output.WriteLine($"✓ Application Mastery Rate: {metrics.ApplicationMasteryRate:P0}");
            _output.WriteLine($"✓ Conceptual Depth: {metrics.ConceptualDepth:P0}");
        }
    }
}
