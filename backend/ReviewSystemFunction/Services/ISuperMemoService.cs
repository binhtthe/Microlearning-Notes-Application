using Amazon.Lambda.Core;
using Common.Models;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// SuperMemo-2 algorithm service for the 3-level review system
    /// Calculates spaced repetition intervals for atoms across all levels
    /// </summary>
    public interface IThreeLevelSuperMemoService
    {
        Task<CalculateIntervalResponse> CalculateNextReviewIntervalAsync(
            ReviewAtom atomData,
            double successRating,
            int responseTimeMs,
            ILambdaContext context);
    }
}
