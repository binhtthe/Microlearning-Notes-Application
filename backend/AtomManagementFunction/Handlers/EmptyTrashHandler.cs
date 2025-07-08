using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;

namespace AtomManagementFunction.Handlers
{
    public class EmptyTrashHandler
    {
        private readonly AtomService _atomService;
        public EmptyTrashHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            var body = JsonHelper.Deserialize<AtomRequests.EmptyTrashRequest>(request.Body);
            string userId = body?.UserId;
            if (string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { message = "userId is required" })
                };
            }
            var result = await _atomService.EmptyTrashAsync(userId);
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = result ? 200 : 500,
                Body = JsonHelper.Serialize(new { success = result })
            };
        }
    }
} 