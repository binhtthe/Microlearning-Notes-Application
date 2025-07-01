using Amazon.Lambda.Core;
using Common.Enums;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service interface for managing atom level progression and determining review levels
    /// </summary>
    public interface IAtomLevelProgressionService
    {
        /// <summary>
        /// Determines which level an atom should be reviewed at based on its current status
        /// </summary>
        Task<AtomLevelProgression> DetermineReviewLevelAsync(string atomId, ILambdaContext context);

        /// <summary>
        /// Determines the next level an atom should progress to after completing current level
        /// </summary>
        Task<AtomLevelProgression> DetermineNextLevelAsync(string atomId, int currentLevel, bool passed, ILambdaContext context);

        /// <summary>
        /// Checks if an atom is ready for review at any level
        /// </summary>
        Task<bool> IsAtomReadyForReviewAsync(string atomId, ILambdaContext context);

        /// <summary>
        /// Gets the appropriate service type name for the atom's current review level
        /// </summary>
        string GetServiceTypeForLevel(int level);
    }

    /// <summary>
    /// Represents the progression status and level information for an atom
    /// </summary>
    public class AtomLevelProgression
    {
        public string AtomId { get; set; } = string.Empty;
        public int CurrentReviewLevel { get; set; }
        public AtomProgressionStatus ProgressionStatus { get; set; }
        public string NextAction { get; set; } = string.Empty;
        public bool CanProgress { get; set; }
        public AtomLevelStatus Level1Status { get; set; }
        public AtomLevelStatus Level2Status { get; set; }
        public AtomLevelStatus Level3Status { get; set; }
        public string ReasonForLevel { get; set; } = string.Empty;
    }

    /// <summary>
    /// Represents the overall progression status of an atom across all levels
    /// </summary>
    public enum AtomProgressionStatus
    {
        /// <summary>
        /// Atom is ready for review at its current level
        /// </summary>
        ReadyForReview,

        /// <summary>
        /// Atom needs to retry current level (failed but can retry)
        /// </summary>
        NeedsRetry,

        /// <summary>
        /// Atom is waiting for retry (single-attempt levels like 2 and 3)
        /// </summary>
        WaitingForRetry,

        /// <summary>
        /// Atom is ready to progress to the next level
        /// </summary>
        ReadyForNextLevel,

        /// <summary>
        /// Atom is waiting for previous level to be completed
        /// </summary>
        WaitingForPreviousLevel,

        /// <summary>
        /// All levels have been completed successfully
        /// </summary>
        AllLevelsCompleted
    }
}
