using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using System.Text.Json;
using Common.Helpers;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public class DeleteAtomHandlerWrapper
    {
        private readonly IAtomService _atomService;

        public DeleteAtomHandlerWrapper(IAtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract atomId from the path
                var pathSegments = request.RequestContext.Http.Path.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (pathSegments.Length < 2 || pathSegments[0] != "atoms")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid path format. Expected /atoms/{atomId}" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var atomId = pathSegments[1];

                if (string.IsNullOrEmpty(atomId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "AtomId is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Deleting atom with ID: {atomId}");

                var result = await _atomService.DeleteAtomAsync(atomId);

                if (!result.Success)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { Message = result.Message }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(result),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error deleting atom: {ex.Message}");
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