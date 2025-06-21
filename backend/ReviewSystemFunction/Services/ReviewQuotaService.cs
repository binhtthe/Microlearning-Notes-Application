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
        /// Level 1: 4-8 atoms (min 4, max 8)
        /// Level 2: 3-6 atoms (min 3, max 6)  
        /// Level 3: 2-4 atoms (min 2, max 4)
        /// Total must equal totalLimit (default 15)
        /// </summary>
        public ReviewQuotaDistribution CalculateQuotas(List<ReviewAtom> atoms, int totalLimit = 15)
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
                quotaLevel1 = Math.Min(8, Math.Max(4, (int)Math.Round((double)totalLimit * nLevel1 / total)));
                quotaLevel2 = Math.Min(6, Math.Max(3, (int)Math.Round((double)totalLimit * nLevel2 / total)));
                quotaLevel3 = Math.Min(4, Math.Max(2, (int)Math.Round((double)totalLimit * nLevel3 / total)));
            }
            else
            {
                // Default quotas when no atoms available
                quotaLevel1 = 4;
                quotaLevel2 = 3;
                quotaLevel3 = 2;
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
                    if (quotaLevel1 > 4)
                    {
                        quotaLevel1--;
                    }
                    else if (quotaLevel2 > 3)
                    {
                        quotaLevel2--;
                    }
                    else if (quotaLevel3 > 2)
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
                    if (quotaLevel1 < 8)
                    {
                        quotaLevel1++;
                    }
                    else if (quotaLevel2 < 6)
                    {
                        quotaLevel2++;
                    }
                    else if (quotaLevel3 < 4)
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
