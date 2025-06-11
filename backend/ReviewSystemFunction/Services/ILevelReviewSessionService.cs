using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services;

/// <summary>
/// Service for managing level-based review sessions
/// </summary>
public interface ILevelReviewSessionService
{
    /// <summary>
    /// Start a new level-based review session
    /// </summary>
    Task<StartLevelReviewSessionResponse> StartLevelReviewSessionAsync(
        StartLevelReviewSessionRequest request, 
        ILambdaContext context);

    /// <summary>
    /// Submit a response for a specific level
    /// </summary>
    Task<SubmitLevelResponseResponse> SubmitLevelResponseAsync(
        string sessionId,
        SubmitLevelResponseRequest request,
        ILambdaContext context);

    /// <summary>
    /// Progress to the next level or atom
    /// </summary>
    Task<StartLevelReviewSessionResponse> ProgressReviewAsync(
        ProgressReviewRequest request,
        ILambdaContext context);

    /// <summary>
    /// End a level-based review session
    /// </summary>
    Task<EndReviewSessionResponse> EndLevelReviewSessionAsync(
        string sessionId,
        ILambdaContext context);

    /// <summary>
    /// Get current session status
    /// </summary>
    Task<GetSessionResponse> GetLevelReviewSessionAsync(
        string sessionId,
        ILambdaContext context);

    /// <summary>
    /// Get the current question for an atom and level
    /// </summary>
    Task<LevelQuestionData> GetLevelQuestionAsync(
        string atomId,
        int level,
        ILambdaContext context);

    /// <summary>
    /// Update atom level status and scheduling
    /// </summary>
    Task UpdateAtomLevelStatusAsync(
        string atomId,
        int level,
        ReviewScheduleResult scheduleResult,
        ILambdaContext context);

    /// <summary>
    /// Get atoms that need review for a user
    /// </summary>
    Task<AtomForLevelReview[]> GetAtomsForLevelReviewAsync(
        string userId,
        int maxAtoms,
        ILambdaContext context);

    /// <summary>
    /// Determine the current level for an atom
    /// </summary>
    int GetCurrentLevelForAtom(ReviewAtom atom);

    /// <summary>
    /// Check if an atom is ready for review
    /// </summary>
    bool IsAtomReadyForReview(ReviewAtom atom);

    /// <summary>
    /// Calculate session progress
    /// </summary>
    LevelSessionProgress CalculateSessionProgress(
        LevelReviewSession session,
        AtomForLevelReview[] atoms);
}

/// <summary>
/// Extended review session model for level-based reviews
/// </summary>
public class LevelReviewSession : ReviewSession
{
    public string CurrentAtomId { get; set; }
    public int CurrentLevel { get; set; }
    public int CurrentAtomIndex { get; set; }
    public int CompletedLevels { get; set; }
    public int TotalLevels { get; set; }
    public string SessionMode { get; set; } = "atom_by_atom"; // atom_by_atom or level_by_level
}
