using Amazon.Lambda.Core;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Implementation of dynamic priority calculation service
    /// Based on the algorithm defined in Priority.md
    /// Calculates priority without relying on stored Priority field
    /// </summary>
    public class UnifiedAtomPriorityService : IUnifiedAtomPriorityService
    {
        private const int MaxInterval = 14; // Maximum interval in days before applying boost
        private const double DefaultElapsedTimeForNewAtoms = 7.0; // Default elapsed time for new atoms

        /// <summary>
        /// Calculate priority score for an atom based on its current state
        /// Priority = elapsed_time * level_priority * performance_factor * difficulty_factor * importance_factor
        /// </summary>
        public double CalculateAtomPriority(UnifiedAtomForReview atom, ILambdaContext context)
        {
            try
            {
                var currentDate = DateTime.UtcNow;

                // Calculate elapsed time since last review
                double elapsedTime = CalculateElapsedTime(atom, currentDate);

                // Calculate level priority (Level 1 = 3.0, Level 2 = 2.0, Level 3 = 1.0)
                double levelPriority = CalculateLevelPriority(atom.CurrentLevel);

                // Calculate performance factor based on historical performance
                double performanceFactor = CalculatePerformanceFactor(atom, context);

                // Calculate difficulty factor (normalized from 1.0-5.0 to 0.33-1.67)
                double difficultyFactor = ConvertScoreToFactor(atom.DifficultyScore) / 3.0;

                // Calculate importance factor (normalized from 1.0-5.0 to 0.33-1.67)
                double importanceFactor = ConvertScoreToFactor(atom.ImportanceScore) / 3.0;

                // Calculate base priority
                var priority = elapsedTime * levelPriority * performanceFactor * difficultyFactor * importanceFactor;

                // Apply boost for long delayed atoms
                if (elapsedTime > MaxInterval)
                {
                    priority *= 2.0; // Boost for long delayed atoms
                }

                // Ensure priority is non-negative
                priority = Math.Max(0, priority);

                context.Logger.LogInformation($"[UnifiedAtomPriority] Calculated priority for atom {atom.AtomId}: {priority:F3} " +
                    $"(elapsed: {elapsedTime:F2}, level: {levelPriority:F2}, performance: {performanceFactor:F2}, " +
                    $"difficulty: {difficultyFactor:F2} [raw:{atom.DifficultyScore}], " +
                    $"importance: {importanceFactor:F2} [raw:{atom.ImportanceScore}])");

                return priority;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedAtomPriority] Error calculating priority for atom {atom.AtomId}: {ex.Message}");
                return 1.0; // Default priority
            }
        }

        /// <summary>
        /// Calculate priority scores for multiple atoms efficiently
        /// </summary>
        public async Task<Dictionary<string, double>> CalculateAtomPrioritiesAsync(
            List<UnifiedAtomForReview> atoms,
            ILambdaContext context)
        {
            var priorities = new Dictionary<string, double>();

            foreach (var atom in atoms)
            {
                priorities[atom.AtomId] = CalculateAtomPriority(atom, context);
            }

            return priorities;
        }

        /// <summary>
        /// Calculate atom priority using unified attempt data
        /// Priority = elapsed_time * level_priority * performance_factor * difficulty_factor * importance_factor
        /// NEW VERSION - Uses data from UnifiedAttempts table (placeholder for future enhancement)
        /// </summary>
        public async Task<double> CalculateAtomPriorityFromUnifiedDataAsync(UnifiedAtomForReview atom, ILambdaContext context)
        {
            try
            {
                var currentDate = DateTime.UtcNow;

                // TODO: Implement unified data service for getting latest attempt
                // For now, use default elapsed time for new atoms
                double elapsedTime = DefaultElapsedTimeForNewAtoms; // New Atom - default 7 days as per Priority.md

                // TODO: Implement unified data service for calculating current level
                // For now, use the atom's current level or default to 1
                var currentLevel = atom.CurrentLevel > 0 ? atom.CurrentLevel : 1;

                // Calculate level priority
                double levelPriority = CalculateLevelPriority(currentLevel);

                // TODO: Implement unified data service for calculating performance factor
                // For now, use default performance factor
                double performanceFactor = 1.0;

                // Calculate difficulty and importance factors
                double difficultyFactor = ConvertScoreToFactor(atom.DifficultyScore) / 3.0;
                double importanceFactor = ConvertScoreToFactor(atom.ImportanceScore) / 3.0;

                // Calculate base priority
                var priority = elapsedTime * levelPriority * performanceFactor * difficultyFactor * importanceFactor;

                // Apply boost for long delayed atoms
                if (elapsedTime > MaxInterval)
                {
                    priority *= 2.0; // Boost for long delayed atoms
                }

                // Ensure priority is non-negative
                priority = Math.Max(0, priority);

                context.Logger.LogInformation($"[UnifiedAtomPriority] UNIFIED DATA - Calculated priority for atom {atom.AtomId}: {priority:F3} " +
                    $"(elapsed: {elapsedTime:F2}, level: {levelPriority:F2}, performance: {performanceFactor:F2}, " +
                    $"difficulty: {difficultyFactor:F2} [raw:{atom.DifficultyScore}], " +
                    $"importance: {importanceFactor:F2} [raw:{atom.ImportanceScore}])");

                return priority;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedAtomPriority] Error calculating unified priority for atom {atom.AtomId}: {ex.Message}");
                return 1.0; // Default priority
            }
        }

        /// <summary>
        /// Get atoms for review ordered by priority
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> GetAtomsByPriorityAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context)
        {
            // This method would typically load atoms from the database
            // For now, return empty list as this should be handled by the orchestration service
            context.Logger.LogWarning("[UnifiedAtomPriority] GetAtomsByPriorityAsync called - should use orchestration service instead");
            return new List<UnifiedAtomForReview>();
        }

        /// <summary>
        /// Determine if an atom is due for review based on scheduling
        /// </summary>
        public bool IsAtomDueForReview(UnifiedAtomForReview atom, DateTime currentTime, ILambdaContext context)
        {
            // For now, consider all atoms as due for review
            // This can be enhanced with spaced repetition logic
            return true;
        }

        /// <summary>
        /// Calculate the urgency factor based on how overdue an atom is
        /// </summary>
        public double CalculateUrgencyFactor(UnifiedAtomForReview atom, DateTime currentTime, ILambdaContext context)
        {
            double elapsedTime = CalculateElapsedTime(atom, currentTime);

            if (elapsedTime > MaxInterval)
            {
                return 2.0; // Overdue atoms get 2x urgency
            }
            else if (elapsedTime > MaxInterval / 2)
            {
                return 1.5; // Moderately overdue atoms get 1.5x urgency
            }

            return 1.0; // Normal urgency
        }

        /// <summary>
        /// Calculate the difficulty factor based on atom's historical performance
        /// </summary>
        public double CalculateDifficultyFactor(UnifiedAtomForReview atom, ILambdaContext context)
        {
            // Use the same logic as in the main priority calculation
            return ConvertScoreToFactor(atom.DifficultyScore) / 3.0;
        }

        /// <summary>
        /// Calculate the progression factor based on current level and mastery
        /// </summary>
        public double CalculateProgressionFactor(UnifiedAtomForReview atom, ILambdaContext context)
        {
            // Higher levels get lower progression factor (they're more advanced)
            return atom.CurrentLevel switch
            {
                1 => 1.5, // Level 1 needs more progression
                2 => 1.0, // Level 2 normal progression
                3 => 0.5, // Level 3 less progression needed
                _ => 1.0  // Default
            };
        }

        /// <summary>
        /// Calculate the spaced repetition factor based on review interval
        /// </summary>
        public double CalculateSpacedRepetitionFactor(UnifiedAtomForReview atom, DateTime currentTime, ILambdaContext context)
        {
            // Simple spaced repetition factor based on elapsed time
            double elapsedTime = CalculateElapsedTime(atom, currentTime);
            
            // Optimal intervals: 1, 3, 7, 14 days
            if (elapsedTime >= 14) return 1.0;
            if (elapsedTime >= 7) return 0.8;
            if (elapsedTime >= 3) return 0.6;
            if (elapsedTime >= 1) return 0.4;
            
            return 0.2; // Too early for review
        }

        /// <summary>
        /// Update priority score for an atom after a review session
        /// </summary>
        public async Task UpdateAtomPriorityAsync(string atomId, string userId, UnifiedAtomProgress atomProgress, ILambdaContext context)
        {
            // Priority is calculated dynamically, so no storage update needed
            context.Logger.LogInformation($"[UnifiedAtomPriority] Priority update requested for atom {atomId} - using dynamic calculation");
        }

        /// <summary>
        /// Get priority configuration settings
        /// </summary>
        public UnifiedPrioritySettings GetPrioritySettings(ILambdaContext context)
        {
            return new UnifiedPrioritySettings
            {
                MaxInterval = MaxInterval,
                DefaultElapsedTime = DefaultElapsedTimeForNewAtoms,
                OverdueBoostFactor = 2.0,
                DifficultyNormalizationFactor = 3.0,
                ImportanceNormalizationFactor = 3.0
            };
        }

        #region Private Helper Methods

        /// <summary>
        /// Calculate elapsed time since last review
        /// </summary>
        private double CalculateElapsedTime(UnifiedAtomForReview atom, DateTime currentDate)
        {
            if (string.IsNullOrEmpty(atom.LastReviewDate) || !DateTime.TryParse(atom.LastReviewDate, out DateTime lastReviewDate))
            {
                return DefaultElapsedTimeForNewAtoms; // New atom - default 7 days as per Priority.md
            }

            return (currentDate - lastReviewDate).TotalDays;
        }

        /// <summary>
        /// Calculate level priority based on current level
        /// </summary>
        private double CalculateLevelPriority(int level)
        {
            return level switch
            {
                1 => 3.0, // Level 1 gets highest priority
                2 => 2.0, // Level 2 gets medium priority
                3 => 1.0, // Level 3 gets lowest priority
                _ => 1.0  // Default to Level 3 priority
            };
        }

        /// <summary>
        /// Calculate performance factor using sophisticated logic from Priority.md
        /// Uses Level1AttemptCount and mastery scores to determine performance
        /// For testing purposes, uses simplified logic when mastery data is not available
        /// </summary>
        private double CalculatePerformanceFactor(UnifiedAtomForReview atom, ILambdaContext context)
        {
            // For testing purposes, if no attempt data is available, use default performance factor
            if (atom.Level1AttemptCount == 0 && atom.Level2Mastery == 0 && atom.Level3Mastery == 0)
            {
                return 1.0; // Default performance factor for test atoms
            }

            if (atom.CurrentLevel == 1)
            {
                // Level 1 performance factor based on attempt count
                return atom.Level1AttemptCount switch
                {
                    1 => 0.5,  // Excellent performance - got it right quickly
                    2 => 1.0,  // Good performance - normal attempts
                    3 => 2.0,  // Poor performance - needed many attempts
                    _ => 1.0   // Default for Level 1 not completed or 0 attempts
                };
            }
            else if (atom.CurrentLevel == 2)
            {
                // Calculate performance factor from Level 1
                double pfLevel1 = atom.Level1AttemptCount switch
                {
                    1 => 0.5,
                    2 => 1.0,
                    3 => 2.0,
                    _ => 1.0
                };

                // Calculate performance factor from Level 2 (convert 0-1 scale to 0-100 for comparison)
                double level2MasteryPercent = atom.Level2Mastery * 100;
                double pfLevel2 = level2MasteryPercent switch
                {
                    < 50 => 2.5,           // Very poor performance
                    >= 50 and < 75 => 2.0, // Poor performance
                    >= 75 and < 90 => 1.0, // Good performance
                    >= 90 => 0.5,          // Excellent performance
                    _ => 1.0               // Default
                };

                // Get the highest value from 2 levels (prioritize struggling areas)
                return Math.Max(pfLevel1, pfLevel2);
            }
            else // Level 3
            {
                // Calculate performance factor from Level 1
                double pfLevel1 = atom.Level1AttemptCount switch
                {
                    1 => 0.5,
                    2 => 1.0,
                    3 => 2.0,
                    _ => 1.0
                };

                // Calculate performance factor from Level 2
                double level2MasteryPercent = atom.Level2Mastery * 100;
                double pfLevel2 = level2MasteryPercent switch
                {
                    < 50 => 2.5,
                    >= 50 and < 75 => 2.0,
                    >= 75 and < 90 => 1.0,
                    >= 90 => 0.5,
                    _ => 1.0
                };

                // Calculate performance factor from Level 3
                double level3MasteryPercent = atom.Level3Mastery * 100;
                double pfLevel3 = level3MasteryPercent switch
                {
                    < 50 => 2.5,           // Very poor performance
                    >= 50 and < 70 => 2.0, // Poor performance (note: Level 3 has stricter thresholds)
                    >= 70 and < 90 => 1.0, // Good performance
                    >= 90 => 0.5,          // Excellent performance
                    _ => 1.0               // Default
                };

                // Get the highest value from 3 levels (prioritize struggling areas)
                return Math.Max(Math.Max(pfLevel1, pfLevel2), pfLevel3);
            }
        }

        /// <summary>
        /// Convert score to factor with proper handling of different score scales
        /// Handles both nullable and non-nullable scores
        /// </summary>
        private double ConvertScoreToFactor(double? score)
        {
            if (!score.HasValue)
            {
                return 3.0; // Default neutral score
            }

            var scoreValue = score.Value;

            // Ensure score is within valid range (1.0 to 5.0)
            // If score is outside this range, clamp it
            return Math.Max(1.0, Math.Min(5.0, scoreValue));
        }

        #endregion
    }

    /// <summary>
    /// Configuration settings for priority calculation
    /// </summary>
    public class UnifiedPrioritySettings
    {
        public int MaxInterval { get; set; }
        public double DefaultElapsedTime { get; set; }
        public double OverdueBoostFactor { get; set; }
        public double DifficultyNormalizationFactor { get; set; }
        public double ImportanceNormalizationFactor { get; set; }
    }
}
