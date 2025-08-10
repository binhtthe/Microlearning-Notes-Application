using System;
using System.Collections.Generic;
using Xunit;
using Xunit.Abstractions;
using Common.Models;
using Common.Services;

namespace ReviewSystemFunction.Tests
{
    public class NextReviewLevelServiceTest
    {
        private readonly ITestOutputHelper _output;

        public NextReviewLevelServiceTest(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public void DetermineNextReviewLevel_NeverReviewed_ShouldReturnLevel1()
        {
            // Arrange - Atom that has never been reviewed
            var atom = CreateAtomWithStatus("not_started", "locked", "locked", 0, 0.0, 0.0, 0.0);

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(1, nextLevel);
            _output.WriteLine($"Never reviewed atom -> Next level: {nextLevel}");
        }

        [Fact]
        public void DetermineNextReviewLevel_Level1Failed_ShouldReturnLevel1()
        {
            // Arrange - Level 1 failed
            var atom = CreateAtomWithStatus("failed", "locked", "locked", 3, 0.3, 0.0, 0.0);

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(1, nextLevel);
            _output.WriteLine($"Level 1 failed atom -> Next level: {nextLevel}");
        }

        [Fact]
        public void DetermineNextReviewLevel_Level1InProgress_ShouldReturnLevel1()
        {
            // Arrange - Level 1 in progress
            var atom = CreateAtomWithStatus("in_progress", "locked", "locked", 2, 0.5, 0.0, 0.0);

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(1, nextLevel);
            _output.WriteLine($"Level 1 in progress atom -> Next level: {nextLevel}");
        }

        [Fact]
        public void DetermineNextReviewLevel_Level1CompletedLevel2NotStarted_ShouldReturnLevel2()
        {
            // Arrange - Level 1 completed, Level 2 not started
            var atom = CreateAtomWithStatus("completed", "not_started", "locked", 3, 0.85, 0.0, 0.0);
            atom.Level3Unlocked = true;

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(2, nextLevel);
            _output.WriteLine($"Level 1 completed, Level 2 not started -> Next level: {nextLevel}");
        }

        [Fact]
        public void DetermineNextReviewLevel_Level2Failed_ShouldReturnLevel2()
        {
            // Arrange - Level 1 completed, Level 2 failed
            var atom = CreateAtomWithStatus("completed", "failed", "locked", 5, 0.85, 0.4, 0.0);
            atom.Level3Unlocked = true;

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(2, nextLevel);
            _output.WriteLine($"Level 2 failed atom -> Next level: {nextLevel}");
        }

        [Fact]
        public void DetermineNextReviewLevel_Levels1And2CompletedLevel3NotStarted_ShouldReturnLevel3()
        {
            // Arrange - Levels 1 & 2 completed, Level 3 not started
            var atom = CreateAtomWithStatus("completed", "completed", "not_started", 5, 0.85, 0.80, 0.0);
            atom.Level3Unlocked = true;

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(3, nextLevel);
            _output.WriteLine($"Levels 1&2 completed, Level 3 not started -> Next level: {nextLevel}");
        }

        [Fact]
        public void DetermineNextReviewLevel_AllLevelsCompleted_ShouldReturnCompleted()
        {
            // Arrange - All levels completed
            var atom = CreateAtomWithStatus("completed", "completed", "completed", 6, 0.90, 0.85, 0.92);
            atom.Level3Unlocked = true;
            atom.Level3Mastered = true;
            atom.HasAchievedFullMastery = true;

            // Act
            var nextLevel = NextReviewLevelService.DetermineNextReviewLevel(atom);

            // Assert
            Assert.Equal(0, nextLevel); // 0 indicates completed
            _output.WriteLine($"All levels completed -> Next level: {nextLevel} (0 = Completed)");
        }

        [Fact]
        public void GetNextReviewLevelDisplayText_VariousLevels_ShouldReturnCorrectText()
        {
            // Test all possible levels
            var testCases = new[]
            {
                (CreateAtomWithStatus("not_started", "locked", "locked", 0, 0.0, 0.0, 0.0), "Level 1"),
                (CreateAtomWithStatus("completed", "not_started", "locked", 3, 0.85, 0.0, 0.0), "Level 2"),
                (CreateAtomWithStatus("completed", "completed", "not_started", 5, 0.85, 0.80, 0.0), "Level 3"),
                (CreateAtomWithStatus("completed", "completed", "completed", 6, 0.90, 0.85, 0.92), "Completed")
            };

            foreach (var (atom, expectedText) in testCases)
            {
                if (expectedText == "Level 2" || expectedText == "Level 3" || expectedText == "Completed")
                {
                    atom.Level3Unlocked = true;
                }
                if (expectedText == "Completed")
                {
                    atom.Level3Mastered = true;
                    atom.HasAchievedFullMastery = true;
                }

                var displayText = NextReviewLevelService.GetNextReviewLevelDisplayText(atom);
                Assert.Equal(expectedText, displayText);
                _output.WriteLine($"Atom status: {atom.Level1Status}, {atom.Level2Status}, {atom.Level3Status} -> Display: {displayText}");
            }
        }

        [Fact]
        public void ValidateLevelProgression_InconsistentData_ShouldReturnErrors()
        {
            // Arrange - Atom with inconsistent data
            var atom = CreateAtomWithStatus("not_started", "in_progress", "locked", 3, 0.0, 0.5, 0.0);
            // This is inconsistent: Level 2 is in progress but Level 1 is not started

            // Act
            var validation = NextReviewLevelService.ValidateLevelProgression(atom);

            // Assert
            Assert.False(validation.IsValid);
            Assert.True(validation.Errors.Count > 0);
            _output.WriteLine($"Validation errors: {string.Join(", ", validation.Errors)}");
        }

        [Fact]
        public void ValidateLevelProgression_ConsistentData_ShouldReturnValid()
        {
            // Arrange - Atom with consistent data
            var atom = CreateAtomWithStatus("completed", "in_progress", "locked", 4, 0.85, 0.6, 0.0);
            atom.Level3Unlocked = true;

            // Act
            var validation = NextReviewLevelService.ValidateLevelProgression(atom);

            // Assert
            Assert.True(validation.IsValid);
            _output.WriteLine($"Validation passed. Warnings: {validation.Warnings.Count}");
        }

        [Fact]
        public void GetNextReviewLevelInfo_ShouldReturnCompleteInfo()
        {
            // Arrange
            var atom = CreateAtomWithStatus("completed", "failed", "locked", 4, 0.85, 0.3, 0.0);
            atom.Level3Unlocked = true;

            // Act
            var info = NextReviewLevelService.GetNextReviewLevelInfo(atom);

            // Assert
            Assert.Equal(2, info.NextLevel);
            Assert.Equal("Level 2", info.DisplayText);
            Assert.False(info.IsCompleted);
            Assert.NotEmpty(info.StatusReason);
            Assert.True(info.ProgressPercentage >= 0 && info.ProgressPercentage <= 100);

            _output.WriteLine($"Next Review Info:");
            _output.WriteLine($"  Level: {info.NextLevel}");
            _output.WriteLine($"  Display: {info.DisplayText}");
            _output.WriteLine($"  Reason: {info.StatusReason}");
            _output.WriteLine($"  Progress: {info.ProgressPercentage}%");
        }

        [Fact]
        public void NormalizeAtomForReview_ShouldSetCorrectCurrentLevel()
        {
            // Arrange - Atom where CurrentLevel doesn't match calculated next level
            var atom = CreateAtomWithStatus("completed", "not_started", "locked", 3, 0.85, 0.0, 0.0);
            atom.CurrentLevel = 1; // Incorrect - should be 2
            atom.Level3Unlocked = true;

            // Act
            var normalized = NextReviewLevelService.NormalizeAtomForReview(atom);

            // Assert
            Assert.Equal(2, normalized.CurrentLevel); // Should be corrected to 2
            _output.WriteLine($"Original CurrentLevel: {atom.CurrentLevel}, Normalized: {normalized.CurrentLevel}");
        }

        private UnifiedAtomForReview CreateAtomWithStatus(
            string level1Status, 
            string level2Status, 
            string level3Status, 
            int level1Attempts, 
            double level1Mastery, 
            double level2Mastery, 
            double level3Mastery)
        {
            return new UnifiedAtomForReview
            {
                AtomId = Guid.NewGuid().ToString(),
                UserId = "test-user",
                Title = "Test Atom",
                Content = "Test content",
                NoteId = Guid.NewGuid().ToString(),
                Type = "concept",
                CurrentLevel = 1,
                MaxLevel = 3,
                
                // Level statuses
                Level1Status = level1Status,
                Level2Status = level2Status,
                Level3Status = level3Status,
                
                // Level statistics
                Level1AttemptCount = level1Attempts,
                Level1CorrectCount = level1Status == "completed" ? level1Attempts : (int)(level1Attempts * 0.6),
                Level1Mastery = level1Mastery,
                Level2Mastery = level2Mastery,
                Level3Mastery = level3Mastery,
                
                // Scores
                BestLevel1Score = level1Status == "completed" ? 85 : (level1Status == "failed" ? 40 : 60),
                BestLevel2Score = level2Status == "completed" ? 80 : (level2Status == "failed" ? 35 : 50),
                LastLevel3Score = level3Status == "completed" ? 90 : 0,
                
                // Dates
                LastLevel1Date = level1Attempts > 0 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd") : "",
                LastLevel2Date = level2Mastery > 0 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd") : "",
                LastLevel3Date = level3Mastery > 0 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd") : "",
                LastReviewDate = level1Attempts > 0 ? DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd") : "",
                
                // Default values
                Level3Unlocked = false,
                Level3Mastered = level3Status == "completed",
                HasAchievedFullMastery = level1Status == "completed" && level2Status == "completed" && level3Status == "completed",
                DifficultyScore = 0.5,
                ImportanceScore = 0.7,
                Tags = new List<string> { "test" }
            };
        }
    }
}
