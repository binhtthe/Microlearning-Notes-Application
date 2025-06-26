using Common.Models;
using System;
using System.Collections.Generic;

namespace Common.Responses
{
    /// <summary>
    /// Response when starting a Level 2 focused review session
    /// </summary>
    public class StartLevel2ReviewSessionResponse
    {
        public string SessionId { get; set; }
        public List<AtomForLevelReview> AtomsToReview { get; set; } = new();
        public int TotalAtoms { get; set; }
        public int EstimatedTimeMinutes { get; set; }
        public string CurrentAtomId { get; set; }
        public LevelQuestionData CurrentQuestion { get; set; }
        public string Message { get; set; }
        public Level2SessionProgress Progress { get; set; } = new();
        public Level2SessionSettings Settings { get; set; } = new();
    }

    /// <summary>
    /// Response when submitting a Level 2 response
    /// </summary>
    public class SubmitLevel2ResponseResponse
    {
        public bool IsCorrect { get; set; }
        public string Feedback { get; set; }
        public int Score { get; set; } // Percentage score based on keyword matching
        public string CorrectAnswer { get; set; }
        public string Explanation { get; set; }

        // Level 2 specific feedback - NLP-based
        public double SemanticSimilarity { get; set; } // 0.0 to 1.0
        public double ConceptCoverage { get; set; } // 0.0 to 1.0
        public List<string> IdentifiedConcepts { get; set; } = new();
        public List<string> MissingConcepts { get; set; } = new();
        public string DetailedFeedback { get; set; } // AI-generated feedback
        public Level2EvaluationLevel EvaluationLevel { get; set; } // Excellent, Good, NeedsImprovement, Inadequate

        // Next action guidance
        public string NextAction { get; set; } // continue, retry, skip, complete
        public bool HasNextQuestion { get; set; }
        public string NextAtomId { get; set; }
        public bool ShouldUnlockLevel3 { get; set; } = false;

        // Performance metrics
        public Level2PerformanceMetrics Performance { get; set; } = new();

        // Scheduling information - NextReviewDate removed (using priority-based system)
        public string ReviewInterval { get; set; }

        // Session progress
        public Level2SessionProgress Progress { get; set; } = new();
    }

    /// <summary>
    /// Response for Level 2 question generation
    /// </summary>
    public class Level2QuestionResponse
    {
        public string AtomId { get; set; }
        public string QuestionId { get; set; } = Guid.NewGuid().ToString(); // Unique ID for this question instance
        public string QuestionType { get; set; } = "essay"; // Always essay for Level 2
        public string QuestionText { get; set; }
        public string Hint { get; set; }
        public string Guidance { get; set; }
        public string Explanation { get; set; }

        // Level 2 specific - generated from note paragraph
        public string NoteParagraph { get; set; } // The source paragraph from note
        public string ExampleAnswer { get; set; } // Example of a good answer
        public int MaxCharacters { get; set; } = 1000; // Character limit for essay
        public int MinWords { get; set; } = 50; // Minimum words expected
        public List<string> KeyConcepts { get; set; } = new(); // Key concepts to evaluate
    }

    /// <summary>
    /// Progress tracking for Level 2 sessions
    /// </summary>
    public class Level2SessionProgress
    {
        public int CurrentAtomIndex { get; set; }
        public int TotalAtoms { get; set; }
        public int CompletedAtoms { get; set; }
        public int CorrectAnswers { get; set; }
        public int PartialAnswers { get; set; }
        public int IncorrectAnswers { get; set; }
        public int TotalAnswers { get; set; }
        public double AverageScore { get; set; }

        // Level 2 percentage-based evaluation metrics
        public int HighScoreCount { get; set; } // Number of atoms with score >= 90% (Excellent)
        public int MediumScoreCount { get; set; } // Number of atoms with score 70-89% (Good)
        public int LowScoreCount { get; set; } // Number of atoms with score < 70% (NeedsImprovement + Inadequate)

        public int AtomsUnlockedForLevel3 { get; set; }
    }

