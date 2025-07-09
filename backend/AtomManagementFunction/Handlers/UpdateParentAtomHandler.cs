using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using System.Text.Json;
using Common.Helpers;

namespace AtomManagementFunction.Handlers
{
    public class UpdateParentAtomHandler
    {
        private readonly AtomService _atomService;

        public UpdateParentAtomHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            try
            {
                // Extract atomId from path: /atoms/{id}/parent
                var pathSegments = request.RequestContext.Http.Path.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (pathSegments.Length != 3 || pathSegments[0] != "atoms" || pathSegments[2] != "parent")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid path format. Expected /atoms/{id}/parent" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var atomId = pathSegments[1];

                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Request body is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var payload = JsonDocument.Parse(request.Body);
                if (!payload.RootElement.TryGetProperty("parentAtomId", out var parentIdElement))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Missing 'parentAtomId' in request body" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var newParentId = parentIdElement.ValueKind == JsonValueKind.Null ? null : parentIdElement.GetString();

                context.Logger.LogInformation($"Updating parent of Atom {atomId} to {newParentId ?? "null"}");

                var result = await _atomService.UpdateParentAsync(atomId, newParentId);

                if (result == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { Message = "Atom not found" }),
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
                context.Logger.LogError($"Error in UpdateParentAtomHandler: {ex.Message}");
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
