using Common.Models;
using System;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for calculating atom review priorities based on elapsed time, level priority, and performance factors
    /// Implementation of the new priority-based review logic
    /// </summary>
    public class PriorityCalculationService : IPriorityCalculationService
    {
        /// <summary>
        /// Calculate the priority for a single atom based on the enhanced priority-based logic
        /// Priority = elapsed_time * level_priority * performance_factor * difficulty_factor * importance_factor
        /// With boost for atoms delayed beyond maxInterval
        /// </summary>
        public double CalculateAtomPriority(ReviewAtom atom, DateTime currentDate, int maxInterval = 14)
        {
            // Calculate elapsed time - parse LastReviewDate as UTC to avoid timezone issues
            DateTime? lastReviewDate = null;
            if (!string.IsNullOrEmpty(atom.LastReviewDate))
            {
                // Parse as UTC and ensure it stays UTC
                lastReviewDate = DateTime.Parse(atom.LastReviewDate, null, System.Globalization.DateTimeStyles.AssumeUniversal | System.Globalization.DateTimeStyles.AdjustToUniversal);
            }

            var elapsedTime = CalculateElapsedTime(lastReviewDate, currentDate);

            // Get level priority
            var levelPriority = GetLevelPriority(atom.Level);

            // Calculate performance factor
            var performanceFactor = CalculatePerformanceFactor(atom);

            // Calculate difficulty factor (higher difficulty = higher priority)
            var difficultyFactor = CalculateDifficultyFactor(atom.DifficultyScore);

            // Calculate importance factor (higher importance = higher priority)
            var importanceFactor = CalculateImportanceFactor(atom.ImportanceScore);

            // Calculate base priority with all factors
            var priority = elapsedTime * levelPriority * performanceFactor * difficultyFactor * importanceFactor;

            // Apply boost for atoms delayed beyond maxInterval
            if (elapsedTime > maxInterval)
            {
                priority *= 2.0;
            }

            return priority;
        }

        /// <summary>
        /// Calculate elapsed time since last review
        /// Returns 7 days for new atoms (never reviewed)
        /// </summary>
        public double CalculateElapsedTime(DateTime? lastReviewDate, DateTime currentDate)
        {
            if (lastReviewDate == null)
            {
                return 7.0; // New atom - default to 7 days
            }

            // Ensure both dates are in UTC for accurate calculation
            var lastReviewUtc = lastReviewDate.Value.Kind == DateTimeKind.Utc
                ? lastReviewDate.Value
                : DateTime.SpecifyKind(lastReviewDate.Value, DateTimeKind.Utc);

            var currentUtc = currentDate.Kind == DateTimeKind.Utc
                ? currentDate
                : DateTime.SpecifyKind(currentDate, DateTimeKind.Utc);

            return (currentUtc - lastReviewUtc).TotalDays;
        }

        /// <summary>
        /// Get level priority multiplier based on atom level
        /// Level 1: 3.0 (highest priority)
        /// Level 2: 2.0 (medium priority)  
        /// Level 3: 1.0 (lowest priority)
        /// </summary>
        public double GetLevelPriority(int level)
        {
            return level switch
            {
                1 => 3.0,
                2 => 2.0,
                3 => 1.0,
                _ => 1.0 // Default
            };
        }

        /// <summary>
        /// Calculate performance factor based on atom level and historical performance
        /// Higher values indicate worse performance (need more review)
        /// Uses the current level's performance factor primarily
        /// </summary>
        public double CalculatePerformanceFactor(ReviewAtom atom)
        {
            if (atom.Level == 1)
            {
                return CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
            }
            else if (atom.Level == 2)
            {
                // For Level 2, use Level 2 performance factor if available, otherwise Level 1
                var pfLevel2 = CalculateLevel2PerformanceFactor(atom.Level2Mastery);
                if (atom.Level2Mastery.HasValue)
                {
                    return pfLevel2;
                }
                else
                {
                    // Fall back to Level 1 performance if Level 2 data not available
                    return CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
                }
            }
            else if (atom.Level == 3)
            {
                // For Level 3, use Level 3 performance factor if available, otherwise Level 2
                var pfLevel3 = CalculateLevel3PerformanceFactor(atom.Level3Mastery);
                if (atom.Level3Mastery.HasValue)
                {
                    return pfLevel3;
                }
                else if (atom.Level2Mastery.HasValue)
                {
                    // Fall back to Level 2 performance if Level 3 data not available
                    return CalculateLevel2PerformanceFactor(atom.Level2Mastery);
                }
                else
                {
                    // Fall back to Level 1 performance if neither Level 2 nor Level 3 data available
                    return CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
                }
            }
            else // Level 3
            {
                // For Level 3, use Level 3 performance factor if available, otherwise fall back
                var pfLevel3 = CalculateLevel3PerformanceFactor(atom.Level3Mastery);
                if (atom.Level3Mastery.HasValue)
                {
                    return pfLevel3;
                }
                else if (atom.Level2Mastery.HasValue)
                {
                    // Fall back to Level 2 performance if Level 3 data not available
                    return CalculateLevel2PerformanceFactor(atom.Level2Mastery);
                }
                else
                {
                    // Fall back to Level 1 performance if no higher level data available
                    return CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
                }
            }
        }

        /// <summary>
        /// Calculate performance factor for Level 1 based on attempts used
        /// </summary>
        private double CalculateLevel1PerformanceFactor(int? attemptsUsed)
        {
            return attemptsUsed switch
            {
                1 => 0.5,  // Excellent performance
                2 => 1.0,  // Good performance
                3 => 2.0,  // Poor performance
                _ => 1.0   // Default for not completed or unknown
            };
        }

        /// <summary>
        /// Calculate performance factor for Level 2 based on mastery score
        /// </summary>
        private double CalculateLevel2PerformanceFactor(double? mastery)
        {
            if (mastery == null) return 1.0;

            return mastery switch
            {
                < 50 => 2.5,   // Very poor performance
                >= 50 and < 75 => 2.0,   // Poor performance
                >= 75 and < 90 => 1.0,   // Good performance
                >= 90 => 0.5,   // Excellent performance
                _ => 1.0        // Default
            };
        }

        /// <summary>
        /// Calculate performance factor for Level 3 based on mastery score
        /// </summary>
        private double CalculateLevel3PerformanceFactor(double? mastery)
        {
            if (mastery == null) return 1.0;

            return mastery switch
            {
                < 50 => 2.5,   // Very poor performance
                >= 50 and < 70 => 2.0,   // Poor performance
                >= 70 and < 90 => 1.0,   // Good performance
                >= 90 => 0.5,   // Excellent performance
                _ => 1.0        // Default
            };
        }

        /// <summary>
        /// Calculate difficulty factor based on 5-point decimal difficulty score
        /// Higher difficulty scores result in higher priority multipliers
        /// Supports smooth scaling with 0.1 precision (e.g., 2.5, 3.7, 4.2)
        /// Scale: 1.0-2.0 (0.5-0.8x), 3.0 (1.0x), 4.0-5.0 (1.2-2.0x)
        /// </summary>
        public double CalculateDifficultyFactor(decimal? difficultyScore)
        {
            // Default to medium difficulty (3.0) if null
            var score = difficultyScore ?? 3.0m;

            // Clamp to valid range
            score = Math.Max(1.0m, Math.Min(5.0m, score));

            // Smooth scaling based on decimal score
            return score switch
            {
                >= 1.0m and < 2.0m => 0.5 + (double)(score - 1.0m) * 0.3,  // 0.5 to 0.8
                >= 2.0m and < 3.0m => 0.8 + (double)(score - 2.0m) * 0.2,  // 0.8 to 1.0
                >= 3.0m and < 4.0m => 1.0 + (double)(score - 3.0m) * 0.2,  // 1.0 to 1.2
                >= 4.0m and <= 5.0m => 1.2 + (double)(score - 4.0m) * 0.8, // 1.2 to 2.0
                _ => 1.0 // Default for edge cases
            };
        }

        /// <summary>
        /// Calculate importance factor based on 5-point decimal importance score
        /// Higher importance scores result in higher priority multipliers
        /// Supports smooth scaling with 0.1 precision (e.g., 2.5, 3.7, 4.2)
        /// Scale: 1.0-2.0 (0.5-0.8x), 3.0 (1.0x), 4.0-5.0 (1.2-2.0x)
        /// </summary>
        public double CalculateImportanceFactor(decimal? importanceScore)
        {
            // Default to medium importance (3.0) if null
            var score = importanceScore ?? 3.0m;

            // Clamp to valid range
            score = Math.Max(1.0m, Math.Min(5.0m, score));

            // Smooth scaling based on decimal score
            return score switch
            {
                >= 1.0m and < 2.0m => 0.5 + (double)(score - 1.0m) * 0.3,  // 0.5 to 0.8
                >= 2.0m and < 3.0m => 0.8 + (double)(score - 2.0m) * 0.2,  // 0.8 to 1.0
                >= 3.0m and < 4.0m => 1.0 + (double)(score - 3.0m) * 0.2,  // 1.0 to 1.2
                >= 4.0m and <= 5.0m => 1.2 + (double)(score - 4.0m) * 0.8, // 1.2 to 2.0
                _ => 1.0 // Default for edge cases
            };
        }
    }
}
