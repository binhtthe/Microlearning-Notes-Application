using Amazon.Lambda.Core;
using Common.Enums;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services;

/// <summary>
/// Service for evaluating responses across the 3-level review system
/// </summary>
public interface ILevelEvaluationService
{
    /// <summary>
    /// Evaluate a Level 1 (Flashcard) response
    /// </summary>
    Task<LevelEvaluationResult> EvaluateLevel1Async(
        string atomId, 
        LevelResponseData responseData, 
        Level1Content levelContent,
        ILambdaContext context);

    /// <summary>
    /// Evaluate a Level 2 (Rephrasing) response
    /// </summary>
    Task<LevelEvaluationResult> EvaluateLevel2Async(
        string atomId, 
        LevelResponseData responseData, 
        Level2Content levelContent,
        ILambdaContext context);

    /// <summary>
    /// Evaluate a Level 3 (Application) response
    /// </summary>
    Task<LevelEvaluationResult> EvaluateLevel3Async(
        string atomId, 
        LevelResponseData responseData, 
        Level3Content levelContent,
        ILambdaContext context);

    /// <summary>
    /// Calculate the next review interval based on level performance
    /// </summary>
    Task<ReviewScheduleResult> CalculateNextReviewAsync(
        string atomId,
        int level,
        LevelEvaluationResult evaluationResult,
        ReviewAtom atom,
        ILambdaContext context);

    /// <summary>
    /// Determine the next action based on evaluation result
    /// </summary>
    NextAction DetermineNextAction(
        LevelEvaluationResult evaluationResult,
        ReviewAtom atom,
        int currentLevel,
        bool requiresSelfEvaluation = false);

    /// <summary>
    /// Generate improvement suggestions based on performance
    /// </summary>
    Task<string[]> GenerateImprovementSuggestionsAsync(
        LevelEvaluationResult evaluationResult,
        int level,
        ILambdaContext context);
}

/// <summary>
/// Result of evaluating a level response
/// </summary>
public class LevelEvaluationResult
{
    public bool IsCorrect { get; set; }
    public double Score { get; set; } // 0-100
    public string Feedback { get; set; }
    public string Status { get; set; } // "completed", "failed", "partially_completed", "gave_up"
    public bool PassedLevel { get; set; }
    public bool RequiresRetry { get; set; }
    public bool RequiresSelfEvaluation { get; set; }
    public string[] MissingKeywords { get; set; } = new string[0];
    public string DetailedFeedback { get; set; }
    public int TimeSpentMs { get; set; }
    public bool GaveUp { get; set; }
}

/// <summary>
/// Result of calculating review schedule
/// </summary>
public class ReviewScheduleResult
{
    public string NextReviewDate { get; set; }
    public int IntervalDays { get; set; }
    public double EaseFactor { get; set; }
    public AtomLevelStatus NewLevelStatus { get; set; }
    public AtomMasteryStatus NewMasteryStatus { get; set; }
    public bool UnlockNextLevel { get; set; }
    public string ScheduleReason { get; set; }
}
