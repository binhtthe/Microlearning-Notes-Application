using Common.Models;
using System;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for calculating atom review priorities based on elapsed time, level priority, and performance factors
    /// </summary>
    public interface IPriorityCalculationService
    {
        /// <summary>
        /// Calculate the priority for a single atom based on the new priority-based logic
        /// </summary>
        /// <param name="atom">The atom to calculate priority for</param>
        /// <param name="currentDate">Current date for elapsed time calculation</param>
        /// <param name="maxInterval">Maximum interval in days before applying boost (default: 14)</param>
        /// <returns>Calculated priority value</returns>
        double CalculateAtomPriority(ReviewAtom atom, DateTime currentDate, int maxInterval = 14);

        /// <summary>
        /// Calculate elapsed time since last review
        /// </summary>
        /// <param name="lastReviewDate">Last review date (nullable for new atoms)</param>
        /// <param name="currentDate">Current date</param>
        /// <returns>Elapsed time in days</returns>
        double CalculateElapsedTime(DateTime? lastReviewDate, DateTime currentDate);

        /// <summary>
        /// Get level priority multiplier based on atom level
        /// </summary>
        /// <param name="level">Atom level (1, 2, or 3)</param>
        /// <returns>Level priority multiplier</returns>
        double GetLevelPriority(int level);

        /// <summary>
        /// Calculate performance factor based on atom level and historical performance
        /// </summary>
        /// <param name="atom">The atom with performance data</param>
        /// <returns>Performance factor multiplier</returns>
        double CalculatePerformanceFactor(ReviewAtom atom);

        /// <summary>
        /// Calculate difficulty factor based on atom difficulty score
        /// Higher difficulty scores result in higher priority multipliers
        /// </summary>
        /// <param name="difficultyScore">Difficulty score on 5-point scale (1-5, nullable). 1=Very Easy, 5=Very Hard</param>
        /// <returns>Difficulty factor multiplier (0.5 to 2.0)</returns>
        double CalculateDifficultyFactor(int? difficultyScore);

        /// <summary>
        /// Calculate importance factor based on atom importance score
        /// Higher importance scores result in higher priority multipliers
        /// </summary>
        /// <param name="importanceScore">Importance score on 5-point scale (1-5, nullable). 1=Low, 5=High</param>
        /// <returns>Importance factor multiplier (0.5 to 2.0)</returns>
        double CalculateImportanceFactor(int? importanceScore);
    }
}
