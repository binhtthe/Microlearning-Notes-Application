using Xunit;
using Moq;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using ReviewSystemFunction.Handlers;
using ReviewSystemFunction.Services;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using Newtonsoft.Json;
using Amazon.Lambda.APIGatewayEvents;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    public class Level1ReviewSessionHandlerTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILevelReviewSessionService> _mockLevelReviewSessionService;
        private readonly Mock<IQuestionGenerationService> _mockQuestionGenerationService;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly Mock<IReviewSessionRepository> _mockReviewSessionRepository;
        private readonly Mock<IAmazonDynamoDB> _mockDynamoDbClient;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Level1ReviewSessionHandler _handler;

        public Level1ReviewSessionHandlerTests(ITestOutputHelper output)
        {
            _output = output;

            // Set up environment variable for AWS region
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            _mockLevelReviewSessionService = new Mock<ILevelReviewSessionService>();
            _mockQuestionGenerationService = new Mock<IQuestionGenerationService>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _mockReviewSessionRepository = new Mock<IReviewSessionRepository>();
            _mockDynamoDbClient = new Mock<IAmazonDynamoDB>();
            _mockContext = new Mock<ILambdaContext>();

            // Setup mock logger
            var mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);

            _handler = new Level1ReviewSessionHandler(
                _mockLevelReviewSessionService.Object,
                _mockQuestionGenerationService.Object,
                _mockAtomRepository.Object,
                _mockReviewSessionRepository.Object,
                _mockDynamoDbClient.Object
            );
        }

        [Fact]
        public async Task GetLevel1QuestionAsync_WithValidAtom_ReturnsQuestionFromService()
        {
            // Arrange
            var atomId = "test-atom-id";
            var sessionId = "test-session-id";
            var atomContent = "The print() function in Python displays output to the screen.";
            
            var atom = new Atom
            {
                AtomId = atomId,
                Content = atomContent,
                UserId = "test-user",
                NoteId = "test-note"
            };

            var generatedQuestion = new GeneratedQuestionData
            {
                AtomId = atomId,
                Level = 1,
                QuestionType = "multiple_choice",
                Text = "What function displays output in Python?",
                CorrectAnswer = "print()",
                Options = new List<string> { "print()", "input()", "len()", "write()" },
                Hint = "Think about displaying output"
            };

            var preferences = new Level1QuestionPreferencesRequest();

            // Setup mocks
            _mockAtomRepository.Setup(x => x.GetByIdAsync(atomId))
                .ReturnsAsync(atom);

            _mockReviewSessionRepository.Setup(x => x.GetLastQuestionTypeAsync(atomId, 1, _mockContext.Object))
                .ReturnsAsync((string)null);

            _mockQuestionGenerationService.Setup(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, null, It.IsAny<List<string>>(), _mockContext.Object))
                .ReturnsAsync(generatedQuestion);

            // Act
            var result = await _handler.GetLevel1QuestionAsync(sessionId, atomId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal("multiple_choice", result.QuestionType);
            Assert.Equal("What function displays output in Python?", result.QuestionText);
            Assert.Equal("print()", result.CorrectAnswer);
            Assert.Contains("print()", result.Options);
            Assert.Contains("Think about displaying output", result.Hint);

            // Verify service was called
            _mockQuestionGenerationService.Verify(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, null, It.IsAny<List<string>>(), _mockContext.Object), Times.Once);
        }

        [Fact]
        public async Task GetLevel1QuestionAsync_WithQuestionHistory_AvoidsRepetition()
        {
            // Arrange
            var atomId = "test-atom-id";
            var sessionId = "test-session-id";
            var atomContent = "The print() function in Python displays output to the screen.";
            var lastQuestionType = "true_false";
            
            var atom = new Atom
            {
                AtomId = atomId,
                Content = atomContent,
                UserId = "test-user",
                NoteId = "test-note"
            };

            var generatedQuestion = new GeneratedQuestionData
            {
                AtomId = atomId,
                Level = 1,
                QuestionType = "multiple_choice", // Different from last type
                Text = "What function displays output in Python?",
                CorrectAnswer = "print()",
                Options = new List<string> { "print()", "input()", "len()", "write()" }
            };

            var preferences = new Level1QuestionPreferencesRequest();

            // Setup mocks
            _mockAtomRepository.Setup(x => x.GetByIdAsync(atomId))
                .ReturnsAsync(atom);

            _mockReviewSessionRepository.Setup(x => x.GetLastQuestionTypeAsync(atomId, 1, _mockContext.Object))
                .ReturnsAsync(lastQuestionType);

            _mockQuestionGenerationService.Setup(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, lastQuestionType, It.IsAny<List<string>>(), _mockContext.Object))
                .ReturnsAsync(generatedQuestion);

            // Act
            var result = await _handler.GetLevel1QuestionAsync(sessionId, atomId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal("multiple_choice", result.QuestionType);
            Assert.NotEqual(lastQuestionType, result.QuestionType); // Should avoid repetition

            // Verify last question type was retrieved
            _mockReviewSessionRepository.Verify(x => x.GetLastQuestionTypeAsync(
                atomId, 1, _mockContext.Object), Times.Once);

            // Verify service was called with last question type
            _mockQuestionGenerationService.Verify(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, lastQuestionType, It.IsAny<List<string>>(), _mockContext.Object), Times.Once);
        }

        [Fact]
        public async Task GetLevel1QuestionAsync_WhenServiceFails_FallsBackToLocalGeneration()
        {
            // Arrange
            var atomId = "test-atom-id";
            var sessionId = "test-session-id";
            var atomContent = "The print() function in Python displays output to the screen.";
            
            var atom = new Atom
            {
                AtomId = atomId,
                Content = atomContent,
                UserId = "test-user",
                NoteId = "test-note"
            };

            var preferences = new Level1QuestionPreferencesRequest();

            // Setup mocks
            _mockAtomRepository.Setup(x => x.GetByIdAsync(atomId))
                .ReturnsAsync(atom);

            _mockReviewSessionRepository.Setup(x => x.GetLastQuestionTypeAsync(atomId, 1, _mockContext.Object))
                .ReturnsAsync((string)null);

            // Make the service throw an exception
            _mockQuestionGenerationService.Setup(x => x.GenerateLevel1QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<List<string>>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new Exception("Service unavailable"));

            // Act
            var result = await _handler.GetLevel1QuestionAsync(sessionId, atomId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.NotNull(result.QuestionType);
            Assert.NotNull(result.QuestionText);
            Assert.NotNull(result.CorrectAnswer);

            // Verify service was attempted
            _mockQuestionGenerationService.Verify(x => x.GenerateLevel1QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<List<string>>(), It.IsAny<ILambdaContext>()), Times.Once);
        }

        [Fact]
        public async Task SubmitLevel1ResponseAsync_SavesResponseAndUpdatesProgress()
        {
            // Arrange
            var sessionId = "test-session-id";
            var atomId = "test-atom-id";
            
            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = "print()",
                ResponseTimeMs = 5000,
                RequestedHint = false,
                Notes = "Easy question"
            };

            var levelResponse = new SubmitLevelResponseResponse
            {
                IsCorrect = true,
                Feedback = "Correct!",
                Score = 100
            };

            var currentProgress = new Level1SessionProgress
            {
                CurrentAtomIndex = 0,
                TotalAtoms = 5,
                CompletedAtoms = 1,
                CorrectAnswers = 0,
                TotalAnswers = 0
            };

            // Setup mocks
            _mockLevelReviewSessionService.Setup(x => x.SubmitLevelResponseAsync(
                sessionId, It.IsAny<SubmitLevelResponseRequest>(), _mockContext.Object))
                .ReturnsAsync(levelResponse);

            _mockReviewSessionRepository.Setup(x => x.GetLevel1SessionProgressAsync(sessionId, _mockContext.Object))
                .ReturnsAsync(currentProgress);

            // Act
            var result = await _handler.SubmitLevel1ResponseAsync(sessionId, request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.IsCorrect);
            Assert.Equal("Correct!", result.Feedback);
            Assert.Equal(100, result.Score);

            // Verify response was saved
            _mockReviewSessionRepository.Verify(x => x.SaveLevel1ResponseAsync(
                sessionId, atomId, request, _mockContext.Object), Times.Once);

            // Verify progress was updated
            _mockReviewSessionRepository.Verify(x => x.UpdateLevel1SessionProgressAsync(
                sessionId, It.Is<Level1SessionProgress>(p => p.TotalAnswers == 1 && p.CorrectAnswers == 1), _mockContext.Object), Times.Once);
        }

        [Fact]
        public async Task SubmitLevel1ResponseAsync_WithNonExistentAtom_ShouldThrowKeyNotFoundException()
        {
            // Arrange
            var sessionId = "test-session-id";
            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = "non-existent-atom-id",
                UserAnswer = "Option A",
                ResponseTimeMs = 5000,
                RequestedHint = false,
                Notes = "Test response"
            };

            // Mock the level review session service to throw KeyNotFoundException for non-existent atom
            _mockLevelReviewSessionService
                .Setup(x => x.SubmitLevelResponseAsync(sessionId, It.IsAny<SubmitLevelResponseRequest>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new KeyNotFoundException($"Atom {request.AtomId} not found"));

            // Act & Assert
            var exception = await Assert.ThrowsAsync<KeyNotFoundException>(
                () => _handler.SubmitLevel1ResponseAsync(sessionId, request, _mockContext.Object)
            );

            _output.WriteLine($"Exception message: {exception.Message}");
            Assert.Contains("not found", exception.Message);
        }

        [Fact]
        public async Task HandleSubmitResponseAsync_WithNonExistentAtom_ShouldReturn500Error()
        {
            // Arrange
            var sessionId = "test-session-id";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(new SubmitLevel1ResponseRequest
                {
                    AtomId = "non-existent-atom-id",
                    UserAnswer = "Option A",
                    ResponseTimeMs = 5000,
                    RequestedHint = false,
                    Notes = "Test response"
                })
            };

            var path = $"/reviews/level1/sessions/{sessionId}/responses";

            // Mock the level review session service to throw KeyNotFoundException for non-existent atom
            _mockLevelReviewSessionService
                .Setup(x => x.SubmitLevelResponseAsync(sessionId, It.IsAny<SubmitLevelResponseRequest>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new KeyNotFoundException("Atom non-existent-atom-id not found"));

            // Act
            var result = await _handler.HandleSubmitResponseAsync(path, request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
            _output.WriteLine($"Response body: {result.Body}");
        }
    }
}
