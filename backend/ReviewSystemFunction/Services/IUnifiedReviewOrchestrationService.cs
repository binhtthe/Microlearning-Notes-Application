using Amazon.Lambda.Core;
using Common.Models;
using Common.Responses;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Interface for the unified review orchestration service that routes atoms to appropriate levels
    /// </summary>
    public interface IUnifiedReviewOrchestrationService
    {
        /// <summary>
        /// Gets the next question for an atom, routing to the appropriate level service
        /// </summary>
        Task<UnifiedQuestionResponse> GetNextQuestionAsync(string sessionId, string atomId, ILambdaContext context, string userId = null);

        /// <summary>
        /// Gets the next question for an atom with specific question type preference (Level 1 only)
        /// </summary>
        Task<UnifiedQuestionResponse> GetNextQuestionAsync(string sessionId, string atomId, string questionType, ILambdaContext context);

        /// <summary>
        /// Submits a response for an atom, routing to the appropriate level service
        /// </summary>
        Task<UnifiedSubmissionResponse> SubmitResponseAsync(string sessionId, UnifiedSubmissionRequest request, ILambdaContext context);

        /// <summary>
        /// Determines the next atom and level for review in a session
        /// </summary>
        Task<NextAtomRecommendation> GetNextAtomRecommendationAsync(string sessionId, string currentAtomId, ILambdaContext context);
    }

    /// <summary>
    /// Unified request for submitting responses across all levels
    /// </summary>
    public class UnifiedSubmissionRequest
    {
        public string AtomId { get; set; } = string.Empty;
        public int ReviewLevel { get; set; }
        public string UserAnswer { get; set; } = string.Empty;
        public int ResponseTimeMs { get; set; }
        public bool UsedHint { get; set; }
    }

    /// <summary>
    /// Unified response for question requests across all levels
    /// </summary>
    public class UnifiedQuestionResponse
    {
        public string AtomId { get; set; } = string.Empty;
        public int ReviewLevel { get; set; }
        public bool HasQuestion { get; set; }
        public LevelQuestionData? QuestionData { get; set; } // For Level 1
        public Level2QuestionResponse? Level2Question { get; set; } // For Level 2
        public Level3QuestionResponse? Level3Question { get; set; } // For Level 3
        public string Message { get; set; } = string.Empty;
        public string NextAction { get; set; } = string.Empty;
    }

    /// <summary>
    /// Unified response for submission requests across all levels
    /// </summary>
    public class UnifiedSubmissionResponse
    {
        public string AtomId { get; set; } = string.Empty;
        public int ReviewLevel { get; set; }
        public bool IsCorrect { get; set; }
        public int Score { get; set; }
        public string Feedback { get; set; } = string.Empty;
        public string Explanation { get; set; } = string.Empty;
        public string CorrectAnswer { get; set; } = string.Empty;
        public string NextAction { get; set; } = string.Empty;
        public int NextReviewLevel { get; set; }
        public bool CanProgressToNextLevel { get; set; }
        public string ProgressionStatus { get; set; } = string.Empty;

        // Level 2 specific feedback data
        public Level2FeedbackData? Level2FeedbackData { get; set; }

        // Level 1 attempt tracking fields
        public int CurrentAttempt { get; set; }
        public int MaxAttempts { get; set; } = 3;
        public bool AtomComplete { get; set; }
        public bool PassedLevel { get; set; }
    }

    /// <summary>
    /// Response for atom progression across levels
    /// </summary>
    public class AtomProgressionResponse
    {
        public string AtomId { get; set; } = string.Empty;
        public int CurrentLevel { get; set; }
        public int CurrentReviewLevel { get; set; } // Alias for CurrentLevel for compatibility
        public int NextLevel { get; set; }
        public bool CanProgress { get; set; }
        public string ProgressionReason { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime LastReviewDate { get; set; }
        public DateTime? NextReviewDate { get; set; }
        public double MasteryScore { get; set; }
        public int TotalAttempts { get; set; }
        public int SuccessfulAttempts { get; set; }
    }

    /// <summary>
    /// Recommendation for the next atom to review
    /// </summary>
    public class NextAtomRecommendation
    {
        public bool HasNextAtom { get; set; }
        public string? NextAtomId { get; set; }
        public int NextReviewLevel { get; set; }
        public string Message { get; set; } = string.Empty;
    }

    /// <summary>
    /// Level 2 specific feedback data for unified sessions
    /// </summary>
    public class Level2FeedbackData
    {
        public double SemanticSimilarity { get; set; }
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new();
        public List<string> MissingConcepts { get; set; } = new();
        public string DetailedFeedback { get; set; } = string.Empty;
        public string EvaluationLevel { get; set; } = string.Empty;
        public bool ShouldUnlockLevel3 { get; set; }
        public Level2PerformanceMetrics? Performance { get; set; }
    }
}
