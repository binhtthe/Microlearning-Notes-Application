using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// Service interface for Level 2 (Rephrasing Feedback) review sessions
    /// Based on Level2Idea: Focus on keyword-based evaluation, understanding assessment
    /// </summary>
    public interface ILevel2ReviewSessionService
    {
        /// <summary>
        /// Start a new Level 2 review session
        /// </summary>
        Task<StartLevel2ReviewSessionResponse> StartLevel2SessionAsync(
            StartLevel2ReviewSessionRequest request, 
            ILambdaContext context);

        /// <summary>
        /// Submit a Level 2 response and get evaluation
        /// </summary>
        Task<SubmitLevel2ResponseResponse> SubmitLevel2ResponseAsync(
            string sessionId,
            SubmitLevel2ResponseRequest request,
            ILambdaContext context);

        /// <summary>
        /// Get the next Level 2 question in the session
        /// </summary>
        Task<Level2QuestionResponse> GetNextLevel2QuestionAsync(
            string sessionId,
            NextLevel2QuestionRequest request,
            ILambdaContext context);

        /// <summary>
        /// Regenerate a Level 2 question with different parameters
        /// </summary>
        Task<Level2QuestionResponse> RegenerateLevel2QuestionAsync(
            string sessionId,
            RegenerateLevel2QuestionRequest request,
            ILambdaContext context);

        /// <summary>
        /// End a Level 2 review session
        /// </summary>
        Task<EndLevel2SessionResponse> EndLevel2SessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// Get analytics for a Level 2 session
        /// </summary>
        Task<Level2SessionAnalyticsResponse> GetLevel2SessionAnalyticsAsync(
            string sessionId,
            Level2SessionAnalyticsRequest request,
            ILambdaContext context);

        /// <summary>
        /// Get current Level 2 session status
        /// </summary>
        Task<StartLevel2ReviewSessionResponse> GetLevel2SessionStatusAsync(
            string sessionId,
            ILambdaContext context);
    }

    /// <summary>
    /// Atom data specifically for Level 2 review
    /// </summary>
    public class AtomForLevel2Review
    {
        public string AtomId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string Level2Status { get; set; } = "not_started"; // not_started, in_progress, completed
        public int Level2AttemptCount { get; set; }
        public int Level2CorrectCount { get; set; }
        public int Level2PartialCount { get; set; }
        public string LastLevel2QuestionType { get; set; } // "free_text" or "multiple_choice"
        // NextLevel2ReviewDate removed - using priority-based system
        public string LastLevel2Date { get; set; }
        public int BestLevel2Score { get; set; }
        public bool Level3Unlocked { get; set; } = false;
    }
}
