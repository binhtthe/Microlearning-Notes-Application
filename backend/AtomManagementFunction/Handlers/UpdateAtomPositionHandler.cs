using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using System.Text.Json;
using Common.Helpers;
using static Common.Requests.AtomRequests;
using DocumentFormat.OpenXml.Spreadsheet;

namespace AtomManagementFunction.Handlers
{
    public class UpdateAtomPositionHandler
    {
        private readonly AtomService _atomService;

        public UpdateAtomPositionHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
    APIGatewayHttpApiV2ProxyRequest request,
    ILambdaContext context)
        {
            try
            {
                var logger = context.Logger;

                // Extract atomId from path: /atoms/{id}/position
                var pathSegments = request.RequestContext.Http.Path.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (pathSegments.Length != 3 || pathSegments[0] != "atoms" || pathSegments[2] != "position")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid path format. Expected /atoms/{id}/position" }),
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
                if (!payload.RootElement.TryGetProperty("positionX", out var xElem) ||
                    !payload.RootElement.TryGetProperty("positionY", out var yElem))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Missing 'positionX' or 'positionY' in request body" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                float? positionX = xElem.ValueKind == JsonValueKind.Number ? xElem.GetSingle() : null;
                float? positionY = yElem.ValueKind == JsonValueKind.Number ? yElem.GetSingle() : null;

                logger.LogInformation($"Updating position of Atom {atomId} to X={positionX}, Y={positionY}");

                var result = await _atomService.UpdateAtomPositionAsync(atomId, positionX, positionY);

                if (!result)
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
                    Body = JsonHelper.Serialize(new { Message = "Position updated successfully" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in UpdateAtomPositionHandler: {ex.Message}");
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
