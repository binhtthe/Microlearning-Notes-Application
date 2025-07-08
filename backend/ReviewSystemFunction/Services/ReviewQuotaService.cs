using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for calculating dynamic quotas for review atoms across different levels
    /// Implements the quota distribution logic from the new priority-based system
    /// </summary>
    public class ReviewQuotaService : IReviewQuotaService
    {
        /// <summary>
        /// Calculate dynamic quotas for each level based on atom distribution
        /// Level 1: 1-3 atoms (min 1, max 3)
        /// Level 2: 1-2 atoms (min 1, max 2)  
        /// Level 3: 1-2 atoms (min 1, max 2)
        /// Total must equal totalLimit (default 5)
        /// </summary>
        public ReviewQuotaDistribution CalculateQuotas(List<ReviewAtom> atoms, int totalLimit = 5)
        {
            // Count atoms by level
            var nLevel1 = atoms.Count(a => a.Level == 1);
            var nLevel2 = atoms.Count(a => a.Level == 2);
            var nLevel3 = atoms.Count(a => a.Level == 3);
            var total = nLevel1 + nLevel2 + nLevel3;

            // Calculate initial quotas based on proportional distribution
            int quotaLevel1, quotaLevel2, quotaLevel3;

            if (total > 0)
            {
                // Proportional distribution with min/max constraints
                quotaLevel1 = Math.Min(3, Math.Max(1, (int)Math.Round((double)totalLimit * nLevel1 / total)));
                quotaLevel2 = Math.Min(2, Math.Max(1, (int)Math.Round((double)totalLimit * nLevel2 / total)));
                quotaLevel3 = Math.Min(2, Math.Max(1, (int)Math.Round((double)totalLimit * nLevel3 / total)));
            }
            else
            {
                // Default quotas when no atoms available
                quotaLevel1 = 2;
                quotaLevel2 = 2;
                quotaLevel3 = 1;
            }

            // Adjust quotas to ensure total equals totalLimit
            AdjustQuotasToLimit(ref quotaLevel1, ref quotaLevel2, ref quotaLevel3, totalLimit, total);

            return new ReviewQuotaDistribution
            {
                Level1Quota = quotaLevel1,
                Level2Quota = quotaLevel2,
                Level3Quota = quotaLevel3,
                TotalQuota = quotaLevel1 + quotaLevel2 + quotaLevel3,
                
                // Statistics
                Level1Count = nLevel1,
                Level2Count = nLevel2,
                Level3Count = nLevel3,
                TotalCount = total
            };
        }

        /// <summary>
        /// Adjust quotas to ensure the total equals the target limit
        /// </summary>
        private void AdjustQuotasToLimit(ref int quotaLevel1, ref int quotaLevel2, ref int quotaLevel3, int targetLimit, int totalAtoms)
        {
            // Only adjust if we have atoms to work with
            if (totalAtoms == 0) return;

            var currentTotal = quotaLevel1 + quotaLevel2 + quotaLevel3;
            
            while (currentTotal != targetLimit)
            {
                if (currentTotal > targetLimit)
                {
                    // Reduce quotas - prioritize reducing higher quotas first
                    if (quotaLevel1 > 1)
                    {
                        quotaLevel1--;
                    }
                    else if (quotaLevel2 > 1)
                    {
                        quotaLevel2--;
                    }
                    else if (quotaLevel3 > 1)
                    {
                        quotaLevel3--;
                    }
                    else
                    {
                        // Can't reduce further while maintaining minimums
                        break;
                    }
                }
                else
                {
                    // Increase quotas - prioritize increasing lower quotas first
                    if (quotaLevel1 < 3)
                    {
                        quotaLevel1++;
                    }
                    else if (quotaLevel2 < 2)
                    {
                        quotaLevel2++;
                    }
                    else if (quotaLevel3 < 2)
                    {
                        quotaLevel3++;
                    }
                    else
                    {
                        // Can't increase further while maintaining maximums
                        break;
                    }
                }
                
                currentTotal = quotaLevel1 + quotaLevel2 + quotaLevel3;
            }
        }
    }
}
