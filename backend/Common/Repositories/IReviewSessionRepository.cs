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

        // Level 2 Session Management

        /// <summary>
        /// Create a new Level 2 session
        /// </summary>
        Task CreateLevel2SessionAsync(object session, ILambdaContext context);

        /// <summary>
        /// Update session progress for Level 2 sessions
        /// </summary>
        Task UpdateLevel2SessionProgressAsync(string sessionId, Level2SessionProgress progress, ILambdaContext context);

        /// <summary>
        /// Get session progress for Level 2 sessions
        /// </summary>
        Task<Level2SessionProgress> GetLevel2SessionProgressAsync(string sessionId, ILambdaContext context);

        /// <summary>
        /// Save Level 2 response data
        /// </summary>
        Task SaveLevel2ResponseAsync(string sessionId, string atomId, SubmitLevel2ResponseRequest response, ILambdaContext context);

        /// <summary>
        /// Get Level 2 session analytics
        /// </summary>
        Task<Level2SessionAnalyticsResponse> GetLevel2SessionAnalyticsAsync(string sessionId, ILambdaContext context);

        // Strategy 3 Implementation - Attempt Tracking

        /// <summary>
        /// Get the number of attempts made for an atom in a specific session (Strategy 3)
        /// </summary>
        Task<int> GetAtomAttemptCountAsync(string sessionId, string atomId, ILambdaContext context);

        /// <summary>
        /// Save an attempt record for an atom (Strategy 3)
        /// </summary>
        Task SaveAtomAttemptAsync(AtomAttempt attempt, ILambdaContext context);

        /// <summary>
        /// Get all attempts for an atom in a specific session (Strategy 3)
        /// </summary>
        Task<List<AtomAttempt>> GetAtomAttemptsAsync(string sessionId, string atomId, ILambdaContext context);
    }
}
