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

        /// <summary>
        /// Check if an atom is ready for Level 1 review
        /// </summary>
        bool IsAtomReadyForLevel1Review(ReviewAtom atom);

        /// <summary>
        /// Update atom Level 1 status after review
        /// </summary>
        Task UpdateAtomLevel1StatusAsync(
            string atomId,
            Level1ReviewResult result,
            ILambdaContext context);
    }

    /// <summary>
    /// Atom data specifically for Level 1 review
    /// </summary>
    public class AtomForLevel1Review
    {
        public string AtomId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string Level1Status { get; set; } = "not_started"; // not_started, in_progress, completed
        public int Level1AttemptCount { get; set; }
        public int Level1CorrectCount { get; set; }
        public string LastLevel1QuestionType { get; set; }
        public string NextLevel1ReviewDate { get; set; }
        public string LastLevel1Date { get; set; }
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
        public string NextReviewDate { get; set; }
        public int NewInterval { get; set; }
    }
}
