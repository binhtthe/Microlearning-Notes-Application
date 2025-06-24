using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    /// <summary>
    /// Service interface for Level 1 (Basic Recognition) review sessions
    /// Based on Level1Idea: Focus on 100% accuracy, 5 question types, anti-repetition
    /// </summary>
    public interface ILevel1ReviewSessionService
    {
        /// <summary>
        /// Start a new Level 1 review session
        /// </summary>
        Task<StartLevel1ReviewSessionResponse> StartLevel1SessionAsync(
            StartLevel1ReviewSessionRequest request, 
            ILambdaContext context);

        /// <summary>
        /// Submit a Level 1 response and get evaluation
        /// </summary>
        Task<SubmitLevel1ResponseResponse> SubmitLevel1ResponseAsync(
            string sessionId,
            SubmitLevel1ResponseRequest request,
            ILambdaContext context);

        /// <summary>
        /// Get current Level 1 session status
        /// </summary>
        Task<GetLevel1SessionResponse> GetLevel1SessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// End a Level 1 review session
        /// </summary>
        Task<EndLevel1SessionResponse> EndLevel1SessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// Get atoms that need Level 1 review for a user
        /// </summary>
        Task<AtomForLevel1Review[]> GetAtomsForLevel1ReviewAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        // IsAtomReadyForLevel1Review method removed - no longer needed with priority-based system

        /// <summary>
        /// Update atom Level 1 status after review
        /// </summary>
        Task UpdateAtomLevel1StatusAsync(
            string atomId,
            Level1ReviewResult result,
            ILambdaContext context);

        /// <summary>
        /// Get Level 1 session from database
        /// </summary>
        Task<Level1ReviewSession> GetLevel1SessionFromDbAsync(
            string sessionId,
            ILambdaContext context);
    }

    /// <summary>
    /// Atom data specifically for Level 1 review
    /// </summary>
    public class AtomForLevel1Review
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string Type { get; set; } = "concept";
        public int CurrentLevel { get; set; } = 1;
        public int MaxLevel { get; set; } = 3;
        public int AttemptCount { get; set; }
        public int MaxAttempts { get; set; } = 3;
        public string LastReviewDate { get; set; }
        // NextReviewDate removed - using priority-based system
        public double Priority { get; set; } = 0.5;
        public string Level1Status { get; set; } = "not_started"; // not_started, in_progress, completed
        public int Level1AttemptCount { get; set; }
        public int Level1CorrectCount { get; set; }
        public string LastLevel1QuestionType { get; set; }
        // NextLevel1ReviewDate removed - using priority-based system
        public string LastLevel1Date { get; set; }
        public Common.Enums.AtomLevelStatus Level2Status { get; set; } = Common.Enums.AtomLevelStatus.Locked;
        public Common.Enums.AtomLevelStatus Level3Status { get; set; } = Common.Enums.AtomLevelStatus.Locked;
    }

    /// <summary>
    /// Level 1 review result
    /// </summary>
    public class Level1ReviewResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; }
        public string Feedback { get; set; }
        public string NextAction { get; set; } // continue, retry, complete
        // NextReviewDate removed - using priority-based system
        public int NewInterval { get; set; }
    }

    /// <summary>
    /// Level 1 review session data
    /// </summary>
    public class Level1ReviewSession
    {
        public string SessionId { get; set; }
        public string UserId { get; set; }
        public string SessionType { get; set; }
        public string Status { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public List<string> AtomsToReview { get; set; } = new List<string>();
        public int TotalAtoms { get; set; }
        public int CurrentAtomIndex { get; set; }
        public int CompletedAtoms { get; set; }
        public Level1SessionSettings Settings { get; set; }
    }

    /// <summary>
    /// Level 1 session settings
    /// </summary>
    public class Level1SessionSettings
    {
        public bool ShowHints { get; set; } = true;
        public List<string> PreferredQuestionTypes { get; set; } = new List<string>();
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public int MaxAttemptsPerAtom { get; set; } = 3;
        public bool AutoProgressOnCorrect { get; set; } = true;
    }
}
