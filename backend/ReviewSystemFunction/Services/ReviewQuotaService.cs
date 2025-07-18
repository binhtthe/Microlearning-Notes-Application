using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for calculating dynamic quotas for review atoms across different levels
    /// Implements the quota distribution logic from the new priority-based system
    /// DEPRECATED: Use UnifiedReviewOrchestrationService for quota management
    /// </summary>
    [Obsolete("ReviewQuotaService is deprecated. Use UnifiedReviewOrchestrationService for quota management.")]
    public class ReviewQuotaService : IReviewQuotaService
    {
        /// <summary>
        /// Calculate dynamic quotas for each level based on atom distribution
        /// DEPRECATED: Use UnifiedReviewOrchestrationService for quota management
        /// </summary>
        public ReviewQuotaDistribution CalculateQuotas(List<ReviewAtom> atoms, int totalLimit = 15)
        {
            throw new NotSupportedException("ReviewQuotaService is deprecated. Use UnifiedReviewOrchestrationService for quota management.");
        }
    }
}
