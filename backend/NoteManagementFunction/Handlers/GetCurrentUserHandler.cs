using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;

namespace NoteManagementFunction.Handlers
{
    public class GetCurrentUserHandler
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] GetCurrentUserHandler received userId: {userId}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new {
                        UserId = userId,
                        Timestamp = DateTime.UtcNow,
                        Headers = request.Headers?.Keys.ToList() ?? new List<string>(),
                        Message = "Authentication disabled - using default user"
                    },
                    Message = "Current user information retrieved successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}