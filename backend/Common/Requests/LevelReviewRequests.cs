using System.Collections.Generic;

namespace Common.Requests;

/// <summary>
/// Request to start a level-based review session
/// </summary>
public class StartLevelReviewSessionRequest
{
    public string UserId { get; set; }
    public string SessionType { get; set; } = "level_based";
    public int MaxAtoms { get; set; } = 15;
    public bool ShuffleOrder { get; set; } = false; // Atom-by-atom approach doesn't shuffle
    public bool ShowHints { get; set; } = true;
}

/// <summary>
/// Request to submit a response for a specific level
/// </summary>
public class SubmitLevelResponseRequest
{
    public string AtomId { get; set; }
    public int Level { get; set; } // 1, 2, or 3
    public LevelResponseData ResponseData { get; set; }
}

/// <summary>
/// Response data for different levels
/// </summary>
public class LevelResponseData
{
    // Common fields
    public int ResponseTimeMs { get; set; }
    public string UserAnswer { get; set; }
    
    // Level 1 specific (Flashcards)
    public string SelectedOption { get; set; }
    public bool IsCorrect { get; set; }
    
    // Level 2 specific (Rephrasing)
    public string RephrasedContent { get; set; }
    public double CalculatedScore { get; set; }
    
    // Level 3 specific (Application)
    public string CodeSubmission { get; set; }
    public string ApplicationAnswer { get; set; }
    public List<string> TestResults { get; set; } = new();
    
    // Self-evaluation data
    public SelfEvaluationData SelfEvaluation { get; set; }
    
    // User actions
    public bool GaveUp { get; set; } = false;
    public bool RequestedHint { get; set; } = false;
    public string Notes { get; set; }
}

/// <summary>
/// Self-evaluation data for high-scoring users
/// </summary>
public class SelfEvaluationData
{
    public int ConfidenceLevel { get; set; } // 1-5 scale
    public int FeelingOfMastery { get; set; } // 1-5 scale
    public bool WantsEarlierReview { get; set; }
    public bool FeelsUnsure { get; set; }
    public string Notes { get; set; }
}

/// <summary>
/// Request to progress to the next level or atom
/// </summary>
public class ProgressReviewRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public int CurrentLevel { get; set; }
    public string Action { get; set; } // "next_level", "next_atom", "retry_level", "give_up"
}
