using System.Collections.Generic;

namespace Common.Requests;

/// <summary>
/// Request to start a Level 2 focused review session
/// Based on Level2Idea: Essay questions with NLP evaluation from note paragraphs
/// </summary>
public class StartLevel2ReviewSessionRequest
{
    public string UserId { get; set; }
    public string SessionType { get; set; } = "level2_focused";
    public int MaxAtoms { get; set; } = 15;
    public bool ShuffleOrder { get; set; } = false;
    public bool ShowHints { get; set; } = true;
}

/// <summary>
/// Request to set Level 2 question preferences
/// </summary>
public class Level2QuestionPreferencesRequest
{
    public string SessionId { get; set; }
    public bool ShowHints { get; set; } = true;
    public int MaxAttemptsPerAtom { get; set; } = 3;
    public bool AutoProgressOnCorrect { get; set; } = true;
    public int MaxCharacters { get; set; } = 1000; // Character limit for essay
}

/// <summary>
/// Request to submit a Level 2 response
/// </summary>
public class SubmitLevel2ResponseRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string QuestionId { get; set; }
    public string UserAnswer { get; set; } // Essay response
    public int ResponseTimeMs { get; set; }
    public bool RequestedHint { get; set; } = false;
    public string Notes { get; set; }
}

/// <summary>
/// Request to get the next Level 2 question
/// </summary>
public class NextLevel2QuestionRequest
{
    public string SessionId { get; set; }
    public string CurrentAtomId { get; set; }
    public bool SkipCurrent { get; set; } = false;
}

/// <summary>
/// Request to regenerate a Level 2 question
/// </summary>
public class RegenerateLevel2QuestionRequest
{
    public string SessionId { get; set; }
    public string AtomId { get; set; }
    public string AvoidQuestionStyle { get; set; } // Question style to avoid
}

/// <summary>
/// Request for Level 2 session analytics
/// </summary>
public class Level2SessionAnalyticsRequest
{
    public string SessionId { get; set; }
    public bool IncludeNLPAnalysis { get; set; } = true;
    public bool IncludeProgressTrends { get; set; } = true;
    public bool IncludeRecommendations { get; set; } = true;
}
