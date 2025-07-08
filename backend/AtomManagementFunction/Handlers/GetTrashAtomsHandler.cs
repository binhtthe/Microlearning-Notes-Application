using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;

namespace AtomManagementFunction.Handlers
{
    public class GetTrashAtomsHandler
    {
        private readonly AtomService _atomService;
        public GetTrashAtomsHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            var body = JsonHelper.Deserialize<AtomRequests.GetTrashAtomsRequest>(request.Body);
            string userId = body?.UserId;
            if (string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { message = "userId is required" })
                };
            }
            var atoms = await _atomService.GetTrashAtomsAsync(userId);
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new { atoms })
            };
        }
    }
} 