using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Requests;
using System.Text.Json;
using System.Linq;
using static Common.Requests.AtomRequests;

namespace AtomManagementFunction.Handlers
{
    public class BatchArchiveAtomsHandler
    {
        private readonly AtomService _atomService;

        public BatchArchiveAtomsHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("BatchArchiveAtomsHandler - Raw Request Body:");
                context.Logger.LogInformation(request.Body ?? "Body is null");

                BatchArchiveAtomsRequest batchRequest;

                try
                {
                    batchRequest = JsonSerializer.Deserialize<BatchArchiveAtomsRequest>(request.Body, new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true
                    });
                }
                catch (Exception jsonEx)
                {
                    context.Logger.LogError($"JSON Deserialization error: {jsonEx.Message}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { Message = "Invalid JSON format", Error = jsonEx.Message })
                    };
                }

                if (batchRequest == null || batchRequest.AtomIds == null || !batchRequest.AtomIds.Any())
                {
                    context.Logger.LogWarning("Invalid request - missing AtomIds");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { Message = "Invalid request body. AtomIds array is required." })
                    };
                }

                context.Logger.LogInformation($"Archiving {batchRequest.AtomIds.Count} atoms. Archive = {batchRequest.Archive}");
                foreach (var id in batchRequest.AtomIds)
                {
                    context.Logger.LogInformation($"→ AtomId: {id}");
                }

                var response = await _atomService.BatchArchiveAtomsAsync(batchRequest.AtomIds, batchRequest.Archive);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = response.Success ? 200 : 400,
                    Body = JsonSerializer.Serialize(new { Data = response })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in BatchArchiveAtomsHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { Message = "Internal server error", Error = ex.Message })
                };
            }
        }
    }
}
