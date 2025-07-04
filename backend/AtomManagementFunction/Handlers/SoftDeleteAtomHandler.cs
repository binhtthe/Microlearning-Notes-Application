using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;

namespace AtomManagementFunction.Handlers
{
    public class SoftDeleteAtomHandler
    {
        private readonly AtomService _atomService;
        public SoftDeleteAtomHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            var body = JsonHelper.Deserialize<SoftDeleteAtomRequest>(request.Body);
            string atomId = body?.AtomId;
            string userId = body?.UserId;
            if (string.IsNullOrEmpty(atomId) || string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { message = "atomId and userId are required" })
                };
            }
            var atom = await _atomService.GetAtomByIdAsync(atomId);
            if (atom == null || atom.UserId != userId)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 403,
                    Body = JsonHelper.Serialize(new { message = "Forbidden: You do not own this atom." })
                };
            }
            var result = await _atomService.SoftDeleteAtomAsync(atomId);
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = result ? 200 : 404,
                Body = JsonHelper.Serialize(new { success = result })
            };
        }
    }

    public class SoftDeleteAtomRequest
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
    }
} 