using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using System.Text.Json;

namespace AtomManagementFunction.Handlers
{
    public class GetAtomsByNoteHandler
    {
        private readonly AtomService _atomService;

        public GetAtomsByNoteHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (!request.QueryStringParameters.TryGetValue("noteId", out string noteId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { Message = "noteId query parameter is required" })
                    };
                }

                var response = await _atomService.GetAtomsByNoteIdAsync(noteId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonSerializer.Serialize(new { Data = response })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomsByNoteHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { Message = "Internal server error", Error = ex.Message })
                };
            }
        }
    }
} 