using Common.Models;
using System.Collections.Generic;
//test
namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for calculating dynamic quotas for review atoms across different levels
    /// </summary>
    public interface IReviewQuotaService
    {
        /// <summary>
        /// Calculate dynamic quotas for each level based on atom distribution
        /// </summary>
        /// <param name="atoms">All atoms to be considered for review</param>
        /// <param name="totalLimit">Total limit of atoms for review session (default: 15)</param>
        /// <returns>Quota distribution for each level</returns>
        ReviewQuotaDistribution CalculateQuotas(List<ReviewAtom> atoms, int totalLimit = 15);
    }

    /// <summary>
    /// Represents the quota distribution across review levels
    /// </summary>
    public class ReviewQuotaDistribution
    {
        public int Level1Quota { get; set; }
        public int Level2Quota { get; set; }
        public int Level3Quota { get; set; }
        public int TotalQuota { get; set; }
        
        // Statistics for debugging/logging
        public int Level1Count { get; set; }
        public int Level2Count { get; set; }
        public int Level3Count { get; set; }
        public int TotalCount { get; set; }
    }
}
