using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using ChatManagementFunction.Services;
using Common.Models;
using Common.Helpers;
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
        public SaveMessageHandler(ChatService chatService)
        {
            _chatService = chatService;
        }
        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"Request body: {request.Body}");

                var message = JsonHelper.Deserialize<ChatMessage>(request.Body);

                // Validate required fields
                if (string.IsNullOrEmpty(message.UserId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "{\"message\": \"UserId is required\"}"
                    };
                }

                // Generate GUID for ChatId if not provided
                if (string.IsNullOrEmpty(message.ChatId))
                {
                    message.ChatId = Guid.NewGuid().ToString();
                    context.Logger.LogInformation($"Generated new ChatId: {message.ChatId}");
                }

                // Validate GUID format
                if (!Guid.TryParse(message.ChatId, out _))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "{\"message\": \"ChatId must be a valid GUID\"}"
                    };
                }

                // Set timestamp if not provided
                if (string.IsNullOrEmpty(message.Timestamp))
                {
                    message.Timestamp = DateTimeOffset.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
                }

                // Set CreatedAt if not provided
                if (message.CreatedAt == default(DateTime))
                {
                    message.CreatedAt = DateTime.UtcNow;
                }

                context.Logger.LogInformation($"Saving message for ChatId: {message.ChatId}, UserId: {message.UserId}");

                await _chatService.SaveChatMessage(message);

                var response = new
                {
                    message = "Saved successfully",
                    chatId = message.ChatId,
                    timestamp = message.Timestamp
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(response)
                };
            }
            catch (JsonException ex)
            {
                context.Logger.LogError($"JSON parsing error: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = "{\"message\": \"Invalid JSON format\"}"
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