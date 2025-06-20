using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Requests;
using Common.Helpers;
using System.Text.Json;
using System.Linq;
using static Common.Requests.AtomRequests;

namespace AtomManagementFunction.Handlers
{
    public class BatchDeleteAtomsHandler
    {
        private readonly AtomService _atomService;

        public BatchDeleteAtomsHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("BatchDeleteAtomsHandler - Raw Request Body:");
                context.Logger.LogInformation(request.Body ?? "Body is null");

                BatchDeleteAtomsRequest batchRequest;

                try
                {
                    batchRequest = JsonHelper.Deserialize<BatchDeleteAtomsRequest>(request.Body);
                }
                catch (Exception jsonEx)
                {
                    context.Logger.LogError($"JSON Deserialization error: {jsonEx.Message}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid JSON format", Error = jsonEx.Message })
                    };
                }

                if (batchRequest == null || batchRequest.AtomIds == null || !batchRequest.AtomIds.Any())
                {
                    context.Logger.LogWarning("Invalid request - missing AtomIds");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid request body. AtomIds array is required." })
                    };
                }

                context.Logger.LogInformation($"Deleting {batchRequest.AtomIds.Count} atoms.");
                foreach (var id in batchRequest.AtomIds)
                {
                    context.Logger.LogInformation($"→ AtomId: {id}");
                }

                var response = await _atomService.BatchDeleteAtomsAsync(batchRequest.AtomIds);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = response.Success ? 200 : 400,
                    Body = JsonHelper.Serialize(new { Data = response })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in BatchDeleteAtomsHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message })
                };
            }
        }
    }
} 