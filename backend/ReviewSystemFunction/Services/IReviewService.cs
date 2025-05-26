using Common.Models;
using Amazon.Lambda.Core;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    public interface IReviewService
    {
        Task<List<ReviewAtom>> GetDueAtomsAsync(string userId, int limit, ILambdaContext context);
        double CalculatePriority(ReviewAtom atom);
        int CalculateEstimatedTime(List<ReviewAtom> atoms);
        string GetNextReviewTime(List<ReviewAtom> atoms);
    }
}
