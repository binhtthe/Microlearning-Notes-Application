using Common.Models;
using System;
using System.Collections.Generic;

namespace Common.Responses
{
    /// <summary>
    /// Response when starting a Level 1 focused review session
    /// </summary>
    public class StartLevel1ReviewSessionResponse
    {
        public string SessionId { get; set; }
        public List<AtomForLevelReview> AtomsToReview { get; set; } = new();
        public int TotalAtoms { get; set; }
        public int EstimatedTimeMinutes { get; set; }
        public string CurrentAtomId { get; set; }
        public LevelQuestionData CurrentQuestion { get; set; }
        public string Message { get; set; }
        public Level1SessionProgress Progress { get; set; } = new();
        public Level1SessionSettings Settings { get; set; } = new();
    }

    /// <summary>
    /// Response when submitting a Level 1 response
    /// </summary>
    public class SubmitLevel1ResponseResponse
    {
        public bool IsCorrect { get; set; }
        public string Feedback { get; set; }
        public int Score { get; set; }
        public string CorrectAnswer { get; set; }
        public string Explanation { get; set; }

        // Next action guidance
        public string NextAction { get; set; } // continue, retry, skip, complete
        public bool HasNextQuestion { get; set; }
        public string NextAtomId { get; set; }

        // Retry question for incorrect answers with remaining attempts
        public Level1QuestionResponse RetryQuestion { get; set; }
        public bool HasRetryQuestion { get; set; }

        // Performance metrics
        public Level1PerformanceMetrics Performance { get; set; } = new();

        // Scheduling information - NextReviewDate removed (using priority-based system)
        public string ReviewInterval { get; set; }

        // Session progress
        public Level1SessionProgress Progress { get; set; } = new();

        // Attempt management for Strategy 3
        public int? RemainingAttempts { get; set; }
        public bool ShowContinueChoice { get; set; } = false;

        // 3-attempt system fields
        public int CurrentAttempt { get; set; }
        public int MaxAttempts { get; set; } = 3;
        public bool AtomComplete { get; set; }
        public bool PassedLevel1 { get; set; }
    }

    /// <summary>
    /// Response for Level 1 question generation
    /// </summary>
    public class Level1QuestionResponse
    {
        public string AtomId { get; set; }
        public string QuestionType { get; set; }
        public string QuestionText { get; set; }
        public string CorrectAnswer { get; set; }
        public List<string> Options { get; set; } = new();
        public string Hint { get; set; }
        public string Guidance { get; set; }
        public string Explanation { get; set; }

        // Flashcard specific
        public string Front { get; set; }
        public string Back { get; set; }

        // Matching specific
        public List<QuestionPair> Pairs { get; set; } = new();

        // Metadata
        public int AttemptNumber { get; set; }
        public int MaxAttempts { get; set; } = 3;
        public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
        public string GenerationSource { get; set; } = "python_ai"; // python_ai, fallback, cached
    }

    /// <summary>
    /// Progress tracking specific to Level 1 sessions
    /// </summary>
    public class Level1SessionProgress
    {
        public int CurrentAtomIndex { get; set; }
        public int TotalAtoms { get; set; }
        public int CompletedAtoms { get; set; }
        public int CorrectAnswers { get; set; }
        public int TotalAnswers { get; set; }
        public double AccuracyPercentage => TotalAnswers > 0 ? (double)CorrectAnswers / TotalAnswers * 100 : 0;

        // Question type breakdown
        public Dictionary<string, int> QuestionTypeCount { get; set; } = new();
        public Dictionary<string, int> QuestionTypeCorrect { get; set; } = new();

        // Timing
        public int ElapsedTimeMs { get; set; }
        public int EstimatedRemainingTimeMs { get; set; }
        public double AverageResponseTimeMs { get; set; }

        // Session status
        public string Status { get; set; } = "in_progress"; // in_progress, completed, paused, ended
        public DateTime StartedAt { get; set; }
        public DateTime? CompletedAt { get; set; }
    }

    /// <summary>
    /// Performance metrics for Level 1 sessions
    /// </summary>
    public class Level1PerformanceMetrics
    {
        public double OverallAccuracy { get; set; }
        public double AverageResponseTime { get; set; }
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public int HintsUsed { get; set; }
        public int QuestionsGivenUp { get; set; }

        // Question type performance
        public Dictionary<string, Level1QuestionTypeMetrics> QuestionTypeMetrics { get; set; } = new();

