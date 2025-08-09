using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Services;
using Common.Helpers;
using Common.Repositories;
using System.Text.Json;

namespace ChatManagementFunction.Handlers
{
    public class GetChatHistoryHandler
    {
        private readonly ChatService _chatService;

        public GetChatHistoryHandler()
        {
            IChatRepository repository = new ChatRepository();
            _chatService = new ChatService(repository);
        }
        public GetChatHistoryHandler(ChatService chatService)
        {
            _chatService = chatService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            if (request.PathParameters == null || !request.PathParameters.TryGetValue("chatId", out var chatId) || string.IsNullOrEmpty(chatId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = "{\"message\": \"chatId is required\"}"
                };
            }

            var history = await _chatService.GetChatHistory(chatId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(history),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
