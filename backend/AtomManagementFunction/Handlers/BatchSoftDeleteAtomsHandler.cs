using Amazon.Lambda.APIGatewayEvents;
using System.Text.Json;
using Common.Repositories;
using AtomManagementFunction.Services;
using Common.Requests;

namespace AtomManagementFunction.Handlers
{
    public class BatchSoftDeleteAtomsHandler
    {
        private readonly AtomService _atomService;

        public BatchSoftDeleteAtomsHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var batchSoftDeleteRequest = JsonSerializer.Deserialize<BatchSoftDeleteAtomsRequest>(request.Body);

                if (batchSoftDeleteRequest == null || batchSoftDeleteRequest.AtomIds == null || !batchSoftDeleteRequest.AtomIds.Any())
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { Message = "Invalid request. AtomIds are required." })
                    };
                }

                await _atomService.BatchSoftDeleteAtomsAsync(batchSoftDeleteRequest.AtomIds, batchSoftDeleteRequest.UserId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonSerializer.Serialize(new { Message = "Atoms moved to trash successfully." })
                };
            }
            catch (Exception ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { Message = "Error moving atoms to trash.", Error = ex.Message })
                };
            }
        }
    }
} 