    /// <summary>
    /// Performance metrics for Level 2
    /// </summary>
    public class Level2PerformanceMetrics
    {
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public int PartialAnswers { get; set; }
        public int IncorrectAnswers { get; set; }
        public double AccuracyRate { get; set; }
        public double AverageScore { get; set; }
        public int AverageResponseTime { get; set; }
        public double ConceptMasteryRate { get; set; } // Added for frontend compatibility
        public string ImprovementTrend { get; set; } = ""; // Added for frontend compatibility
        public int TotalKeywordsMatched { get; set; }
        public int TotalKeywordsPossible { get; set; }
        public double KeywordMatchRate { get; set; }
        public List<string> StrongKeywords { get; set; } = new(); // Keywords user consistently gets
        public List<string> WeakKeywords { get; set; } = new(); // Keywords user often misses
    }

    /// <summary>
    /// Settings specific to Level 2 sessions
    /// </summary>
    public class Level2SessionSettings
    {
        public bool ShowHints { get; set; } = true;
        public int MaxAttemptsPerAtom { get; set; } = 3;
        public int TimeoutPerQuestionMs { get; set; } = 600000; // 10 minutes for Level 2 essays
        public bool AutoProgressOnCorrect { get; set; } = true;
        public bool ShowExplanations { get; set; } = true;
        public int MaxCharacters { get; set; } = 1000;
        public int MinWords { get; set; } = 50;
        public bool UseAIEvaluation { get; set; } = true;
    }

    /// <summary>
    /// Evaluation levels for Level 2 responses
    /// </summary>
    public enum Level2EvaluationLevel
    {
        Excellent,        // ≥90% semantic similarity, comprehensive understanding
        Good,            // 70-89% semantic similarity, good understanding
        NeedsImprovement, // 50-69% semantic similarity, partial understanding
        Inadequate       // <50% semantic similarity, poor understanding
    }

    /// <summary>
    /// Result for individual atom in Level 2
    /// </summary>
    public class Level2AtomResult
    {
        public string AtomId { get; set; }
        public string AtomTitle { get; set; }
        public int AttemptCount { get; set; }
        public int BestScore { get; set; }
        public Level2EvaluationLevel BestEvaluation { get; set; }
        public List<string> MatchedKeywords { get; set; } = new();
        public List<string> MissedKeywords { get; set; } = new();
        public string UserAnswer { get; set; }
        public bool UnlockedLevel3 { get; set; }
        // NextReviewDate removed - using priority-based system
        public string ReviewInterval { get; set; }
    }

    /// <summary>
    /// Analytics response for Level 2 sessions
    /// </summary>
    public class Level2SessionAnalyticsResponse
    {
        public string SessionId { get; set; }
        public Level2SessionProgress Progress { get; set; }
        public Level2PerformanceMetrics Performance { get; set; }
        public List<Level2AtomResult> AtomResults { get; set; } = new();
        
        // Keyword analysis
        public Dictionary<string, int> KeywordFrequency { get; set; } = new();
        public Dictionary<string, double> KeywordSuccessRate { get; set; } = new();
        
        // Trends and insights
        public Dictionary<string, object> ProgressTrends { get; set; } = new();
        public List<string> Insights { get; set; } = new();
        public List<string> Recommendations { get; set; } = new();
        public string OverallAssessment { get; set; }
    }

    /// <summary>
    /// Response when ending a Level 2 session
    /// </summary>
    public class EndLevel2SessionResponse
    {
        public string SessionId { get; set; }
        public Level2SessionProgress FinalProgress { get; set; }
        public Level2PerformanceMetrics FinalMetrics { get; set; }
        public List<Level2AtomResult> Results { get; set; } = new();

        // Summary
        public string SessionSummary { get; set; }
        public List<string> Achievements { get; set; } = new();
        public List<string> AreasForImprovement { get; set; } = new();

        // Next steps
        public DateTime? NextRecommendedSession { get; set; }
        public List<string> RecommendedAtoms { get; set; } = new();
        public List<string> AtomsReadyForLevel3 { get; set; } = new();
        public string NextLevelReadiness { get; set; } // ready, needs_more_practice, not_ready
    }
}
