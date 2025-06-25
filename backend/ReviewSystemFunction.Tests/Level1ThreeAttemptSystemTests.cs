using Xunit;
using Xunit.Abstractions;
using Moq;
using Amazon.DynamoDBv2;
using Amazon.Lambda.Core;
using ReviewSystemFunction.Services.Level1;
using ReviewSystemFunction.Services;
using Common.Responses;
using Common.Requests;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Tests for the 3-attempt Level 1 review system
    /// User needs 1/3 correct attempts to pass Level 1 and move to Level 2
    /// </summary>
    public class Level1ThreeAttemptSystemTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<IAmazonDynamoDB> _mockDynamoDb;
        private readonly Mock<ILevel1EvaluationService> _mockLevel1EvaluationService;
        private readonly Mock<ILevel1QuestionGenerationService> _mockLevel1QuestionGenerationService;
        private readonly Mock<IThreeLevelReviewService> _mockReviewService;

        public Level1ThreeAttemptSystemTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            _mockDynamoDb = new Mock<IAmazonDynamoDB>();
            _mockLevel1EvaluationService = new Mock<ILevel1EvaluationService>();
            _mockLevel1QuestionGenerationService = new Mock<ILevel1QuestionGenerationService>();
            _mockReviewService = new Mock<IThreeLevelReviewService>();
        }

        [Fact]
        public async Task SubmitLevel1Response_CorrectOnFirstAttempt_ShouldPassImmediately()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: Correct on first attempt should pass Level 1 immediately");
            
            var service = new Level1ReviewSessionService(
                _mockDynamoDb.Object,
                _mockLevel1EvaluationService.Object,
                _mockLevel1QuestionGenerationService.Object,
                _mockReviewService.Object
            );

            var sessionId = "test-session-1";
            var atomId = "test-atom-1";
            var userId = "test-user-1";

            // Mock session data
            SetupMockSession(sessionId, userId, new List<string> { atomId });
            
            // Mock atom data
            SetupMockAtom(atomId);
            
            // Mock question generation
            SetupMockQuestionGeneration();
            
            // Mock evaluation - CORRECT answer
            SetupMockEvaluation(true, 85, "Excellent!");
            
            // Mock empty attempt history (first attempt)
            SetupMockAttemptHistory(sessionId, atomId, new List<MockAttempt>());
            
            // Mock atom update
            SetupMockAtomUpdate();

            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = "correct answer",
                ResponseTimeMs = 5000
            };

            // Act
            var result = await service.SubmitLevel1ResponseAsync(sessionId, request, CreateMockContext());

            // Assert
            _output.WriteLine($"✅ Result: IsCorrect={result.IsCorrect}, AtomComplete={result.AtomComplete}, PassedLevel1={result.PassedLevel1}");
            _output.WriteLine($"✅ Attempts: {result.CurrentAttempt}/{result.MaxAttempts}");
            _output.WriteLine($"✅ NextAction: {result.NextAction}");

            Assert.True(result.IsCorrect);
            Assert.True(result.AtomComplete);
            Assert.True(result.PassedLevel1);
            Assert.Equal(1, result.CurrentAttempt);
            Assert.Equal(3, result.MaxAttempts);
            Assert.Equal("atom_completed_passed", result.NextAction);
        }

        [Fact]
        public async Task SubmitLevel1Response_CorrectOnSecondAttempt_ShouldPassImmediately()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: Correct on second attempt should pass Level 1 immediately");
            
            var service = new Level1ReviewSessionService(
                _mockDynamoDb.Object,
                _mockLevel1EvaluationService.Object,
                _mockLevel1QuestionGenerationService.Object,
                _mockReviewService.Object
            );

            var sessionId = "test-session-2";
            var atomId = "test-atom-2";
            var userId = "test-user-2";

            SetupMockSession(sessionId, userId, new List<string> { atomId });
            SetupMockAtom(atomId);
            SetupMockQuestionGeneration();
            SetupMockEvaluation(true, 80, "Good job!");
            
            // Mock one previous incorrect attempt
            SetupMockAttemptHistory(sessionId, atomId, new List<MockAttempt>
            {
                new MockAttempt { IsCorrect = false, QuestionType = "multiple_choice" }
            });
            
            SetupMockAtomUpdate();

            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = "correct answer",
                ResponseTimeMs = 7000
            };

            // Act
            var result = await service.SubmitLevel1ResponseAsync(sessionId, request, CreateMockContext());

            // Assert
            _output.WriteLine($"✅ Result: IsCorrect={result.IsCorrect}, AtomComplete={result.AtomComplete}, PassedLevel1={result.PassedLevel1}");
            _output.WriteLine($"✅ Attempts: {result.CurrentAttempt}/{result.MaxAttempts}");

            Assert.True(result.IsCorrect);
            Assert.True(result.AtomComplete);
            Assert.True(result.PassedLevel1);
            Assert.Equal(2, result.CurrentAttempt);
            Assert.Equal("atom_completed_passed", result.NextAction);
        }

        [Fact]
        public async Task SubmitLevel1Response_CorrectOnThirdAttempt_ShouldPassImmediately()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: Correct on third attempt should pass Level 1 immediately");
            
            var service = new Level1ReviewSessionService(
                _mockDynamoDb.Object,
                _mockLevel1EvaluationService.Object,
                _mockLevel1QuestionGenerationService.Object,
                _mockReviewService.Object
            );

            var sessionId = "test-session-3";
            var atomId = "test-atom-3";
            var userId = "test-user-3";

            SetupMockSession(sessionId, userId, new List<string> { atomId });
            SetupMockAtom(atomId);
            SetupMockQuestionGeneration();
            SetupMockEvaluation(true, 75, "Finally got it!");
            
            // Mock two previous incorrect attempts
            SetupMockAttemptHistory(sessionId, atomId, new List<MockAttempt>
            {
                new MockAttempt { IsCorrect = false, QuestionType = "multiple_choice" },
                new MockAttempt { IsCorrect = false, QuestionType = "true_false" }
            });
            
            SetupMockAtomUpdate();

            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = "correct answer",
                ResponseTimeMs = 10000
            };

            // Act
            var result = await service.SubmitLevel1ResponseAsync(sessionId, request, CreateMockContext());

            // Assert
            _output.WriteLine($"✅ Result: IsCorrect={result.IsCorrect}, AtomComplete={result.AtomComplete}, PassedLevel1={result.PassedLevel1}");
            _output.WriteLine($"✅ Attempts: {result.CurrentAttempt}/{result.MaxAttempts}");

            Assert.True(result.IsCorrect);
            Assert.True(result.AtomComplete);
            Assert.True(result.PassedLevel1);
            Assert.Equal(3, result.CurrentAttempt);
            Assert.Equal("atom_completed_passed", result.NextAction);
        }

        [Fact]
        public async Task SubmitLevel1Response_IncorrectAfterThreeAttempts_ShouldFailLevel1()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: Incorrect after 3 attempts should fail Level 1");
            
            var service = new Level1ReviewSessionService(
                _mockDynamoDb.Object,
                _mockLevel1EvaluationService.Object,
                _mockLevel1QuestionGenerationService.Object,
                _mockReviewService.Object
            );

            var sessionId = "test-session-4";
            var atomId = "test-atom-4";
            var userId = "test-user-4";

            SetupMockSession(sessionId, userId, new List<string> { atomId });
            SetupMockAtom(atomId);
            SetupMockQuestionGeneration();
            SetupMockEvaluation(false, 30, "Incorrect, try again");
            
            // Mock two previous incorrect attempts
            SetupMockAttemptHistory(sessionId, atomId, new List<MockAttempt>
            {
                new MockAttempt { IsCorrect = false, QuestionType = "multiple_choice" },
                new MockAttempt { IsCorrect = false, QuestionType = "true_false" }
            });
            
            SetupMockAtomUpdate();

            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = "wrong answer",
                ResponseTimeMs = 8000
            };

            // Act
            var result = await service.SubmitLevel1ResponseAsync(sessionId, request, CreateMockContext());

            // Assert
            _output.WriteLine($"✅ Result: IsCorrect={result.IsCorrect}, AtomComplete={result.AtomComplete}, PassedLevel1={result.PassedLevel1}");
            _output.WriteLine($"✅ Attempts: {result.CurrentAttempt}/{result.MaxAttempts}");

            Assert.False(result.IsCorrect);
            Assert.True(result.AtomComplete);
            Assert.False(result.PassedLevel1);
            Assert.Equal(3, result.CurrentAttempt);
            Assert.Equal("atom_completed_failed", result.NextAction);
        }

        // Helper classes and methods...
        private class MockAttempt
        {
            public bool IsCorrect { get; set; }
            public string QuestionType { get; set; } = "";
        }

        private void SetupMockSession(string sessionId, string userId, List<string> atomIds)
        {
            // Implementation would go here - mock DynamoDB calls for session data
        }

        private void SetupMockAtom(string atomId)
        {
            // Implementation would go here - mock DynamoDB calls for atom data
        }

        private void SetupMockQuestionGeneration()
        {
            // Implementation would go here - mock question generation
        }

        private void SetupMockEvaluation(bool isCorrect, int score, string feedback)
        {
            // Implementation would go here - mock evaluation service
        }

        private void SetupMockAttemptHistory(string sessionId, string atomId, List<MockAttempt> attempts)
        {
            // Implementation would go here - mock attempt history
        }

        private void SetupMockAtomUpdate()
        {
            // Implementation would go here - mock atom update calls
        }

        private ILambdaContext CreateMockContext()
        {
            var mockContext = new Mock<ILambdaContext>();
            var mockLogger = new Mock<ILambdaLogger>();
            mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);
            return mockContext.Object;
        }
    }
}
