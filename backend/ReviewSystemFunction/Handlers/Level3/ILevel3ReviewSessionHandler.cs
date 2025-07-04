using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Level3
{
    /// <summary>
    /// Interface for Level 3 review session handler
    /// Handles API Gateway requests for Level 3 review sessions
    /// </summary>
    public interface ILevel3ReviewSessionHandler
    {
        /// <summary>
        /// Handle start Level 3 review session request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> StartLevel3SessionAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context);

        /// <summary>
        /// Handle submit Level 3 response request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> SubmitLevel3ResponseAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context);

        /// <summary>
        /// Handle get Level 3 question request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> GetLevel3QuestionAsync(
            string path,
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context);

        /// <summary>
        /// Handle end Level 3 session request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> EndLevel3SessionAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context);

        /// <summary>
        /// Handle get Level 3 session status request
        /// </summary>
        Task<APIGatewayHttpApiV2ProxyResponse> GetLevel3SessionStatusAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context);
    }
}
