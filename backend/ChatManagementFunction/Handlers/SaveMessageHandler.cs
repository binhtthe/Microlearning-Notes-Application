using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using ChatManagementFunction.Services;
using Common.Models;
using Common.Repositories;
using System.Text.Json;

namespace ChatManagementFunction.Handlers
{
    public class SaveMessageHandler
    {
        private readonly ChatService _chatService;

        public SaveMessageHandler()
        {
            IChatRepository repository = new ChatRepository();
            _chatService = new ChatService(repository);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var message = JsonSerializer.Deserialize<ChatMessage>(request.Body);
                await _chatService.SaveChatMessage(message);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = "{\"message\": \"Saved successfully\"}"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error saving message: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = "{\"message\": \"Internal server error\"}"
                };
            }
        }
    }
}
