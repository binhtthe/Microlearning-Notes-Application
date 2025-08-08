using System;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Requests;
using NotificationFunction.Services;

namespace NotificationFunction.Handlers
{
    public class CreateNotificationHandler
    {
        private readonly NotificationService _notificationService;

        public CreateNotificationHandler(NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[CreateNotificationHandler] Processing create notification request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Bad Request", "Request body is required");
                }

                CreateNotificationRequest createRequest;
                try
                {
                    createRequest = JsonHelper.Deserialize<CreateNotificationRequest>(request.Body);
                    if (createRequest == null)
                    {
                        return CreateErrorResponse(400, "Bad Request", "Invalid request format");
                    }
                }
                catch (System.Text.Json.JsonException)
                {
                    return CreateErrorResponse(400, "Bad Request", "Invalid request format");
                }

                // Validate required fields
                if (string.IsNullOrEmpty(createRequest.UserId))
                {
                    return CreateErrorResponse(400, "Bad Request", "UserId is required");
                }

                if (string.IsNullOrEmpty(createRequest.Type))
                {
                    return CreateErrorResponse(400, "Bad Request", "Type is required");
                }

                if (string.IsNullOrEmpty(createRequest.SubType))
                {
                    return CreateErrorResponse(400, "Bad Request", "SubType is required");
                }

                if (string.IsNullOrEmpty(createRequest.Title))
                {
                    return CreateErrorResponse(400, "Bad Request", "Title is required");
                }

                if (string.IsNullOrEmpty(createRequest.Body))
                {
                    return CreateErrorResponse(400, "Bad Request", "Body is required");
                }

                var notification = await _notificationService.CreateNotificationAsync(createRequest);
                
                if (notification == null)
                {
                    return CreateSuccessResponse<object>(null, "Notification not created due to user preferences");
                }

                Console.WriteLine($"[CreateNotificationHandler] Successfully created notification {notification.NotificationId}");
                return CreateSuccessResponse(notification, "Notification created successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[CreateNotificationHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string error, string message)
        {
            var errorResponse = new
            {
                Success = false,
                Error = error,
                Message = message,
                Timestamp = DateTime.UtcNow
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Body = JsonHelper.Serialize(errorResponse),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" }
                }
            };
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data, string message = "Success")
        {
            var response = new
            {
                Success = true,
                Data = data,
                Message = message,
                Timestamp = DateTime.UtcNow
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(response),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" }
                }
            };
        }
    }
}
