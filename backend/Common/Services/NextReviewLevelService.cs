using Common.Models;

namespace Common.Services
{
    /// <summary>
    /// Service to determine the next review level for an atom based on actual attempt data
    /// from UnifiedAttempts, UnifiedReviewSessions, and UnifiedSessionQuestions tables
    /// </summary>
    public static class NextReviewLevelService
    {
        /// <summary>
        /// Determines the next review level based on the atom's progression status
        /// </summary>
        /// <param name="atom">The unified atom with level statistics</param>
        /// <returns>The next review level (1, 2, 3) or 0 if completed</returns>
        public static int DetermineNextReviewLevel(UnifiedAtomForReview atom)
        {
            // If no data exists in any of the three tables: Display "Level 1" (atom has never been reviewed)
            if (IsAtomNeverReviewed(atom))
            {
                return 1;
            }

            // Check Level 1 status
            if (IsLevelIncompleteOrFailed(atom.Level1Status))
            {
                // If Level 1 failed or incomplete: Display "Level 1"
                return 1;
            }

            // Level 1 is completed, check Level 2
            if (IsLevelIncompleteOrFailed(atom.Level2Status))
            {
                // If Level 1 passed but Level 2 failed or incomplete: Display "Level 2"
                return 2;
            }

            // Levels 1 & 2 are completed, check Level 3
            if (IsLevelIncompleteOrFailed(atom.Level3Status))
            {
                // If Levels 1 & 2 passed but Level 3 failed or incomplete: Display "Level 3"
                return 3;
            }

            // If all 3 levels have been successfully completed: Display "Completed" (return 0)
            return 0;
        }

        /// <summary>
        /// Determines the next review level display text
        /// </summary>
        /// <param name="atom">The unified atom with level statistics</param>
        /// <returns>Display text for the next review level</returns>
        public static string GetNextReviewLevelDisplayText(UnifiedAtomForReview atom)
        {
            int nextLevel = DetermineNextReviewLevel(atom);
            
            return nextLevel switch
            {
                1 => "Level 1",
                2 => "Level 2", 
                3 => "Level 3",
                0 => "Completed",
                _ => "Level 1" // Default fallback
            };
        }

        /// <summary>
        /// Gets the display status for the next review level
        /// </summary>
        /// <param name="atom">The unified atom with level statistics</param>
        /// <returns>Status information for display</returns>
        public static NextReviewLevelInfo GetNextReviewLevelInfo(UnifiedAtomForReview atom)
        {
            int nextLevel = DetermineNextReviewLevel(atom);
            
            return new NextReviewLevelInfo
            {
                NextLevel = nextLevel,
                DisplayText = GetNextReviewLevelDisplayText(atom),
                IsCompleted = nextLevel == 0,
                StatusReason = GetStatusReason(atom, nextLevel),
                ProgressPercentage = CalculateOverallProgress(atom)
            };
        }

        /// <summary>
        /// Checks if an atom has never been reviewed (no data in any tables)
        /// </summary>
        private static bool IsAtomNeverReviewed(UnifiedAtomForReview atom)
        {
            // Check if there's any attempt data
            bool hasAttemptData = atom.Level1AttemptCount > 0 || 
                                 !string.IsNullOrEmpty(atom.LastLevel1Date) ||
                                 !string.IsNullOrEmpty(atom.LastLevel2Date) ||
                                 !string.IsNullOrEmpty(atom.LastLevel3Date);

            // Check if there's any status progression beyond initial state
            bool hasStatusProgression = atom.Level1Status != "not_started" ||
                                       atom.Level2Status != "locked" ||
                                       atom.Level3Status != "locked";

            // Check if there's any mastery data
            bool hasMasteryData = atom.Level1Mastery > 0.0 ||
                                 atom.Level2Mastery > 0.0 ||
                                 atom.Level3Mastery > 0.0;

            return !hasAttemptData && !hasStatusProgression && !hasMasteryData;
        }

        /// <summary>
        /// Checks if a level is incomplete or failed
        /// </summary>
        private static bool IsLevelIncompleteOrFailed(string levelStatus)
        {
            return levelStatus switch
            {
                "completed" => false,
                "not_started" => true,
                "in_progress" => true,
                "failed" => true,
                "locked" => true,
                _ => true // Default to incomplete for unknown statuses
            };
        }

        /// <summary>
        /// Gets the reason why this level is next
        /// </summary>
        private static string GetStatusReason(UnifiedAtomForReview atom, int nextLevel)
        {
            return nextLevel switch
            {
                1 when IsAtomNeverReviewed(atom) => "Never reviewed",
                1 when atom.Level1Status == "failed" => "Level 1 failed - retry needed",
                1 when atom.Level1Status == "in_progress" => "Level 1 in progress",
                1 => "Level 1 not completed",
                2 => "Level 1 completed - ready for Level 2",
                3 => "Levels 1 & 2 completed - ready for Level 3",
                0 => "All levels mastered",
                _ => "Ready to start"
            };
        }

        /// <summary>
        /// Calculates overall progress percentage across all levels
        /// </summary>
        private static int CalculateOverallProgress(UnifiedAtomForReview atom)
        {
            double totalProgress = 0.0;
            int completedLevels = 0;

            // Count completed levels
            if (atom.Level1Status == "completed")
            {
                completedLevels++;
                totalProgress += 1.0;
            }
            else if (atom.Level1Status == "in_progress")
            {
                totalProgress += 0.5; // Partial credit for in-progress
            }

            if (atom.Level2Status == "completed")
            {
                completedLevels++;
                totalProgress += 1.0;
            }
            else if (atom.Level2Status == "in_progress")
            {
                totalProgress += 0.5;
            }

            if (atom.Level3Status == "completed")
            {
                completedLevels++;
                totalProgress += 1.0;
            }
            else if (atom.Level3Status == "in_progress")
            {
                totalProgress += 0.5;
            }

            // Calculate percentage (out of 3 total levels)
            return (int)Math.Round((totalProgress / 3.0) * 100);
        }

