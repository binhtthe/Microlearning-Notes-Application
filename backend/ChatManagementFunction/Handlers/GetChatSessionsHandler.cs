using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Services;
using Common.Helpers;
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
        public GetChatSessionsHandler(ChatService chatService)
        {
            _chatService = chatService;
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

            try
            {
                var sessions = await _chatService.GetChatSessionsByUserId(userId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(sessions),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting chat sessions: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = "{\"message\": \"Internal server error\"}"
                };
            }
        }
    }
}