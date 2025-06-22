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
        /// Calculate the priority for a single atom based on the new priority-based logic
        /// Priority = elapsed_time * level_priority * performance_factor
        /// With boost for atoms delayed beyond maxInterval
        /// </summary>
        public double CalculateAtomPriority(ReviewAtom atom, DateTime currentDate, int maxInterval = 14)
        {
            // Calculate elapsed time
            var elapsedTime = CalculateElapsedTime(
                string.IsNullOrEmpty(atom.LastReviewDate) ? null : DateTime.Parse(atom.LastReviewDate), 
                currentDate);

            // Get level priority
            var levelPriority = GetLevelPriority(atom.Level);

            // Calculate performance factor
            var performanceFactor = CalculatePerformanceFactor(atom);

            // Calculate base priority
            var priority = elapsedTime * levelPriority * performanceFactor;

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

            return (currentDate - lastReviewDate.Value).TotalDays;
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
        /// </summary>
        public double CalculatePerformanceFactor(ReviewAtom atom)
        {
            if (atom.Level == 1)
            {
                return CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
            }
            else if (atom.Level == 2)
            {
                var pfLevel1 = CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
                var pfLevel2 = CalculateLevel2PerformanceFactor(atom.Level2Mastery);
                
                // Return the highest (worst) performance factor
                return Math.Max(pfLevel1, pfLevel2);
            }
            else // Level 3
            {
                var pfLevel1 = CalculateLevel1PerformanceFactor(atom.Level1AttemptsUsed);
                var pfLevel2 = CalculateLevel2PerformanceFactor(atom.Level2Mastery);
                var pfLevel3 = CalculateLevel3PerformanceFactor(atom.Level3Mastery);
                
                // Return the highest (worst) performance factor from all levels
                return Math.Max(Math.Max(pfLevel1, pfLevel2), pfLevel3);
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
    }
}