        /// <summary>
        /// Validates that the next review level matches what would be presented in a review session
        /// </summary>
        public static bool ValidateNextReviewLevel(UnifiedAtomForReview atom, int expectedLevel)
        {
            int calculatedLevel = DetermineNextReviewLevel(atom);
            return calculatedLevel == expectedLevel;
        }

        /// <summary>
        /// Validates the consistency of level progression data
        /// </summary>
        public static ValidationResult ValidateLevelProgression(UnifiedAtomForReview atom)
        {
            var result = new ValidationResult { IsValid = true };

            // Validate Level 1 consistency
            if (atom.Level1Status == "completed" && atom.Level1Mastery < 0.7)
            {
                result.AddWarning("Level 1 marked as completed but mastery is below 70%");
            }

            if (atom.Level1AttemptCount > 0 && atom.Level1Status == "not_started")
            {
                result.AddError("Level 1 has attempts but status is 'not_started'");
            }

            // Validate Level 2 unlocking logic
            if (atom.Level2Status != "locked" && atom.Level1Status != "completed")
            {
                result.AddError("Level 2 is unlocked but Level 1 is not completed");
            }

            // Validate Level 3 unlocking logic
            if (atom.Level3Status != "locked" && !atom.Level3Unlocked)
            {
                result.AddError("Level 3 has non-locked status but Level3Unlocked is false");
            }

            if (atom.Level3Unlocked && atom.Level1Status != "completed")
            {
                result.AddError("Level 3 is unlocked but Level 1 is not completed");
            }

            // Validate mastery progression
            if (atom.HasAchievedFullMastery &&
                (atom.Level1Status != "completed" || atom.Level2Status != "completed" || atom.Level3Status != "completed"))
            {
                result.AddError("HasAchievedFullMastery is true but not all levels are completed");
            }

            // Validate next review level calculation
            int calculatedNextLevel = DetermineNextReviewLevel(atom);
            if (atom.CurrentLevel != calculatedNextLevel && calculatedNextLevel != 0)
            {
                result.AddWarning($"CurrentLevel ({atom.CurrentLevel}) differs from calculated next review level ({calculatedNextLevel})");
            }

            return result;
        }

        /// <summary>
        /// Ensures the atom data is consistent for review session presentation
        /// </summary>
        public static UnifiedAtomForReview NormalizeAtomForReview(UnifiedAtomForReview atom)
        {
            // Create a copy to avoid modifying the original
            var normalized = new UnifiedAtomForReview
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                Title = atom.Title,
                Content = atom.Content,
                NoteId = atom.NoteId,
                Type = atom.Type,
                Tags = atom.Tags,
                MaxLevel = atom.MaxLevel,
                DifficultyScore = atom.DifficultyScore,
                ImportanceScore = atom.ImportanceScore,
                LastReviewDate = atom.LastReviewDate,

                // Copy level statistics
                Level1Status = atom.Level1Status,
                Level2Status = atom.Level2Status,
                Level3Status = atom.Level3Status,
                Level1AttemptCount = atom.Level1AttemptCount,
                Level1CorrectCount = atom.Level1CorrectCount,
                LastLevel1QuestionType = atom.LastLevel1QuestionType,
                LastLevel1Date = atom.LastLevel1Date,
                BestLevel1Score = atom.BestLevel1Score,
                LastLevel2QuestionType = atom.LastLevel2QuestionType,
                LastLevel2Date = atom.LastLevel2Date,
                BestLevel2Score = atom.BestLevel2Score,
                Level3Unlocked = atom.Level3Unlocked,
                LastLevel3QuestionType = atom.LastLevel3QuestionType,
                LastLevel3Date = atom.LastLevel3Date,
                LastLevel3Score = atom.LastLevel3Score,
                Level3Mastered = atom.Level3Mastered,
                Level1Mastery = atom.Level1Mastery,
                Level2Mastery = atom.Level2Mastery,
                Level3Mastery = atom.Level3Mastery,
                HasAchievedFullMastery = atom.HasAchievedFullMastery
            };

            // Set the current level to match the calculated next review level
            normalized.CurrentLevel = DetermineNextReviewLevel(normalized);

            return normalized;
        }
    }

    /// <summary>
    /// Information about the next review level for an atom
    /// </summary>
    public class NextReviewLevelInfo
    {
        public int NextLevel { get; set; }
        public string DisplayText { get; set; } = "";
        public bool IsCompleted { get; set; }
        public string StatusReason { get; set; } = "";
        public int ProgressPercentage { get; set; }
    }

    /// <summary>
    /// Result of validation checks on atom level progression
    /// </summary>
    public class ValidationResult
    {
        public bool IsValid { get; set; } = true;
        public List<string> Errors { get; set; } = new List<string>();
        public List<string> Warnings { get; set; } = new List<string>();

        public void AddError(string error)
        {
            Errors.Add(error);
            IsValid = false;
        }

        public void AddWarning(string warning)
        {
            Warnings.Add(warning);
        }

        public bool HasIssues => Errors.Count > 0 || Warnings.Count > 0;
    }
}
