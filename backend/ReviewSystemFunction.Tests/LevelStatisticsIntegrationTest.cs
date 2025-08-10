using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Xunit;
using Xunit.Abstractions;
using Common.Models;
using Common.Responses;
using Common.Helpers;
using Moq;

namespace ReviewSystemFunction.Tests
{
    public class LevelStatisticsIntegrationTest
    {
        private readonly ITestOutputHelper _output;

        public LevelStatisticsIntegrationTest(ITestOutputHelper output)
        {
            _output = output;

            // Set environment variable for AWS region
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public void ReviewAtom_WithLevelStatistics_ShouldHaveCorrectStructure()
        {
            // Arrange - Create a mock ReviewAtom with level statistics
            var reviewAtom = CreateMockReviewAtomWithLevelStatistics();

            // Assert
            Assert.NotNull(reviewAtom.LevelStatistics);

            var stats = reviewAtom.LevelStatistics;

            // Test level statistics structure
            Assert.True(stats.CurrentLevel >= 1 && stats.CurrentLevel <= 3);
            Assert.Equal(3, stats.MaxLevel);
            Assert.True(stats.Level1Mastery >= 0.0 && stats.Level1Mastery <= 1.0);
            Assert.True(stats.Level2Mastery >= 0.0 && stats.Level2Mastery <= 1.0);
            Assert.True(stats.Level3Mastery >= 0.0 && stats.Level3Mastery <= 1.0);

            // Test progression status
            Assert.Contains(stats.Level1Status, new[] { "not_started", "in_progress", "completed", "failed" });
            Assert.Contains(stats.Level2Status, new[] { "locked", "not_started", "in_progress", "completed", "failed" });
            Assert.Contains(stats.Level3Status, new[] { "locked", "not_started", "in_progress", "completed", "failed" });

            // Test mastery percentage calculation
            Assert.True(stats.MasteryPercentage >= 0 && stats.MasteryPercentage <= 100);

            _output.WriteLine($"Mock atom level statistics:");
            _output.WriteLine($"  Current Level: {stats.CurrentLevel}");
            _output.WriteLine($"  Level 1 Mastery: {stats.Level1Mastery:P}");
            _output.WriteLine($"  Level 2 Mastery: {stats.Level2Mastery:P}");
            _output.WriteLine($"  Level 3 Mastery: {stats.Level3Mastery:P}");
            _output.WriteLine($"  Overall Mastery: {stats.MasteryPercentage}%");
            _output.WriteLine($"  Level 1 Status: {stats.Level1Status}");
            _output.WriteLine($"  Level 2 Status: {stats.Level2Status}");
            _output.WriteLine($"  Level 3 Status: {stats.Level3Status}");
            _output.WriteLine($"  Level 1 Attempts: {stats.Level1AttemptCount}");
            _output.WriteLine($"  Level 1 Correct: {stats.Level1CorrectCount}");
            _output.WriteLine($"  Best Level 1 Score: {stats.BestLevel1Score}");
            _output.WriteLine($"  Best Level 2 Score: {stats.BestLevel2Score}");
            _output.WriteLine($"  Last Level 3 Score: {stats.LastLevel3Score}");
            _output.WriteLine($"  Has Achieved Full Mastery: {stats.HasAchievedFullMastery}");
            _output.WriteLine($"  Level 3 Unlocked: {stats.Level3Unlocked}");
            _output.WriteLine($"  Level 3 Mastered: {stats.Level3Mastered}");

            if (!string.IsNullOrEmpty(stats.LastReviewDate))
            {
                _output.WriteLine($"  Last Review Date: {stats.LastReviewDate}");
            }
        }

        private ReviewAtom CreateMockReviewAtomWithLevelStatistics()
        {
            return new ReviewAtom
            {
                AtomId = "test-atom-123",
                UserId = "test-user-123",
                Title = "Test Atom with Level Statistics",
                Content = "This is a test atom with comprehensive level statistics for testing purposes.",
                Type = "concept",
                ImportanceScore = 0.8m,
                DifficultyScore = 0.6m,
                Tags = new List<string> { "test", "level-statistics" },
                CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                NoteId = "test-note-123",
                ReviewLevel = 2,
                LevelStatistics = new AtomLevelStatistics
                {
                    // Level 1 Statistics
                    Level1AttemptCount = 3,
                    Level1CorrectCount = 2,
                    LastLevel1QuestionType = "multiple_choice",
                    LastLevel1Date = "2024-01-15",
                    BestLevel1Score = 85,
                    Level1Mastery = 0.85,

                    // Level 2 Statistics
                    LastLevel2QuestionType = "essay",
                    LastLevel2Date = "2024-01-16",
                    BestLevel2Score = 78,
                    Level2Mastery = 0.78,
                    Level3Unlocked = true,

                    // Level 3 Statistics
                    LastLevel3QuestionType = "",
                    LastLevel3Date = "",
                    LastLevel3Score = 0,
                    Level3Mastery = 0.0,
                    Level3Mastered = false,

                    // Overall Mastery
                    HasAchievedFullMastery = false,

                    // Progression Status
                    Level1Status = "completed",
                    Level2Status = "in_progress",
                    Level3Status = "not_started",

                    // Current progression state
                    CurrentLevel = 2,
                    MaxLevel = 3,
                    LastReviewDate = "2024-01-16"
                }
            };
        }

        [Fact]
        public void LevelStatistics_MasteryPercentageCalculation_ShouldBeCorrect()
        {
            // Arrange
            var stats = new AtomLevelStatistics
            {
                Level1Mastery = 0.8,
                Level2Mastery = 0.6,
                Level3Mastery = 0.4,
                CurrentLevel = 2,
                MaxLevel = 3
            };

            // Act
            var percentage = stats.MasteryPercentage;

            // Assert
            var expectedPercentage = (int)((0.8 + 0.6 + 0.4) / 3.0 * 100);
            Assert.Equal(expectedPercentage, percentage);
            _output.WriteLine($"Mastery calculation: ({0.8} + {0.6} + {0.4}) / 3 * 100 = {percentage}%");
        }

        [Fact]
        public void LevelStatistics_ProgressionLogic_ShouldBeValid()
        {
            // Test Case 1: Level 1 in progress
            var stats1 = new AtomLevelStatistics
            {
                Level1Status = "in_progress",
                Level2Status = "locked",
                Level3Status = "locked",
                Level1Mastery = 0.5,
                Level2Mastery = 0.0,
                Level3Mastery = 0.0,
                Level3Unlocked = false,
                CurrentLevel = 1
            };

            Assert.Equal("in_progress", stats1.Level1Status);
            Assert.Equal("locked", stats1.Level2Status);
            Assert.False(stats1.Level3Unlocked);

            // Test Case 2: Level 1 completed, Level 2 unlocked
            var stats2 = new AtomLevelStatistics
            {
                Level1Status = "completed",
                Level2Status = "not_started",
                Level3Status = "locked",
                Level1Mastery = 0.85,
                Level2Mastery = 0.0,
                Level3Mastery = 0.0,
                Level3Unlocked = true,
                CurrentLevel = 2
            };

            Assert.Equal("completed", stats2.Level1Status);
            Assert.Equal("not_started", stats2.Level2Status);
            Assert.True(stats2.Level3Unlocked);

            // Test Case 3: Full mastery achieved
            var stats3 = new AtomLevelStatistics
            {
                Level1Status = "completed",
                Level2Status = "completed",
                Level3Status = "completed",
                Level1Mastery = 0.9,
                Level2Mastery = 0.85,
                Level3Mastery = 0.92,
                Level3Unlocked = true,
                Level3Mastered = true,
                HasAchievedFullMastery = true,
                CurrentLevel = 3
            };

            Assert.True(stats3.HasAchievedFullMastery);
            Assert.True(stats3.Level3Mastered);
            Assert.Equal("completed", stats3.Level3Status);

            _output.WriteLine("All progression logic tests passed");
        }

        [Fact]
        public void GetDueReviewsResponse_WithDifferentLevels_ShouldReturnCorrectCounts()
        {
            // Arrange - Create mock response with different level atoms
            var reviewResponse = CreateMockGetDueReviewsResponse();

            // Assert
            // Verify level counts add up to total
            var totalLevelCount = reviewResponse.Level1Count + reviewResponse.Level2Count + reviewResponse.Level3Count;
            Assert.True(totalLevelCount <= reviewResponse.TotalCount);

            _output.WriteLine($"Level distribution:");
            _output.WriteLine($"  Level 1: {reviewResponse.Level1Count} atoms");
            _output.WriteLine($"  Level 2: {reviewResponse.Level2Count} atoms");
            _output.WriteLine($"  Level 3: {reviewResponse.Level3Count} atoms");
            _output.WriteLine($"  Total: {reviewResponse.TotalCount} atoms");

            // Verify each atom has the correct review level
            foreach (var atom in reviewResponse.DueAtoms)
            {
                Assert.True(atom.ReviewLevel >= 1 && atom.ReviewLevel <= 3);
                Assert.NotNull(atom.LevelStatistics);
                Assert.Equal(atom.ReviewLevel, atom.LevelStatistics.CurrentLevel);
            }
        }

        private GetDueReviewsResponse CreateMockGetDueReviewsResponse()
        {
            var atoms = new List<ReviewAtom>
            {
                CreateMockReviewAtom(1, "completed", "not_started", "locked"),
                CreateMockReviewAtom(2, "completed", "in_progress", "not_started"),
                CreateMockReviewAtom(3, "completed", "completed", "completed"),
                CreateMockReviewAtom(1, "in_progress", "locked", "locked"),
                CreateMockReviewAtom(2, "completed", "completed", "not_started")
            };

            return new GetDueReviewsResponse
            {
                DueAtoms = atoms,
                TotalCount = atoms.Count,
                ReviewLimitReached = false,
                Level1Count = atoms.Count(a => a.ReviewLevel == 1),
                Level2Count = atoms.Count(a => a.ReviewLevel == 2),
                Level3Count = atoms.Count(a => a.ReviewLevel == 3),
                ServerTimeUtc = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UserTimezone = "UTC"
            };
        }

        private ReviewAtom CreateMockReviewAtom(int currentLevel, string level1Status, string level2Status, string level3Status)
        {
            return new ReviewAtom
            {
                AtomId = Guid.NewGuid().ToString(),
                UserId = "test-user-123",
                Title = $"Test Atom Level {currentLevel}",
                Content = $"Content for level {currentLevel} atom",
                Type = "concept",
                CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                NoteId = Guid.NewGuid().ToString(),
                ReviewLevel = currentLevel,
                LevelStatistics = new AtomLevelStatistics
                {
                    CurrentLevel = currentLevel,
                    MaxLevel = 3,
                    Level1Status = level1Status,
                    Level2Status = level2Status,
                    Level3Status = level3Status,
                    Level1Mastery = level1Status == "completed" ? 0.85 : level1Status == "in_progress" ? 0.5 : 0.0,
                    Level2Mastery = level2Status == "completed" ? 0.80 : level2Status == "in_progress" ? 0.4 : 0.0,
                    Level3Mastery = level3Status == "completed" ? 0.90 : level3Status == "in_progress" ? 0.3 : 0.0,
                    Level1AttemptCount = level1Status != "not_started" ? 3 : 0,
                    Level1CorrectCount = level1Status == "completed" ? 3 : level1Status == "in_progress" ? 1 : 0,
                    BestLevel1Score = level1Status == "completed" ? 85 : level1Status == "in_progress" ? 60 : 0,
                    BestLevel2Score = level2Status == "completed" ? 80 : level2Status == "in_progress" ? 50 : 0,
                    LastLevel3Score = level3Status == "completed" ? 90 : 0,
                    Level3Unlocked = level1Status == "completed",
                    Level3Mastered = level3Status == "completed",
                    HasAchievedFullMastery = level1Status == "completed" && level2Status == "completed" && level3Status == "completed",
                    LastReviewDate = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd")
                }
            };
        }
    }
}