        // Improvement indicators
        public double ImprovementRate { get; set; }
        public string StrengthArea { get; set; }
        public string WeaknessArea { get; set; }
        public List<string> Recommendations { get; set; } = new();
    }

    /// <summary>
    /// Metrics for specific question types in Level 1
    /// </summary>
    public class Level1QuestionTypeMetrics
    {
        public string QuestionType { get; set; }
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public double Accuracy => TotalQuestions > 0 ? (double)CorrectAnswers / TotalQuestions * 100 : 0;
        public double AverageResponseTime { get; set; }
        public int HintsUsed { get; set; }
        public int GivenUpCount { get; set; }
        public string PerformanceLevel { get; set; } // excellent, good, needs_improvement, struggling
    }

    /// <summary>
    /// Settings specific to Level 1 sessions
    /// </summary>
    public class Level1SessionSettings
    {
        public bool ShowHints { get; set; } = true;
        public bool AllowQuestionRegeneration { get; set; } = true;
        public bool AvoidRepeatingQuestionTypes { get; set; } = true;
        public List<string> PreferredQuestionTypes { get; set; } = new();
        public List<string> DisabledQuestionTypes { get; set; } = new();
        public int MaxAttemptsPerAtom { get; set; } = 3;
        public int TimeoutPerQuestionMs { get; set; } = 120000; // 2 minutes
        public bool AutoProgressOnCorrect { get; set; } = true;
        public bool ShowExplanations { get; set; } = true;
    }

    /// <summary>
    /// Response for Level 1 session analytics
    /// </summary>
    public class Level1SessionAnalyticsResponse
    {
        public string SessionId { get; set; }
        public Level1SessionProgress Progress { get; set; }
        public Level1PerformanceMetrics Performance { get; set; }

        // Detailed breakdowns
        public List<Level1AtomResult> AtomResults { get; set; } = new();
        public Dictionary<string, object> TimingAnalysis { get; set; } = new();
        public Dictionary<string, object> AccuracyTrends { get; set; } = new();

        // Insights and recommendations
        public List<string> Insights { get; set; } = new();
        public List<string> Recommendations { get; set; } = new();
        public string OverallAssessment { get; set; }
    }

    /// <summary>
    /// Result for a single atom in Level 1
    /// </summary>
    public class Level1AtomResult
    {
        public string AtomId { get; set; }
        public string AtomTitle { get; set; }
        public string QuestionType { get; set; }
        public bool IsCorrect { get; set; }
        public int ResponseTimeMs { get; set; }
        public int AttemptNumber { get; set; }
        public bool UsedHint { get; set; }
        public bool GaveUp { get; set; }
        public string UserAnswer { get; set; }
        public string CorrectAnswer { get; set; }
        public DateTime CompletedAt { get; set; }
        public string Notes { get; set; }
    }

    /// <summary>
    /// Response when getting Level 1 session status
    /// </summary>
    public class GetLevel1SessionResponse
    {
        public string SessionId { get; set; }
        public string Status { get; set; }
        public Level1SessionProgress Progress { get; set; }
        public Level1SessionSettings Settings { get; set; }
        public string CurrentAtomId { get; set; }
        public int CurrentAtomIndex { get; set; }
        public int TotalAtoms { get; set; }
        public List<string> AtomsToReview { get; set; } = new List<string>();
    }

    /// <summary>
    /// Response when ending a Level 1 session
    /// </summary>
    public class EndLevel1SessionResponse
    {
        public string SessionId { get; set; }
        public Level1SessionProgress FinalProgress { get; set; }
        public Level1PerformanceMetrics FinalMetrics { get; set; }
        public List<Level1AtomResult> Results { get; set; } = new();

        // Summary
        public string SessionSummary { get; set; }
        public List<string> Achievements { get; set; } = new();
        public List<string> AreasForImprovement { get; set; } = new();

        // Next steps
        public DateTime? NextRecommendedSession { get; set; }
        public List<string> RecommendedAtoms { get; set; } = new();
        public string NextLevelReadiness { get; set; } // ready, needs_more_practice, not_ready
    }

    /// <summary>
    /// Response for Level 1 continue choice handling
    /// </summary>
    public class Level1ContinueChoiceResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public string NextAction { get; set; } // "continue_to_next", "scheduled", "error"
        // NextReviewDate removed - using priority-based system
        public int? RemainingAttempts { get; set; }
    }
}
