using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using NotificationFunction.Services;

namespace NotificationFunction.Handlers
{
    public class CreateFromTemplateHandler
    {
        private readonly NotificationService _notificationService;

        public CreateFromTemplateHandler(NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[CreateFromTemplateHandler] Processing create from template request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Bad Request", "Request body is required");
                }

                var templateRequest = JsonHelper.Deserialize<CreateFromTemplateRequest>(request.Body);
                if (templateRequest == null)
                {
                    return CreateErrorResponse(400, "Bad Request", "Invalid request format");
                }

                // Validate required fields
                if (string.IsNullOrEmpty(templateRequest.UserId))
                {
                    return CreateErrorResponse(400, "Bad Request", "UserId is required");
                }

                if (string.IsNullOrEmpty(templateRequest.Type))
                {
                    return CreateErrorResponse(400, "Bad Request", "Type is required");
                }

                if (string.IsNullOrEmpty(templateRequest.SubType))
                {
                    return CreateErrorResponse(400, "Bad Request", "SubType is required");
                }

                var notification = await _notificationService.CreateFromTemplateAsync(
                    templateRequest.UserId,
                    templateRequest.Type,
                    templateRequest.SubType,
                    templateRequest.Variables ?? new Dictionary<string, object>(),
                    templateRequest.ScheduledFor
                );

                if (notification == null)
                {
                    return CreateSuccessResponse<object>(null, "Notification not created due to user preferences or missing template");
                }

                Console.WriteLine($"[CreateFromTemplateHandler] Successfully created notification {notification.NotificationId} from template");
                return CreateSuccessResponse(notification, "Notification created from template successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[CreateFromTemplateHandler] Error: {ex.Message}");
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

    public class CreateFromTemplateRequest
    {
        public string UserId { get; set; }
        public string Type { get; set; }
        public string SubType { get; set; }
        public Dictionary<string, object> Variables { get; set; }
        public DateTime? ScheduledFor { get; set; }
    }
}
