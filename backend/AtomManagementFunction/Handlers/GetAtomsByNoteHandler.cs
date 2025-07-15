using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using System.Text.Json;
using Common.Helpers;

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
                        Body = JsonHelper.Serialize(new { Message = "noteId query parameter is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                bool includeDeleted = false;
                if (request.QueryStringParameters != null && request.QueryStringParameters.TryGetValue("includeDeleted", out var includeDeletedStr))
                {
                    bool.TryParse(includeDeletedStr, out includeDeleted);
                }
                var response = await _atomService.GetAtomsByNoteIdAsync(noteId, includeDeleted);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new { Data = response }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomsByNoteHandler: {ex.Message}");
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