using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Level2
{
    /// <summary>
    /// Interface for Level 2 (Rephrasing Feedback) review session handler
    /// Based on Level2Idea: Keyword-based evaluation, free text and multiple choice
    /// </summary>
    public interface ILevel2ReviewSessionHandler
    {
        /// <summary>
        /// Handle start session HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleStartSessionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle get session HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleGetSessionAsync(string path, ILambdaContext context);

        /// <summary>
        /// Handle submit response HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitResponseAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle get next question HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle regenerate question HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle get analytics HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAnalyticsAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle end session HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleEndSessionAsync(string path, ILambdaContext context);

        /// <summary>
        /// Start a new Level 2 review session
        /// </summary>
        /// <param name="request">Session start request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Session details with first question</returns>
        Task<StartLevel2ReviewSessionResponse> StartLevel2SessionAsync(StartLevel2ReviewSessionRequest request, ILambdaContext context);

        /// <summary>
        /// Submit a Level 2 response for evaluation
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Response submission</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Evaluation result with keyword analysis</returns>
        Task<SubmitLevel2ResponseResponse> SubmitLevel2ResponseAsync(string sessionId, SubmitLevel2ResponseRequest request, ILambdaContext context);

        /// <summary>
        /// Get a Level 2 question for an atom
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="atomId">Atom ID</param>
        /// <param name="preferences">Question preferences</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Generated Level 2 question</returns>
        Task<Level2QuestionResponse> GetLevel2QuestionAsync(string sessionId, string atomId, Level2QuestionPreferencesRequest preferences, ILambdaContext context);

        /// <summary>
        /// Get the next Level 2 question in the session
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Next question request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Next question or null if session complete</returns>
        Task<Level2QuestionResponse> GetNextLevel2QuestionAsync(string sessionId, NextLevel2QuestionRequest request, ILambdaContext context);

        /// <summary>
        /// Regenerate a Level 2 question with different parameters
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Regeneration request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>New generated question</returns>
        Task<Level2QuestionResponse> RegenerateLevel2QuestionAsync(string sessionId, RegenerateLevel2QuestionRequest request, ILambdaContext context);

        /// <summary>
        /// End a Level 2 review session
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Session summary and results</returns>
        Task<EndLevel2SessionResponse> EndLevel2SessionAsync(string sessionId, ILambdaContext context);

        /// <summary>
        /// Get analytics for a Level 2 session
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Analytics request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Detailed analytics with keyword analysis</returns>
        Task<Level2SessionAnalyticsResponse> GetLevel2SessionAnalyticsAsync(string sessionId, Level2SessionAnalyticsRequest request, ILambdaContext context);

        /// <summary>
        /// Get current Level 2 session status
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Current session state</returns>
        Task<StartLevel2ReviewSessionResponse> GetLevel2SessionStatusAsync(string sessionId, ILambdaContext context);
    }
}
