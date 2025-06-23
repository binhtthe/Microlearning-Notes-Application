using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Level1
{
    /// <summary>
    /// Interface for Level 1 (Recognition) review session handler
    /// Provides specialized endpoints and functionality for Level 1 reviews
    /// </summary>
    public interface ILevel1ReviewSessionHandler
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
        /// Handle generate question HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleGenerateQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle submit response HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitResponseAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle regenerate question HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateQuestionAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle continue choice HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleContinueChoiceAsync(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context);

        /// <summary>
        /// Handle end session HTTP request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> HandleEndSessionAsync(string path, ILambdaContext context);

        /// <summary>
        /// Start a new Level 1 focused review session
        /// </summary>
        /// <param name="request">Start session request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Session start response</returns>
        Task<StartLevel1ReviewSessionResponse> StartLevel1SessionAsync(StartLevel1ReviewSessionRequest request, ILambdaContext context);

        /// <summary>
        /// Get a Level 1 question for a specific atom
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="atomId">Atom ID</param>
        /// <param name="preferences">Question generation preferences</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Generated Level 1 question</returns>
        Task<Level1QuestionResponse> GetLevel1QuestionAsync(string sessionId, string atomId, Level1QuestionPreferencesRequest preferences, ILambdaContext context);

        /// <summary>
        /// Submit a Level 1 response
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Response submission request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Response evaluation and next steps</returns>
        Task<SubmitLevel1ResponseResponse> SubmitLevel1ResponseAsync(string sessionId, SubmitLevel1ResponseRequest request, ILambdaContext context);

        /// <summary>
        /// Get the next Level 1 question in the session
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Next question request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Next question or session completion</returns>
        Task<Level1QuestionResponse> GetNextLevel1QuestionAsync(string sessionId, NextLevel1QuestionRequest request, ILambdaContext context);

        /// <summary>
        /// Regenerate a Level 1 question with different parameters
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Regeneration request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>New generated question</returns>
        Task<Level1QuestionResponse> RegenerateLevel1QuestionAsync(string sessionId, RegenerateLevel1QuestionRequest request, ILambdaContext context);

        /// <summary>
        /// End a Level 1 review session
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Session summary and results</returns>
        Task<EndLevel1SessionResponse> EndLevel1SessionAsync(string sessionId, ILambdaContext context);

        /// <summary>
        /// Get Level 1 session analytics and progress
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="request">Analytics request</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Detailed session analytics</returns>
        Task<Level1SessionAnalyticsResponse> GetLevel1SessionAnalyticsAsync(string sessionId, Level1SessionAnalyticsRequest request, ILambdaContext context);

        /// <summary>
        /// Get current Level 1 session status
        /// </summary>
        /// <param name="sessionId">Session ID</param>
        /// <param name="context">Lambda context</param>
        /// <returns>Current session state</returns>
        Task<StartLevel1ReviewSessionResponse> GetLevel1SessionStatusAsync(string sessionId, ILambdaContext context);
    }
}
