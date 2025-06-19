using System.Collections.Generic;

namespace Common.Requests;

/// <summary>
/// Request to start a Level 1 focused review session
/// </summary>
public class StartLevel1ReviewSessionRequest
{
    public string UserId { get; set; }
    public string SessionType { get; set; } = "level1_focused";
    public int MaxAtoms { get; set; } = 15;
    public bool ShuffleOrder { get; set; } = false;
    public bool ShowHints { get; set; } = true;
    public List<string> PreferredQuestionTypes { get; set; } = new();
    public List<string> DisabledQuestionTypes { get; set; } = new();

    /// <summary>
    /// Specific question type for the first question (multiple_choice, true_false, fill_in_blank, flashcard, matching)
    /// </summary>
    public string QuestionType { get; set; }
}

/// <summary>
/// Request to set Level 1 question preferences
/// </summary>
public class Level1QuestionPreferencesRequest
{
    public string SessionId { get; set; }
    public List<string> PreferredQuestionTypes { get; set; } = new();
    public List<string> DisabledQuestionTypes { get; set; } = new();
    public bool ShowHints { get; set; } = true;
    public bool AllowQuestionRegeneration { get; set; } = true;
    public int MaxAttemptsPerAtom { get; set; } = 3;
    public bool AutoProgressOnCorrect { get; set; } = true;
}

/// <summary>
/// Request to submit a Level 1 response
/// </summary>
public class SubmitLevel1ResponseRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string QuestionId { get; set; }
    public string UserAnswer { get; set; }
    public string SelectedOption { get; set; }
    public int ResponseTimeMs { get; set; }
    public bool RequestedHint { get; set; } = false;
    public string Notes { get; set; }
}

/// <summary>
/// Request to get the next Level 1 question
/// </summary>
public class NextLevel1QuestionRequest
{
    public string SessionId { get; set; }
    public string CurrentAtomId { get; set; }
    public bool SkipCurrent { get; set; } = false;
    public string PreferredQuestionType { get; set; }
}

/// <summary>
/// Request to generate a new Level 1 question (separated from session start)
/// </summary>
public class GenerateLevel1QuestionRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string QuestionType { get; set; } // Specific type: multiple_choice, true_false, fill_in_blank, flashcard, matching
    public List<string> PreferredQuestionTypes { get; set; } = new();
    public List<string> DisabledQuestionTypes { get; set; } = new();
    public bool? ShowHints { get; set; } = true;
    public bool AvoidLastQuestionType { get; set; } = true;
}

/// <summary>
/// Request to regenerate a Level 1 question
/// </summary>
public class RegenerateLevel1QuestionRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string CurrentQuestionId { get; set; }
    public string AvoidQuestionType { get; set; }
    public List<string> PreferredQuestionTypes { get; set; } = new();
    public string Reason { get; set; } // "too_easy", "too_hard", "unclear", "prefer_different_type"
}

/// <summary>
/// Request to handle user's choice when they have remaining attempts
/// </summary>
public class Level1ContinueChoiceRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string Choice { get; set; } // "continue_later" or "schedule_review"
    public DateTime? ScheduledDate { get; set; } // Only used when choice is "schedule_review"
}

/// <summary>
/// Request to get Level 1 session analytics
/// </summary>
public class Level1SessionAnalyticsRequest
{
    public string SessionId { get; set; }
    public string UserId { get; set; }
    public bool IncludeDetailedMetrics { get; set; } = true;
    public bool IncludeAtomBreakdown { get; set; } = true;
    public bool IncludeQuestionTypeAnalysis { get; set; } = true;
    public bool IncludeTimeAnalysis { get; set; } = true;
}