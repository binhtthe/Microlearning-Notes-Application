using Amazon.Lambda.Core;
using Common.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Service responsible for selecting atoms for review sessions
    /// Combines data loading, priority calculation, and selection logic
    /// Separated from orchestration service to maintain single responsibility
    /// </summary>
    public interface IUnifiedAtomSelectionService
    {
        /// <summary>
        /// Get atoms for unified review session using priority-based selection
        /// Returns atoms ordered by priority with their appropriate starting levels
        /// This is the main method used by the orchestration service
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Get all atoms due for review (without priority ordering)
        /// Useful for analytics and reporting
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetDueAtomsAsync(
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Get atoms by specific criteria with priority ordering
        /// Allows filtering by mastery level, difficulty, etc.
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetAtomsByCriteriaAsync(
            string userId,
            UnifiedAtomSelectionCriteria criteria,
            ILambdaContext context);

        /// <summary>
        /// Get atoms that need progression to next level
        /// Focuses on atoms ready to advance from Level 1→2 or 2→3
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetAtomsNeedingProgressionAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Get atoms that are struggling (low success rate)
        /// Focuses on atoms that need reinforcement
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetStrugglingAtomsAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Get atoms for maintenance review (already mastered but need periodic review)
        /// Focuses on spaced repetition for long-term retention
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetMaintenanceAtomsAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Preview atoms that would be selected for review
        /// Returns selection without creating a session (for UI preview)
        /// </summary>
        Task<UnifiedAtomSelectionPreview> PreviewAtomSelectionAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Get selection statistics for a user
        /// Returns counts and metrics about available atoms
        /// </summary>
        Task<UnifiedAtomSelectionStats> GetSelectionStatsAsync(
            string userId,
            ILambdaContext context);
    }



}
