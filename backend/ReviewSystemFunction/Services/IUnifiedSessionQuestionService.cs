using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service interface for managing unified session questions in DynamoDB
    /// Handles storage, retrieval, and updates of generated questions
    /// </summary>
    public interface IUnifiedSessionQuestionService
    {
        /// <summary>
        /// Store a generated question in DynamoDB
        /// </summary>
        /// <param name="question">The question to store</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if successful, false otherwise</returns>
        Task<bool> StoreQuestionAsync(UnifiedSessionQuestion question, ILambdaContext context);

        /// <summary>
        /// Retrieve a question by session, atom, and level
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="atomId">Atom ID</param>
        /// <param name="level">Question level</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Question retrieval result</returns>
        Task<QuestionRetrievalResult> GetQuestionAsync(string sessionId, string atomId, int level, ILambdaContext context);

        /// <summary>
        /// Update a question with the user's answer and evaluation result
        /// </summary>
        /// <param name="request">Answer storage request</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if successful, false otherwise</returns>
        Task<bool> StoreAnswerAsync(StoreQuestionAnswerRequest request, ILambdaContext context);

        /// <summary>
        /// Delete a question (used when regenerating)
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="atomId">Atom ID</param>
        /// <param name="level">Question level</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if successful, false otherwise</returns>
        Task<bool> DeleteQuestionAsync(string sessionId, string atomId, int level, ILambdaContext context);

        /// <summary>
        /// Check if a question exists for the given session, atom, and level
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="atomId">Atom ID</param>
        /// <param name="level">Question level</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if question exists, false otherwise</returns>
        Task<bool> QuestionExistsAsync(string sessionId, string atomId, int level, ILambdaContext context);
    }
}
