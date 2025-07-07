using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers
{
    public class GetAtomsByUserHandler
    {
        private readonly AtomService _atomService;

        public GetAtomsByUserHandler(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract userId from query parameter
                string userId = null;
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                {
                    userId = request.QueryStringParameters["userId"];
                }

                string tag = null;
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("tag"))
                {
                    tag = request.QueryStringParameters["tag"];
                }

                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "UserId query parameter is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Getting atoms for user: {userId}");

                var response = await _atomService.GetAtomsByUserIdAsync(userId, tag);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(response),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomsByUserHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
