using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using System.Text.Json;
using static Common.Requests.AtomRequests;

namespace AtomManagementFunction.Handlers
    //test
{
    public class UpdateAtomHandler
    {
        private readonly AtomService _atomService;

        public UpdateAtomHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(
            APIGatewayHttpApiV2ProxyRequest request, 
            ILambdaContext context)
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
                        Body = JsonSerializer.Serialize(new { Message = "Invalid path format. Expected /atoms/{atomId}" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var atomId = pathSegments[1];

                // Parse the request body
                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { Message = "Request body is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var updateRequest = JsonSerializer.Deserialize<UpdateAtomRequest>(request.Body);
                if (updateRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { Message = "Invalid request format" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Set the atomId from the path
                updateRequest.AtomId = atomId;

                context.Logger.LogInformation($"Updating atom with ID: {atomId}");

                var result = await _atomService.UpdateAtomAsync(updateRequest);

                if (result == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonSerializer.Serialize(new { Message = "Atom not found" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonSerializer.Serialize(result),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (JsonException ex)
            {
                context.Logger.LogError($"JSON parsing error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonSerializer.Serialize(new { Message = "Invalid JSON format", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error updating atom: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 