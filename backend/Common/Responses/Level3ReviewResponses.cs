using Common.Models;
using System;
using System.Collections.Generic;

namespace Common.Responses
{
    /// <summary>
    /// Response when starting a Level 3 focused review session
    /// </summary>
    public class StartLevel3ReviewSessionResponse
    {
        public string SessionId { get; set; }
        public List<AtomForLevel3Review> AtomsToReview { get; set; } = new();
        public int TotalAtoms { get; set; }
        public int EstimatedTimeMinutes { get; set; }
        public string CurrentAtomId { get; set; }
        public Level3QuestionData CurrentQuestion { get; set; }
        public string Message { get; set; }
        public Level3SessionProgress Progress { get; set; } = new();
        public Level3SessionSettings Settings { get; set; } = new();
    }

    /// <summary>
    /// Response when submitting a Level 3 response
    /// </summary>
    public class SubmitLevel3ResponseResponse
    {
        public bool IsCorrect { get; set; }
        public string Feedback { get; set; }
        public int Score { get; set; }
        public string EvaluationLevel { get; set; } // "Excellent", "Good", "NeedsImprovement", "Inadequate"
        public string DetailedFeedback { get; set; }
        public List<CriterionScore> CriterionScores { get; set; } = new();
        public List<string> Strengths { get; set; } = new();
        public List<string> AreasForImprovement { get; set; } = new();
        public List<string> NextSteps { get; set; } = new();

        // Next action guidance
        public string NextAction { get; set; } // continue, retry, skip, complete
        public bool HasNextQuestion { get; set; }
        public string NextAtomId { get; set; }

        // Retry question for inadequate responses
        public Level3QuestionResponse RetryQuestion { get; set; }
        public bool HasRetryQuestion { get; set; }

        // Performance metrics
        public Level3PerformanceMetrics Performance { get; set; } = new();

        // Scheduling information
        public string ReviewInterval { get; set; }
        public string ReviewIntervalDescription { get; set; }

        // Session progress
        public Level3SessionProgress Progress { get; set; } = new();

        // Mastery tracking
        public bool HasAchievedMastery { get; set; }
        public double ConceptualUnderstanding { get; set; }
        public double ApplicationSkill { get; set; }
        public double PracticalRelevance { get; set; }
        public double ConfidenceScore { get; set; }
    }

    /// <summary>
    /// Response when getting a Level 3 question
    /// </summary>
    public class GetLevel3QuestionResponse
    {
        public Level3QuestionData Question { get; set; }
        public string AtomId { get; set; }
        public string AtomTitle { get; set; }
        public string AtomContent { get; set; }
        public RAGContextResult UsedContext { get; set; }
        public bool IsGenerated { get; set; } = true; // Always true for Level 3
        public string Message { get; set; }
        public Dictionary<string, object> Metadata { get; set; } = new();
    }

    /// <summary>
    /// Response when ending a Level 3 session
    /// </summary>
    public class EndLevel3SessionResponse
    {
        public string SessionId { get; set; }
        public Level3SessionProgress FinalProgress { get; set; } = new();
        public Level3PerformanceMetrics FinalMetrics { get; set; } = new();
        public string SessionSummary { get; set; }
        public List<string> Achievements { get; set; } = new();
        public List<string> AreasForImprovement { get; set; } = new();
        public DateTime NextRecommendedSession { get; set; }
        public string NextLevelReadiness { get; set; }
        public List<AtomMasteryResult> AtomMasteryResults { get; set; } = new();
    }

    /// <summary>
    /// Level 3 specific question response wrapper
    /// </summary>
    public class Level3QuestionResponse
    {
        public Level3QuestionData Question { get; set; }
        public string AtomId { get; set; }
        public string AtomTitle { get; set; }
        public string AtomContent { get; set; }
        public RAGContextResult Context { get; set; }
        public int AttemptNumber { get; set; }
        public int MaxAttempts { get; set; } = 2; // Level 3 allows fewer attempts due to complexity
        public bool ShowHint { get; set; } = false;
        public string Guidance { get; set; }
        public Dictionary<string, object> Metadata { get; set; } = new();
    }

    /// <summary>
    /// Atom mastery result for Level 3
    /// </summary>
    public class AtomMasteryResult
    {
        public string AtomId { get; set; }
        public string AtomTitle { get; set; }
        public bool MasteryAchieved { get; set; }
        public int FinalScore { get; set; }
        public string EvaluationLevel { get; set; }
        public double ConceptualUnderstanding { get; set; }
        public double ApplicationSkill { get; set; }
        public List<string> StrengthAreas { get; set; } = new();
        public List<string> ImprovementAreas { get; set; } = new();
        public string NextRecommendedAction { get; set; }
    }

    /// <summary>
    /// RAG context search response
    /// </summary>
    public class SearchRAGContextResponse
    {
        public List<ContextChunk> Results { get; set; } = new();
        public int TotalResults { get; set; }
        public string Query { get; set; }
        public string QueryType { get; set; }
        public double AverageRelevanceScore { get; set; }
        public Dictionary<string, object> Metadata { get; set; } = new();
    }

    /// <summary>
    /// RAG context update response
    /// </summary>
    public class UpdateRAGContextResponse
    {
        public string NoteId { get; set; }
        public bool Success { get; set; }
        public int ProcessedChunks { get; set; }
        public bool IndexUpdated { get; set; }
        public string Status { get; set; }
        public List<string> Errors { get; set; } = new();
        public Dictionary<string, object> Metadata { get; set; } = new();
    }
}
