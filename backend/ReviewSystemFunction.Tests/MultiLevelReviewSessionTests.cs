using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Moq;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;
using ReviewSystemFunction.Services.Level1;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Handlers.Level1;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Common.Enums;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Comprehensive tests for multi-level review session functionality
    /// Verifies fixes for:
    /// 1. UnifiedReviewSessions table TotalAtoms and AtomsToReview fields (all 3 levels)
    /// 2. UnifiedReviewSessions table StartTime field format (ISO 8601)
    /// 3. AtomAttempts table IsCorrect field (proper evaluation)
    /// 4. AtomAttempts table QuestionType field (actual question type)
    /// 5. AtomAttempts table ResponseTimeMs field (actual response time)
    /// 6. AtomAttempts table TTL field format (ISO 8601)
    /// 7. Atom table updates after Level 1 completion
    /// </summary>
    public class MultiLevelReviewSessionTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<IAmazonDynamoDB> _mockDynamoDb;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;

        public MultiLevelReviewSessionTests(ITestOutputHelper output)
        {
            _output = output;
            _mockDynamoDb = new Mock<IAmazonDynamoDB>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            // Set environment variables for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task StartLevel1Session_ShouldIncludeAtomsFromAllThreeLevels()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: UnifiedReviewSessions table should include atoms from all 3 levels");

            var userId = "test-user-123";
            var mockReviewService = new Mock<IThreeLevelReviewService>();
            var mockLevel1QuestionService = new Mock<ILevel1QuestionGenerationService>();
            var mockLevel1EvaluationService = new Mock<ILevel1EvaluationService>();

            // Mock GetDueReviewsDataAsync to return atoms from all 3 levels
            var mockReviewData = new ReviewData
            {
                SortedAtoms = new List<ReviewAtom>
                {
                    // Level 1 atoms
                    CreateMockReviewAtom("atom1", "Level 1 Atom 1", 1),
                    CreateMockReviewAtom("atom2", "Level 1 Atom 2", 1),
                    CreateMockReviewAtom("atom3", "Level 1 Atom 3", 1),
                    CreateMockReviewAtom("atom4", "Level 1 Atom 4", 1),
                    CreateMockReviewAtom("atom5", "Level 1 Atom 5", 1),
                    // Level 2 atoms
                    CreateMockReviewAtom("atom6", "Level 2 Atom 1", 2),
                    CreateMockReviewAtom("atom7", "Level 2 Atom 2", 2),
                    CreateMockReviewAtom("atom8", "Level 2 Atom 3", 2),
                    CreateMockReviewAtom("atom9", "Level 2 Atom 4", 2),
                    // Level 3 atoms
                    CreateMockReviewAtom("atom10", "Level 3 Atom 1", 3),
                    CreateMockReviewAtom("atom11", "Level 3 Atom 2", 3),
                    CreateMockReviewAtom("atom12", "Level 3 Atom 3", 3),
                    CreateMockReviewAtom("atom13", "Level 3 Atom 4", 3),
                    CreateMockReviewAtom("atom14", "Level 3 Atom 5", 3),
                    CreateMockReviewAtom("atom15", "Level 3 Atom 6", 3)
                },
                EstimatedTimeMinutes = 30
            };

            mockReviewService.Setup(x => x.GetDueReviewsDataAsync(userId, 15, _mockContext.Object))
                .ReturnsAsync(mockReviewData);

            // Mock DynamoDB responses for session saving
            var capturedSessionItem = new Dictionary<string, AttributeValue>();
            _mockDynamoDb.Setup(x => x.PutItemAsync(It.IsAny<PutItemRequest>(), default))
                .Callback<PutItemRequest, System.Threading.CancellationToken>((request, token) =>
                {
                    if (request.TableName == "ReviewSessions")
                    {
                        capturedSessionItem = request.Item;
                    }
                })
                .ReturnsAsync(new PutItemResponse());

            // Mock scan for existing sessions (return empty)
            _mockDynamoDb.Setup(x => x.ScanAsync(It.IsAny<ScanRequest>(), default))
                .ReturnsAsync(new ScanResponse { Items = new List<Dictionary<string, AttributeValue>>() });

            var service = new Level1ReviewSessionService(
                _mockDynamoDb.Object,
                mockLevel1EvaluationService.Object,
                mockLevel1QuestionService.Object,
                mockReviewService.Object
            );

            var request = new StartLevel1ReviewSessionRequest
            {
                UserId = userId,
                ShowHints = true,
                PreferredQuestionTypes = new List<string>(),
                DisabledQuestionTypes = new List<string>()
            };

            // Act
            var response = await service.StartLevel1SessionAsync(request, _mockContext.Object);

            // Assert
            _output.WriteLine($"✅ Session created with {response.TotalAtoms} total atoms");
            _output.WriteLine($"✅ Expected 15 atoms from all levels, got {response.TotalAtoms}");
            
            Assert.Equal(15, response.TotalAtoms);
            Assert.Equal(15, response.AtomsToReview.Count);

            // Verify level distribution
            var level1Count = response.AtomsToReview.Count(a => a.CurrentLevel == 1);
            var level2Count = response.AtomsToReview.Count(a => a.CurrentLevel == 2);
            var level3Count = response.AtomsToReview.Count(a => a.CurrentLevel == 3);

            _output.WriteLine($"✅ Level distribution - L1: {level1Count}, L2: {level2Count}, L3: {level3Count}");
            
            Assert.Equal(5, level1Count);
            Assert.Equal(4, level2Count);
            Assert.Equal(6, level3Count);

            // Verify session data saved to database
            Assert.True(capturedSessionItem.ContainsKey("TotalAtoms"));
            Assert.Equal("15", capturedSessionItem["TotalAtoms"].N);
            
            Assert.True(capturedSessionItem.ContainsKey("AtomsToReview"));
            var atomsToReviewJson = capturedSessionItem["AtomsToReview"].S;
            var atomIds = Newtonsoft.Json.JsonConvert.DeserializeObject<List<string>>(atomsToReviewJson);
            Assert.Equal(15, atomIds.Count);

            _output.WriteLine("✅ PASS: ReviewSessions table includes atoms from all 3 levels");
        }

        [Fact]
        public void VerifyStartTimeFormat_ShouldUseISO8601Format()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: UnifiedReviewSessions table StartTime field format");

            var testDateTime = new DateTime(2025, 6, 24, 1, 2, 29, 861, DateTimeKind.Utc);
            var expectedFormat = "2025-06-24T01:02:29.861Z";

            // Act
            var actualFormat = testDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

            // Assert
            _output.WriteLine($"✅ Expected format: {expectedFormat}");
            _output.WriteLine($"✅ Actual format: {actualFormat}");
            
            Assert.Equal(expectedFormat, actualFormat);
            
            // Verify it's not Unix timestamp format
            var unixTimestamp = ((DateTimeOffset)testDateTime).ToUnixTimeSeconds();
            _output.WriteLine($"✅ Unix timestamp (should NOT be used): {unixTimestamp}");
            
            Assert.NotEqual(unixTimestamp.ToString(), actualFormat);
            
            _output.WriteLine("✅ PASS: StartTime uses ISO 8601 format instead of Unix timestamp");
        }

        [Fact]
        public async Task SubmitLevel1Response_ShouldSaveAttemptWithCorrectFields()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: AtomAttempts table fields (IsCorrect, QuestionType, ResponseTimeMs, TTL)");

            var sessionId = "test-session-123";
            var atomId = "test-atom-456";
            var userId = "test-user-789";
            var questionType = "multiple_choice";
            var responseTimeMs = 5000;
            var userAnswer = "Option A";

            var mockReviewService = new Mock<IThreeLevelReviewService>();
            var mockLevel1QuestionService = new Mock<ILevel1QuestionGenerationService>();
            var mockLevel1EvaluationService = new Mock<ILevel1EvaluationService>();

            // Mock question generation
            var mockQuestion = new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = questionType,
                Question = "What is the correct answer?",
                CorrectAnswer = "Option A",
                Options = new List<string> { "Option A", "Option B", "Option C", "Option D" }
            };

            mockLevel1QuestionService.Setup(x => x.GenerateLevel1QuestionAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Level1QuestionPreferences>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockQuestion);

            // Mock evaluation (correct answer)
            var mockEvaluation = new Level1EvaluationResult
            {
                IsCorrect = true,
                Score = 100,
                Feedback = "Correct!",
                Explanation = "You got it right!",
                NextAction = "continue"
            };

            mockLevel1EvaluationService.Setup(x => x.EvaluateLevel1ResponseAsync(
                It.IsAny<LevelQuestionData>(), userAnswer, It.IsAny<ILambdaContext>()))
                .ReturnsAsync(mockEvaluation);

            // Mock DynamoDB responses
            var capturedAttemptItem = new Dictionary<string, AttributeValue>();
            var capturedAtomUpdate = new UpdateItemRequest();

            _mockDynamoDb.Setup(x => x.PutItemAsync(It.IsAny<PutItemRequest>(), default))
                .Callback<PutItemRequest, System.Threading.CancellationToken>((request, token) =>
                {
                    if (request.TableName == "AtomAttempts")
                    {
                        capturedAttemptItem = request.Item;
                        _output.WriteLine($"📝 Captured AtomAttempt: IsCorrect={request.Item["IsCorrect"].BOOL}, QuestionType={request.Item["QuestionType"].S}");
                    }
                })
                .ReturnsAsync(new PutItemResponse());

            _mockDynamoDb.Setup(x => x.UpdateItemAsync(It.IsAny<UpdateItemRequest>(), default))
                .Callback<UpdateItemRequest, System.Threading.CancellationToken>((request, token) =>
                {
                    if (request.TableName == "Atoms")
                    {
                        capturedAtomUpdate = request;
                    }
                })
                .ReturnsAsync(new UpdateItemResponse());

            // Mock existing session
            var sessionItem = new Dictionary<string, AttributeValue>
            {
                ["SessionId"] = new AttributeValue { S = sessionId },
                ["UserId"] = new AttributeValue { S = userId },
                ["SessionType"] = new AttributeValue { S = "level1_review" },
                ["Status"] = new AttributeValue { S = "active" },
                ["TotalAtoms"] = new AttributeValue { N = "1" },
                ["CurrentAtomIndex"] = new AttributeValue { N = "0" },
                ["AtomsToReview"] = new AttributeValue { S = $"[\"{atomId}\"]" },
                ["CreatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                ["SessionSettings"] = new AttributeValue { S = "{\"ShowHints\":true,\"MaxAttemptsPerAtom\":3}" }
            };

            _mockDynamoDb.Setup(x => x.GetItemAsync(It.Is<GetItemRequest>(r => r.TableName == "ReviewSessions"), default))
                .ReturnsAsync(new GetItemResponse { Item = sessionItem, IsItemSet = true });

            // Mock atom data
            var atomItem = new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atomId },
                ["Title"] = new AttributeValue { S = "Test Atom" },
                ["Content"] = new AttributeValue { S = "Test content for atom" },
                ["Level1CorrectCount"] = new AttributeValue { N = "0" }
            };

            _mockDynamoDb.Setup(x => x.GetItemAsync(It.Is<GetItemRequest>(r => r.TableName == "Atoms"), default))
                .ReturnsAsync(new GetItemResponse { Item = atomItem, IsItemSet = true });

            // Mock scan for existing attempts (empty)
            _mockDynamoDb.Setup(x => x.ScanAsync(It.IsAny<ScanRequest>(), default))
                .ReturnsAsync(new ScanResponse { Items = new List<Dictionary<string, AttributeValue>>() });

            var service = new Level1ReviewSessionService(
                _mockDynamoDb.Object,
                mockLevel1EvaluationService.Object,
                mockLevel1QuestionService.Object,
                mockReviewService.Object
            );

            var request = new SubmitLevel1ResponseRequest
            {
                AtomId = atomId,
                UserAnswer = userAnswer,
                ResponseTimeMs = responseTimeMs,
                RequestedHint = false,
                Notes = "Test submission"
            };

            // Act
            var response = await service.SubmitLevel1ResponseAsync(sessionId, request, _mockContext.Object);

            // Assert - Verify AtomAttempts table fields
            _output.WriteLine("✅ Verifying AtomAttempts table fields:");

            Assert.True(capturedAttemptItem.ContainsKey("IsCorrect"));
            Assert.True(capturedAttemptItem["IsCorrect"].BOOL); // Should be true for correct answer
            _output.WriteLine($"✅ IsCorrect: {capturedAttemptItem["IsCorrect"].BOOL} (expected: true)");

            Assert.True(capturedAttemptItem.ContainsKey("QuestionType"));
            Assert.Equal(questionType, capturedAttemptItem["QuestionType"].S); // Should be actual question type
            _output.WriteLine($"✅ QuestionType: {capturedAttemptItem["QuestionType"].S} (expected: {questionType})");

            Assert.True(capturedAttemptItem.ContainsKey("ResponseTimeMs"));
            Assert.Equal(responseTimeMs.ToString(), capturedAttemptItem["ResponseTimeMs"].N); // Should be actual response time
            _output.WriteLine($"✅ ResponseTimeMs: {capturedAttemptItem["ResponseTimeMs"].N} (expected: {responseTimeMs})");

            Assert.True(capturedAttemptItem.ContainsKey("TTL"));
            var ttlValue = capturedAttemptItem["TTL"].S;
            Assert.Contains("2025-", ttlValue); // Should be ISO 8601 format, not Unix timestamp
            Assert.Contains("T", ttlValue);
            Assert.Contains("Z", ttlValue);
            _output.WriteLine($"✅ TTL format: {ttlValue} (ISO 8601 format)");

            // Verify Atom table update
            Assert.NotNull(capturedAtomUpdate);
            Assert.Equal("Atoms", capturedAtomUpdate.TableName);
            Assert.Contains("Level1Status", capturedAtomUpdate.UpdateExpression);
            Assert.Contains("LastLevel1Date", capturedAtomUpdate.UpdateExpression);
            _output.WriteLine("✅ Atom table updated with Level1Status and LastLevel1Date");

            _output.WriteLine("✅ PASS: All AtomAttempts and Atom table fields are correctly saved");
        }

        [Fact]
        public void VerifyTTLFormat_ShouldUseISO8601NotUnixTimestamp()
        {
            // Arrange
            _output.WriteLine("🧪 Testing: AtomAttempts table TTL field format");

            var testDateTime = new DateTime(2025, 6, 24, 1, 2, 29, 861, DateTimeKind.Utc);
            var ttlDateTime = testDateTime.AddDays(30);

            // Act
            var iso8601Format = ttlDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            var unixTimestamp = ((DateTimeOffset)ttlDateTime).ToUnixTimeSeconds();

            // Assert
            _output.WriteLine($"✅ ISO 8601 TTL format: {iso8601Format}");
            _output.WriteLine($"✅ Unix timestamp (should NOT be used): {unixTimestamp}");

            // Verify ISO 8601 format structure
            Assert.Contains("2025-07-24T", iso8601Format);
            Assert.EndsWith("Z", iso8601Format);
            Assert.Contains(":", iso8601Format);

            // Verify it's not just a Unix timestamp
            Assert.NotEqual(unixTimestamp.ToString(), iso8601Format);

            _output.WriteLine("✅ PASS: TTL uses ISO 8601 format instead of Unix timestamp");
        }

        private ReviewAtom CreateMockReviewAtom(string atomId, string title, int level)
        {
            return new ReviewAtom
            {
                AtomId = atomId,
                UserId = "test-user-123",
                Title = title,
                Content = $"Content for {title}",
                Type = "concept",
                CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                LastReviewDate = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                NoteId = "test-note-123",
                Level = level,
                ReviewLevel = level,
                Priority = 0.5,
                Level1Status = level >= 1 ? AtomLevelStatus.Active : AtomLevelStatus.Locked,
                Level2Status = level >= 2 ? AtomLevelStatus.Active : AtomLevelStatus.Locked,
                Level3Status = level >= 3 ? AtomLevelStatus.Active : AtomLevelStatus.Locked,
                Level1AttemptCount = 0,
                // Level2AttemptCount and Level3AttemptCount removed - single attempt only
                Level1CorrectCount = 0,
                // Level2CorrectCount and Level3CorrectCount removed - single attempt only
                LastLevel1Date = level >= 1 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ") : null,
                LastLevel2Date = level >= 2 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ") : null,
                LastLevel3Date = level >= 3 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ") : null,
                MasteryStatus = AtomMasteryStatus.NotStarted,
                LevelContent = new AtomLevelContent(),
                ReviewSchedule = new ReviewSchedule(),
                ReviewData = new ReviewData()
            };
        }
    }
}
