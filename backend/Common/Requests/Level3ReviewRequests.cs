using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Common.Requests;

/// <summary>
/// Request to start a Level 3 focused review session
/// Level 3 uses enhanced content analysis and application-level questions
/// </summary>
public class StartLevel3ReviewSessionRequest
{
    public string UserId { get; set; }
    public string SessionType { get; set; } = "level3_focused";
    public int MaxAtoms { get; set; } = 10; // Fewer atoms for Level 3 due to complexity
    public bool ShuffleOrder { get; set; } = false;
    public bool ShowHints { get; set; } = true;
    public bool UseEnhancedAnalysis { get; set; } = true; // Use intelligent content analysis
    public string PreferredQuestionType { get; set; } = "application"; // Only application type for Level 3
    public List<string> DisabledQuestionTypes { get; set; } = new List<string>(); // Not used - kept for compatibility
    public string DifficultyLevel { get; set; } = "intermediate"; // beginner, intermediate, advanced
    public string IndustryFocus { get; set; } = "general"; // general, tech, business, science
}

/// <summary>
/// Request to set Level 3 question preferences
/// </summary>
public class Level3QuestionPreferencesRequest
{
    public string SessionId { get; set; }
    public bool ShowHints { get; set; } = true;
    public bool UseEnhancedAnalysis { get; set; } = true; // Use intelligent content analysis
    public int MaxCharacters { get; set; } = 2000; // Character limit for application responses
    public int MinWords { get; set; } = 100; // Minimum word count
    public string PreferredQuestionType { get; set; } = "application";
    public List<string> DisabledQuestionTypes { get; set; } = new List<string>(); // Not used - kept for compatibility
    public string DifficultyLevel { get; set; } = "intermediate";
    public bool RequireMultiStepSolution { get; set; } = false;
}

/// <summary>
/// Request to submit a Level 3 response
/// </summary>
public class SubmitLevel3ResponseRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string QuestionId { get; set; }
    public string UserAnswer { get; set; } // Application response
    public int ResponseTimeMs { get; set; }
    public bool RequestedHint { get; set; } = false;
    public string Notes { get; set; }
    public List<string> AttachedFiles { get; set; } = new List<string>(); // For code submissions, diagrams, etc.
    public Dictionary<string, object> AdditionalData { get; set; } = new Dictionary<string, object>();
}

/// <summary>
/// Request to get a Level 3 question (for session-based endpoints)
/// </summary>
public class GetLevel3QuestionRequest
{
    [JsonPropertyName("sessionId")]
    public string SessionId { get; set; }

    [JsonPropertyName("atomId")]
    public string AtomId { get; set; }

    [JsonPropertyName("userId")]
    public string UserId { get; set; } // User ID extracted from JWT

    [JsonPropertyName("questionType")]
    public string QuestionType { get; set; } // Optional: specific question type

    [JsonPropertyName("useEnhancedAnalysis")]
    public bool UseEnhancedAnalysis { get; set; } = true;

    [JsonPropertyName("regenerateQuestion")]
    public bool RegenerateQuestion { get; set; } = false; // Force regeneration

    [JsonPropertyName("preferences")]
    public Dictionary<string, object> Preferences { get; set; } = new Dictionary<string, object>();
}

/// <summary>
/// Request body for Level 3 question endpoint (sessionId comes from URL path)
/// </summary>
public class Level3QuestionRequestBody
{
    public string AtomId { get; set; }
    public string QuestionType { get; set; } // Optional: specific question type
    public string UserId { get; set; } // User ID passed in request body
}

/// <summary>
/// Request to end a Level 3 session
/// </summary>
public class EndLevel3SessionRequest
{
    public string SessionId { get; set; }
    public string UserId { get; set; }
    public string Reason { get; set; } = "completed"; // completed, timeout, user_ended
    public Dictionary<string, object> FinalMetrics { get; set; } = new Dictionary<string, object>();
}

/// <summary>
/// Request to analyze content for enhanced question generation
/// </summary>
public class AnalyzeContentRequest
{
    public string AtomContent { get; set; }
    public string UserId { get; set; }

}
