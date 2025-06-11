using System.Collections.Generic;

namespace Common.Requests
{
    /// <summary>
    /// Request to start a Level 1 (Recognition) focused review session
    /// </summary>
    public class StartLevel1ReviewSessionRequest
    {
        public string UserId { get; set; }
        public int MaxAtoms { get; set; } = 15;
        public bool ShuffleOrder { get; set; } = false;
        public bool ShowHints { get; set; } = true;
        public List<string> PreferredQuestionTypes { get; set; } = new(); // multiple_choice, true_false, fill_in_blank, flashcard
        public bool AvoidRepeatingQuestionTypes { get; set; } = true;
    }

    /// <summary>
    /// Request to submit a Level 1 response
    /// </summary>
    public class SubmitLevel1ResponseRequest
    {
        public string AtomId { get; set; }
        public int ResponseTimeMs { get; set; }
        public string UserAnswer { get; set; }
        
        // Multiple choice / Fill-in-blank specific
        public string SelectedOption { get; set; }
        
        // True/False specific
        public bool? TrueFalseAnswer { get; set; }
        
        // Flashcard specific
        public bool? RememberedCorrectly { get; set; }
        
        // General validation
        public bool IsCorrect { get; set; }
        
        // Question metadata
        public string QuestionType { get; set; }
        public string QuestionText { get; set; }
        public string CorrectAnswer { get; set; }
        
        // User actions
        public bool GaveUp { get; set; } = false;
        public bool RequestedHint { get; set; } = false;
        public string Notes { get; set; }
        
        // Self-evaluation (optional)
        public Level1SelfEvaluation SelfEvaluation { get; set; }
    }

    /// <summary>
    /// Request to get the next Level 1 question
    /// </summary>
    public class NextLevel1QuestionRequest
    {
        public string CurrentAtomId { get; set; }
        public string Action { get; set; } = "next_atom"; // next_atom, retry_atom, skip_atom
        public string LastQuestionType { get; set; }
    }

    /// <summary>
    /// Self-evaluation data specific to Level 1
    /// </summary>
    public class Level1SelfEvaluation
    {
        public int ConfidenceLevel { get; set; } // 1-5 scale
        public bool FeelsEasy { get; set; }
        public bool NeedsMorePractice { get; set; }
        public bool WantsToSkip { get; set; }
        public string PreferredQuestionType { get; set; }
        public string Notes { get; set; }
    }

    /// <summary>
    /// Request for Level 1 question generation preferences
    /// </summary>
    public class Level1QuestionPreferencesRequest
    {
        public string AtomId { get; set; }
        public string LastQuestionType { get; set; }
        public List<string> AvoidQuestionTypes { get; set; } = new();
        public List<string> PreferQuestionTypes { get; set; } = new();
        public int DifficultyLevel { get; set; } = 1; // 1-3, where 1 is easiest
        public bool IncludeHints { get; set; } = true;
        public bool IncludeGuidance { get; set; } = true;
    }

    /// <summary>
    /// Request to regenerate a Level 1 question
    /// </summary>
    public class RegenerateLevel1QuestionRequest
    {
        public string AtomId { get; set; }
        public string CurrentQuestionType { get; set; }
        public string Reason { get; set; } // too_easy, too_hard, unclear, prefer_different_type
        public string PreferredQuestionType { get; set; }
    }

    /// <summary>
    /// Request for Level 1 session analytics
    /// </summary>
    public class Level1SessionAnalyticsRequest
    {
        public string SessionId { get; set; }
        public bool IncludeQuestionTypeBreakdown { get; set; } = true;
        public bool IncludeTimingAnalysis { get; set; } = true;
        public bool IncludeAccuracyMetrics { get; set; } = true;
    }
}
