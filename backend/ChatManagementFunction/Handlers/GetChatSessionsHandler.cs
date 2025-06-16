using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Services;
using Common.Repositories;
using System.Text.Json;

namespace ChatManagementFunction.Handlers
{
    public class GetChatSessionsHandler
    {
        private readonly ChatService _chatService;

        public GetChatSessionsHandler()
        {
            IChatRepository repository = new ChatRepository();
            _chatService = new ChatService(repository);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            if (request.PathParameters == null || !request.PathParameters.TryGetValue("userId", out var userId) || string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = "{\"message\": \"userId is required\"}"
                };
            }

            var sessions = await _chatService.GetChatSessionsByUserId(userId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonSerializer.Serialize(sessions),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
