using Common.Requests;
using Common.Responses;
using Common.Models;
using Amazon.Lambda.Core;
using System.Threading.Tasks;
using System.Collections.Generic;
using System;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Interface for Level 3 (Application) review session service
    /// Level 3 uses RAG-based context finding and dynamic question generation
    /// </summary>
    public interface ILevel3ReviewSessionService
    {
        /// <summary>
        /// Start a new Level 3 review session
        /// </summary>
        Task<StartLevel3ReviewSessionResponse> StartLevel3SessionAsync(
            StartLevel3ReviewSessionRequest request,
            ILambdaContext context);

        /// <summary>
        /// Submit a Level 3 response and get evaluation
        /// </summary>
        Task<SubmitLevel3ResponseResponse> SubmitLevel3ResponseAsync(
            SubmitLevel3ResponseRequest request,
            ILambdaContext context);

        /// <summary>
        /// Get the next Level 3 question for an atom
        /// </summary>
        Task<GetLevel3QuestionResponse> GetLevel3QuestionAsync(
            GetLevel3QuestionRequest request,
            ILambdaContext context);

        /// <summary>
        /// End a Level 3 review session
        /// </summary>
        Task<EndLevel3SessionResponse> EndLevel3SessionAsync(
            string sessionId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Get current Level 3 session status by user ID
        /// </summary>
        Task<StartLevel3ReviewSessionResponse> GetLevel3SessionStatusAsync(
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Get Level 3 session by session ID
        /// </summary>
        Task<StartLevel3ReviewSessionResponse> GetLevel3SessionByIdAsync(
            string sessionId,
            ILambdaContext context);
    }


}
