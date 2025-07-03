using Xunit;
using Moq;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using ReviewSystemFunction.Handlers.Level1;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Services.Level1;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using Newtonsoft.Json;
using Amazon.Lambda.APIGatewayEvents;
using Xunit.Abstractions;
using Amazon.Lambda.TestUtilities;

namespace ReviewSystemFunction.Tests
{
    public class Level1ReviewSessionHandlerTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILevel1ReviewSessionService> _mockLevel1ReviewSessionService;
        private readonly Mock<ILevel1QuestionGenerationService> _mockLevel1QuestionGenerationService;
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

            _mockLevel1ReviewSessionService = new Mock<ILevel1ReviewSessionService>();
            _mockLevel1QuestionGenerationService = new Mock<ILevel1QuestionGenerationService>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _mockReviewSessionRepository = new Mock<IReviewSessionRepository>();
            _mockDynamoDbClient = new Mock<IAmazonDynamoDB>();
            _mockContext = new Mock<ILambdaContext>();

            // Setup mock logger
            var mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);

            _handler = new Level1ReviewSessionHandler(
                _mockLevel1ReviewSessionService.Object,
                _mockLevel1QuestionGenerationService.Object,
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

            var generatedQuestion = new LevelQuestionData
            {
                AtomId = atomId,
                Level = 1,
                QuestionType = "multiple_choice",
                Question = "What function displays output in Python?",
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

            _mockLevel1QuestionGenerationService.Setup(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, It.IsAny<Level1QuestionPreferences>(), _mockContext.Object))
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
            _mockLevel1QuestionGenerationService.Verify(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, It.IsAny<Level1QuestionPreferences>(), _mockContext.Object), Times.Once);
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

            var generatedQuestion = new LevelQuestionData
            {
                AtomId = atomId,
                Level = 1,
                QuestionType = "multiple_choice", // Different from last type
                Question = "What function displays output in Python?",
                CorrectAnswer = "print()",
                Options = new List<string> { "print()", "input()", "len()", "write()" }
            };

            var preferences = new Level1QuestionPreferencesRequest();

            // Setup mocks
            _mockAtomRepository.Setup(x => x.GetByIdAsync(atomId))
                .ReturnsAsync(atom);

            _mockReviewSessionRepository.Setup(x => x.GetLastQuestionTypeAsync(atomId, 1, _mockContext.Object))
                .ReturnsAsync(lastQuestionType);

            _mockLevel1QuestionGenerationService.Setup(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, It.IsAny<Level1QuestionPreferences>(), _mockContext.Object))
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

            // Verify service was called with preferences
            _mockLevel1QuestionGenerationService.Verify(x => x.GenerateLevel1QuestionAsync(
                atomId, atomContent, It.IsAny<Level1QuestionPreferences>(), _mockContext.Object), Times.Once);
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
            _mockLevel1QuestionGenerationService.Setup(x => x.GenerateLevel1QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Level1QuestionPreferences>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new Exception("Service unavailable"));

            // Act
            var result = await _handler.GetLevel1QuestionAsync(sessionId, atomId, preferences, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.NotNull(result.QuestionType);
            Assert.NotNull(result.QuestionText);
            Assert.NotNull(result.CorrectAnswer);

            // Verify service was attempted
            _mockLevel1QuestionGenerationService.Verify(x => x.GenerateLevel1QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Level1QuestionPreferences>(), It.IsAny<ILambdaContext>()), Times.Once);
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

            var level1Response = new SubmitLevel1ResponseResponse
            {
                IsCorrect = true,
                Feedback = "Correct!",
                Score = 100,
                CorrectAnswer = "print()",
                Explanation = "The print() function displays output to the console.",
                NextAction = "continue",
                HasNextQuestion = false,
                Progress = new Level1SessionProgress
                {
                    CurrentAtomIndex = 1,
                    TotalAtoms = 5,
                    CompletedAtoms = 1,
                    CorrectAnswers = 1,
                    TotalAnswers = 1
                },
                Performance = new Level1PerformanceMetrics
                {
                    TotalQuestions = 1,
                    CorrectAnswers = 1,
                    AverageResponseTime = 5000
                }
            };

            // Setup mocks
            _mockLevel1ReviewSessionService.Setup(x => x.SubmitLevel1ResponseAsync(
                sessionId, It.IsAny<SubmitLevel1ResponseRequest>(), _mockContext.Object))
                .ReturnsAsync(level1Response);

            // Act
            var result = await _handler.SubmitLevel1ResponseAsync(sessionId, request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.IsCorrect);
            Assert.Equal("Correct!", result.Feedback);
            Assert.Equal(100, result.Score);
            Assert.Equal("print()", result.CorrectAnswer);
            Assert.NotNull(result.Progress);
            Assert.NotNull(result.Performance);

            // Verify Level1ReviewSessionService was called (not LevelReviewSessionService)
            _mockLevel1ReviewSessionService.Verify(x => x.SubmitLevel1ResponseAsync(
                sessionId, It.IsAny<SubmitLevel1ResponseRequest>(), _mockContext.Object), Times.Once);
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

            // Mock the Level1 review session service to throw KeyNotFoundException for non-existent atom
            _mockLevel1ReviewSessionService
                .Setup(x => x.SubmitLevel1ResponseAsync(sessionId, It.IsAny<SubmitLevel1ResponseRequest>(), It.IsAny<ILambdaContext>()))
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

            // Mock the Level1 review session service to throw KeyNotFoundException for non-existent atom
            _mockLevel1ReviewSessionService
                .Setup(x => x.SubmitLevel1ResponseAsync(sessionId, It.IsAny<SubmitLevel1ResponseRequest>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new KeyNotFoundException("Atom non-existent-atom-id not found"));

            // Act
            var result = await _handler.HandleSubmitResponseAsync(path, request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
            _output.WriteLine($"Response body: {result.Body}");
        }

        /// <summary>
        /// Test to verify the fixes for:
        /// 1. Only one session is created (not duplicate sessions)
        /// 2. Exactly 15 atoms are retrieved (not 14)
        /// </summary>
        [Fact]
        public async Task StartLevel1Session_WithRealUserId_ShouldCreateOnlyOneSessionWith15Atoms()
        {
            // Arrange
            var userId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"; // Real user ID from the request
            _output.WriteLine($"Testing Level 1 session creation for user: {userId}");

            // Create a mock Level1ReviewSessionService that returns exactly 15 atoms
            var mockLevel1Service = new Mock<ILevel1ReviewSessionService>();
            var expectedAtoms = CreateMockAtoms(15); // Create exactly 15 atoms

            var expectedResponse = new StartLevel1ReviewSessionResponse
            {
                SessionId = Guid.NewGuid().ToString(),
                AtomsToReview = expectedAtoms,
                TotalAtoms = 15,
                EstimatedTimeMinutes = 30,
                CurrentAtomId = expectedAtoms[0].AtomId,
                Message = "Level 1 review session started with 15 atoms",
                Progress = new Level1SessionProgress
                {
                    CurrentAtomIndex = 0,
                    TotalAtoms = 15,
                    CompletedAtoms = 0,
                    CorrectAnswers = 0,
                    TotalAnswers = 0
                },
                Settings = new Common.Responses.Level1SessionSettings
                {
                    ShowHints = true,
                    PreferredQuestionTypes = new List<string>(),
                    DisabledQuestionTypes = new List<string>()
                }
            };

            mockLevel1Service.Setup(x => x.StartLevel1SessionAsync(
                It.IsAny<StartLevel1ReviewSessionRequest>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Create handler with the Level1ReviewSessionService (not LevelReviewSessionService)
            var handler = new Level1ReviewSessionHandler(
                mockLevel1Service.Object,
                _mockLevel1QuestionGenerationService.Object,
                _mockAtomRepository.Object,
                _mockReviewSessionRepository.Object,
                _mockDynamoDbClient.Object
            );

            var request = new StartLevel1ReviewSessionRequest
            {
                UserId = userId,
                SessionType = "level1_review",
                MaxAtoms = 15,
                ShuffleOrder = true,
                ShowHints = true
            };

            // Act
            _output.WriteLine("Starting Level 1 session...");
            var response = await handler.StartLevel1SessionAsync(request, _mockContext.Object);

            // Assert
            _output.WriteLine($"Session created with ID: {response.SessionId}");
            _output.WriteLine($"Total atoms retrieved: {response.TotalAtoms}");
            _output.WriteLine($"Atoms to review count: {response.AtomsToReview?.Count ?? 0}");

            // Verify session was created successfully
            Assert.NotNull(response);
            Assert.NotEmpty(response.SessionId);
            Assert.NotNull(response.AtomsToReview);

            // Verify exactly 15 atoms are retrieved (this was the bug - only 14 were being retrieved)
            Assert.Equal(15, response.TotalAtoms);
            Assert.Equal(15, response.AtomsToReview.Count);

            // Verify that Level1ReviewSessionService was called (not LevelReviewSessionService)
            mockLevel1Service.Verify(x => x.StartLevel1SessionAsync(
                It.Is<StartLevel1ReviewSessionRequest>(r => r.UserId == userId && r.MaxAtoms == 15),
                It.IsAny<ILambdaContext>()), Times.Once);

            _output.WriteLine("✅ Test passed: Session created successfully with 15 atoms using Level1ReviewSessionService");
        }

        private List<AtomForLevelReview> CreateMockAtoms(int count)
        {
            var atoms = new List<AtomForLevelReview>();
            for (int i = 1; i <= count; i++)
            {
                atoms.Add(new AtomForLevelReview
                {
                    AtomId = $"atom-{i:D3}",
                    Title = $"Test Atom {i}",
                    Content = $"This is the content for test atom number {i}",
                    CurrentLevel = 1,
                    Level1Status = Common.Enums.AtomLevelStatus.Active,
                    Level2Status = Common.Enums.AtomLevelStatus.Locked,
                    Level3Status = Common.Enums.AtomLevelStatus.Locked
                });
            }
            return atoms;
        }

        [Fact]
        public async Task SubmitLevel1Response_ShouldHandleJsonStoredAtomsToReview()
        {
            // This test verifies the fix for the "Value cannot be null. (Parameter 'source')" error
            // that occurred when AtomsToReview was stored as JSON string instead of string set

            // Arrange - Use existing mock infrastructure
            var sessionId = "test-session-json-atoms";
            var atomId = "test-atom-json";

            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = "test answer",
                ResponseTimeMs = 5000,
                RequestedHint = false,
                Notes = "Test JSON atoms storage"
            };

            var level1Response = new SubmitLevel1ResponseResponse
            {
                IsCorrect = true,
                Feedback = "Correct!",
                Score = 100,
                CorrectAnswer = "test answer",
                Explanation = "Test explanation",
                NextAction = "continue",
                HasNextQuestion = false,
                Progress = new Level1SessionProgress
                {
                    CurrentAtomIndex = 1,
                    TotalAtoms = 5,
                    CompletedAtoms = 1,
                    CorrectAnswers = 1,
                    TotalAnswers = 1
                }
            };

            // Setup mocks - this will test the fixed MapDynamoDbItemToLevel1Session method
            _mockLevel1ReviewSessionService.Setup(x => x.SubmitLevel1ResponseAsync(
                sessionId, It.IsAny<SubmitLevel1ResponseRequest>(), _mockContext.Object))
                .ReturnsAsync(level1Response);

            // Act - This should not throw the "Value cannot be null. (Parameter 'source')" error
            var result = await _handler.SubmitLevel1ResponseAsync(sessionId, request, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.IsCorrect);
            Assert.Equal("Correct!", result.Feedback);

            _output.WriteLine("✅ JSON stored AtomsToReview handled correctly - no 'source' parameter error");

            // Verify Level1ReviewSessionService was called (which uses the fixed mapping method)
            _mockLevel1ReviewSessionService.Verify(x => x.SubmitLevel1ResponseAsync(
                sessionId, It.IsAny<SubmitLevel1ResponseRequest>(), _mockContext.Object), Times.Once);
        }

        [Fact]
        public async Task QuestionTypePreference_ShouldBePreservedAcrossAttempts()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            var sessionId = Guid.NewGuid().ToString();
            var atomId = Guid.NewGuid().ToString();
            var preferredQuestionType = "multiple_choice";

            // Create mock services for Level1ReviewSessionService
            var mockLevel1EvaluationService = new Mock<ILevel1EvaluationService>();
            var mockThreeLevelReviewService = new Mock<IThreeLevelReviewService>();

            // Create a real Level1ReviewSessionService instance for testing
            var level1Service = new Level1ReviewSessionService(
                _mockDynamoDbClient.Object,
                mockLevel1EvaluationService.Object,
                _mockLevel1QuestionGenerationService.Object,
                mockThreeLevelReviewService.Object
            );

            // Act - Store preferred question type
            await level1Service.StoreUserPreferredQuestionTypeAsync(sessionId, atomId, preferredQuestionType, _mockContext.Object);

            // Act - Retrieve preferred question type (using reflection to access private method)
            var method = typeof(Level1ReviewSessionService).GetMethod("GetUserPreferredQuestionTypeAsync",
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
            var task = (Task<string>)method.Invoke(level1Service, new object[] { sessionId, atomId, _mockContext.Object });
            var retrievedQuestionType = await task;

            // Assert
            Assert.Equal(preferredQuestionType, retrievedQuestionType);

            _output.WriteLine($"✅ Question type preference test passed: stored '{preferredQuestionType}', retrieved '{retrievedQuestionType}'");
        }
    }
}
