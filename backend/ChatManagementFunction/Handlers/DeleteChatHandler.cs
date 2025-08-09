using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Services;
using Common.Repositories;

namespace ChatManagementFunction.Handlers
{
    public class DeleteChatHandler
    {
        private readonly ChatService _chatService;

        public DeleteChatHandler()
        {
            IChatRepository repository = new ChatRepository();
            _chatService = new ChatService(repository);
        }
        public DeleteChatHandler(ChatService chatService)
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

            // Validate GUID format
            if (!Guid.TryParse(chatId, out _))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = "{\"message\": \"chatId must be a valid GUID\"}"
                };
            }

            try
            {
                context.Logger.LogInformation($"Deleting chat: {chatId}");

                var deletedCount = await _chatService.DeleteChat(chatId);

                if (deletedCount == 0)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = "{\"message\": \"Chat not found\"}"
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = $"{{\"message\": \"Chat deleted successfully\", \"deletedCount\": {deletedCount}}}"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error deleting chat: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = "{\"message\": \"Internal server error\"}"
                };
            }
        }
    }
}