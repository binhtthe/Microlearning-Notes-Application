using Amazon.Lambda.Core;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Dedicated service for calculating atom review priorities
    /// Separated from the orchestration service to maintain single responsibility
    /// </summary>
    public interface IUnifiedAtomPriorityService
    {
        /// <summary>
        /// Calculate priority score for an atom based on its current state
        /// Higher scores indicate higher priority for review
        /// Score range: 0.0 to 1.0
        /// </summary>
        double CalculateAtomPriority(
            UnifiedAtomForReview atom,
            ILambdaContext context);

        /// <summary>
        /// Calculate priority scores for multiple atoms efficiently
        /// </summary>
        Task<Dictionary<string, double>> CalculateAtomPrioritiesAsync(
            List<UnifiedAtomForReview> atoms,
            ILambdaContext context);

        /// <summary>
        /// Calculate atom priority using unified attempt data
        /// Priority = elapsed_time * level_priority * performance_factor * difficulty_factor * importance_factor
        /// Uses data from UnifiedAttempts table for enhanced accuracy
        /// </summary>
        Task<double> CalculateAtomPriorityFromUnifiedDataAsync(UnifiedAtomForReview atom, ILambdaContext context);

        /// <summary>
        /// Get atoms for review ordered by priority
        /// Combines data loading with priority calculation and sorting
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetAtomsByPriorityAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Determine if an atom is due for review based on scheduling
        /// </summary>
        bool IsAtomDueForReview(
            UnifiedAtomForReview atom,
            DateTime currentTime,
            ILambdaContext context);

        /// <summary>
        /// Calculate the urgency factor based on how overdue an atom is
        /// Returns multiplier: 1.0 = on time, >1.0 = overdue, <1.0 = early
        /// </summary>
        double CalculateUrgencyFactor(
            UnifiedAtomForReview atom,
            DateTime currentTime,
            ILambdaContext context);

        /// <summary>
        /// Calculate the difficulty factor based on atom's historical performance
        /// Returns multiplier: >1.0 = struggling, 1.0 = normal, <1.0 = mastered
        /// </summary>
        double CalculateDifficultyFactor(
            UnifiedAtomForReview atom,
            ILambdaContext context);

        /// <summary>
        /// Calculate the progression factor based on current level and mastery
        /// Returns multiplier: >1.0 = needs progression, 1.0 = normal, <1.0 = completed
        /// </summary>
        double CalculateProgressionFactor(
            UnifiedAtomForReview atom,
            ILambdaContext context);

        /// <summary>
        /// Calculate the spaced repetition factor based on review interval
        /// Returns multiplier based on optimal spacing algorithm
        /// </summary>
        double CalculateSpacedRepetitionFactor(
            UnifiedAtomForReview atom,
            DateTime currentTime,
            ILambdaContext context);

        /// <summary>
        /// Update priority score for an atom after a review session
        /// Called after atom progression is updated
        /// </summary>
        Task UpdateAtomPriorityAsync(
            string atomId,
            string userId,
            UnifiedAtomProgress atomProgress,
            ILambdaContext context);

        /// <summary>
        /// Get priority configuration settings
        /// Allows tuning of priority calculation weights
        /// </summary>
        UnifiedPrioritySettings GetPrioritySettings(ILambdaContext context);
    }

}
