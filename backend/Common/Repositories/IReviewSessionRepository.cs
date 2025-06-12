using Common.Models;
using Common.Requests;
using Common.Responses;
using Amazon.Lambda.Core;

namespace Common.Repositories
{
    /// <summary>
    /// Repository interface for managing review session data and question history
    /// </summary>
    public interface IReviewSessionRepository
    {
        // Question History Management (Level1Idea requirements)
        
        /// <summary>
        /// Save question history for anti-repetition tracking
        /// </summary>
        Task SaveQuestionHistoryAsync(QuestionHistory questionHistory, ILambdaContext context);
        
        /// <summary>
        /// Get recent question types for an atom and level to avoid repetition
        /// </summary>
        Task<List<string>> GetRecentQuestionTypesAsync(string atomId, int level, int limit, ILambdaContext context);
        
        /// <summary>
        /// Get the last question type used for an atom and level
        /// </summary>
        Task<string> GetLastQuestionTypeAsync(string atomId, int level, ILambdaContext context);
        
        /// <summary>
        /// Get full question history for an atom and level
        /// </summary>
        Task<GetQuestionHistoryResponse> GetQuestionHistoryAsync(GetQuestionHistoryRequest request, ILambdaContext context);
        
        /// <summary>
        /// Clean up old question history (called by scheduled job)
        /// </summary>
        Task CleanupOldQuestionHistoryAsync(int daysToKeep, ILambdaContext context);
        
        // Session Progress Tracking
        
        /// <summary>
        /// Update session progress for Level 1 sessions
        /// </summary>
        Task UpdateLevel1SessionProgressAsync(string sessionId, Level1SessionProgress progress, ILambdaContext context);
        
        /// <summary>
        /// Get session progress for Level 1 sessions
        /// </summary>
        Task<Level1SessionProgress> GetLevel1SessionProgressAsync(string sessionId, ILambdaContext context);
        
        /// <summary>
        /// Save Level 1 response data
        /// </summary>
        Task SaveLevel1ResponseAsync(string sessionId, string atomId, SubmitLevel1ResponseRequest response, ILambdaContext context);
        
        /// <summary>
        /// Get Level 1 session analytics
        /// </summary>
        Task<Level1SessionAnalyticsResponse> GetLevel1SessionAnalyticsAsync(string sessionId, ILambdaContext context);
    }
}
