using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;
using System.Text.Json;

namespace AtomManagementFunction.Handlers
{
    public class PermanentlyDeleteAtomHandler
    {
        private readonly AtomService _atomService;
        public PermanentlyDeleteAtomHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            Console.WriteLine("=== ATOM LAMBDA VERSION TEST ===");
            Console.WriteLine($"[DEBUG] Raw request.Body: {request.Body}");
            var body = JsonSerializer.Deserialize<PermanentlyDeleteAtomRequest>(request.Body, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
            string atomId = body?.AtomId;
            string userId = body?.UserId;

            Console.WriteLine($"[DEBUG] Permanent delete request: AtomId={atomId}, UserId={userId}");

            if (string.IsNullOrEmpty(atomId) || string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { message = "AtomId and UserId are required" })
                };
            }
            var atom = await _atomService.GetAtomByIdAsync(atomId);
            if (atom == null)
            {
                Console.WriteLine($"[DEBUG] AtomId {atomId} not found in DB");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonHelper.Serialize(new { message = "Atom not found" })
                };
            }
            Console.WriteLine($"[DEBUG] Atom found: AtomId={atom.AtomId}, UserId={atom.UserId}, IsDeleted={(atom.GetType().GetProperty("IsDeleted") != null ? atom.GetType().GetProperty("IsDeleted").GetValue(atom) : "N/A")}");
            if (atom.UserId != userId)
            {
                Console.WriteLine($"[DEBUG] AtomId {atomId} does not belong to user {userId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 403,
                    Body = JsonHelper.Serialize(new { message = "Forbidden: You do not own this atom." })
                };
            }
            var result = await _atomService.PermanentlyDeleteAtomAsync(atomId);
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = result ? 200 : 404,
                Body = JsonHelper.Serialize(new { success = result })
            };
        }
    }

    public class PermanentlyDeleteAtomRequest
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
    }
} 