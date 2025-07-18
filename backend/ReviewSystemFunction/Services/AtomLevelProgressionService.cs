using Amazon.Lambda.Core;
using Common.Enums;
using Common.Models;
using Common.Repositories;
using System;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service responsible for determining which level an atom should be reviewed at
    /// and managing progression between levels 1, 2, and 3
    /// DEPRECATED: Use UnifiedReviewOrchestrationService for level progression
    /// </summary>
    [Obsolete("AtomLevelProgressionService is deprecated. Use UnifiedReviewOrchestrationService for level progression.")]
    public class AtomLevelProgressionService : IAtomLevelProgressionService
    {
        private readonly IAtomRepository _atomRepository;

        public AtomLevelProgressionService(IAtomRepository atomRepository)
        {
            _atomRepository = atomRepository ?? throw new ArgumentNullException(nameof(atomRepository));
        }

        /// <summary>
        /// Determines which level an atom should be reviewed at based on its current status
        /// DEPRECATED: Use UnifiedReviewOrchestrationService instead
        /// </summary>
        public async Task<AtomLevelProgression> DetermineReviewLevelAsync(string atomId, ILambdaContext context)
        {
            await Task.CompletedTask; // Suppress async warning
            throw new NotSupportedException("AtomLevelProgressionService is deprecated. Use UnifiedReviewOrchestrationService for level progression.");
        }

        /// <summary>
        /// Determines the next level an atom should progress to after completing current level
        /// DEPRECATED: Use UnifiedReviewOrchestrationService instead
        /// </summary>
        public async Task<AtomLevelProgression> DetermineNextLevelAsync(string atomId, int currentLevel, bool passed, ILambdaContext context)
        {
            await Task.CompletedTask; // Suppress async warning
            throw new NotSupportedException("AtomLevelProgressionService is deprecated. Use UnifiedReviewOrchestrationService for level progression.");
        }

        /// <summary>
        /// Checks if an atom is ready for review at any level
        /// DEPRECATED: Use UnifiedReviewOrchestrationService instead
        /// </summary>
        public async Task<bool> IsAtomReadyForReviewAsync(string atomId, ILambdaContext context)
        {
            await Task.CompletedTask; // Suppress async warning
            throw new NotSupportedException("AtomLevelProgressionService is deprecated. Use UnifiedReviewOrchestrationService for level progression.");
        }

        /// <summary>
        /// Gets the appropriate service interface for the atom's current review level
        /// DEPRECATED: Use UnifiedReviewOrchestrationService instead
        /// </summary>
        public string GetServiceTypeForLevel(int level)
        {
            throw new NotSupportedException("AtomLevelProgressionService is deprecated. Use UnifiedReviewOrchestrationService for level progression.");
        }

    }
}
