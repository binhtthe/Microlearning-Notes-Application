using Common.Models;
using Amazon.Lambda.Core;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Priority-based review orchestrator for the 3-level review system
    /// Selects atoms for review based on priority calculations across all levels
    /// </summary>
    public interface IThreeLevelReviewService
    {
        // Main orchestration method that combines all business logic
        Task<ReviewData> GetDueReviewsDataAsync(string userId, int limit, ILambdaContext context);

        // Method for getting atoms for display (includes reviewed atoms with status)
        Task<ReviewData> GetDueReviewsForDisplayAsync(string userId, int limit, ILambdaContext context);

        // Supporting methods used by the main method
        //test
        Task<List<ReviewAtom>> GetDueAtomsAsync(string userId, int limit, ILambdaContext context);
        double CalculatePriority(ReviewAtom atom);
        int CalculateEstimatedTime(List<ReviewAtom> atoms);
        // GetNextReviewTime removed - using priority-based algorithm
    }
}
