using Common.Models;
using Common.Enums;
using System.Collections.Generic;
namespace Common.Responses
{

/// <summary>
/// Response when starting a level-based review session
/// </summary>
public class StartLevelReviewSessionResponse
{
    public string SessionId { get; set; }
    public List<AtomForLevelReview> AtomsToReview { get; set; } = new();
    public int TotalAtoms { get; set; }
    public int EstimatedTimeMinutes { get; set; }
    public string CurrentAtomId { get; set; }
    public int CurrentLevel { get; set; }
    public LevelQuestionData CurrentQuestion { get; set; }
    public string Message { get; set; }
    public LevelSessionProgress Progress { get; set; } = new();
}

/// <summary>
/// Atom data for level-based review
/// </summary>
public class AtomForLevelReview
{
    public string AtomId { get; set; }
    public string UserId { get; set; }
    public string Title { get; set; }
    public string Content { get; set; }
    public string Type { get; set; }
    public List<string> Tags { get; set; } = new();
    public AtomMasteryStatus MasteryStatus { get; set; }
    public AtomLevelStatus Level1Status { get; set; }
    public AtomLevelStatus Level2Status { get; set; }
    public AtomLevelStatus Level3Status { get; set; }
    public int CurrentLevel { get; set; }
    public int MaxLevel { get; set; } = 3;
    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; } = 3;
    public string LastReviewDate { get; set; }
    // NextReviewDate removed - using priority-based system
    public double Priority { get; set; } = 0.5;
}

/// <summary>
/// Question data for a specific level
/// </summary>
public class LevelQuestionData
{
    public int Level { get; set; }
    public string AtomId { get; set; }
    public string AtomTitle { get; set; }
    public string AtomContent { get; set; }
    public string Question { get; set; }
    public string QuestionType { get; set; }
    public List<string> Options { get; set; } = new(); // For multiple choice questions
    public string CorrectAnswer { get; set; } // For validation
    public string Guidance { get; set; }
    public string Hint { get; set; }
    public bool ShowHint { get; set; } = false;
    public int AttemptNumber { get; set; }
    public int MaxAttempts { get; set; } = 3;

    // Flashcard-specific fields
    public string Front { get; set; } // Front of flashcard
    public string Back { get; set; }  // Back of flashcard

    // Matching question fields
    public List<QuestionPair> Pairs { get; set; } = new();
}

/// <summary>
/// Data structure for matching question pairs
/// </summary>
public class QuestionPair
{
    public string Term { get; set; }
    public string Description { get; set; }
}

/// <summary>
/// Response after submitting a level response
/// </summary>
public class SubmitLevelResponseResponse
{
    public bool IsCorrect { get; set; }
    public double Score { get; set; }
    public string Feedback { get; set; }
    public LevelResult Result { get; set; }
    public NextAction NextAction { get; set; }
    public LevelQuestionData NextQuestion { get; set; }
    public LevelSessionProgress Progress { get; set; }
    public List<string> ImprovementSuggestions { get; set; } = new();
}

/// <summary>
/// Result of a level attempt
/// </summary>
public class LevelResult
{
    public int Level { get; set; }
    public string AtomId { get; set; }
    public bool Passed { get; set; }
    public double Score { get; set; }
    public int AttemptNumber { get; set; }
    public int TimeSpentMs { get; set; }
    public bool GaveUp { get; set; }
    public string Status { get; set; } // "completed", "failed", "partially_completed", "gave_up"
    // NextReviewDate removed - using priority-based system
}

/// <summary>
/// Next action to take in the review session
/// </summary>
public class NextAction
{
    public string Action { get; set; } // "next_level", "next_atom", "retry_level", "self_evaluate", "session_complete"
    public string Message { get; set; }
    public bool RequiresSelfEvaluation { get; set; } = false;
    public int DelayBeforeNextMs { get; set; } = 0;
}

/// <summary>
/// Level-based session progress tracking
/// </summary>
public class LevelSessionProgress
{
    public int CurrentAtomIndex { get; set; }
    public int TotalAtoms { get; set; }
    public int CompletedAtoms { get; set; }
    public int MasteredAtoms { get; set; }
    public int CurrentLevel { get; set; }
    public string CurrentAtomId { get; set; }
    public double OverallProgress { get; set; } // 0-100%
    public int EstimatedTimeRemainingMinutes { get; set; }
}
}
