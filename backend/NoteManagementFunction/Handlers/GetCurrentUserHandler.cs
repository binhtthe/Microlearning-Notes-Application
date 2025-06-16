using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;

namespace NoteManagementFunction.Handlers
{
    public class GetCurrentUserHandler
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] GetCurrentUserHandler - authentication disabled");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new {
                        Message = "Authentication disabled - open access mode",
                        Timestamp = DateTime.UtcNow,
                        Headers = request.Headers?.Keys.ToList() ?? new List<string>(),
                        AuthenticationStatus = "Disabled"
                    },
                    Message = "System running in open access mode"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}