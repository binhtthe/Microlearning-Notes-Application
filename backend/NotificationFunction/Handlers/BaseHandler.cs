using System;
using System.Collections.Generic;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;

namespace NotificationFunction.Handlers
{
    public abstract class BaseHandler
    {
        protected APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string error, string message)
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
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }

        protected APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data, string message = "Success")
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
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }

        protected string ExtractUserIdFromPath(string path)
        {
            // Extract userId from paths like /users/{userId}/notifications
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < segments.Length - 1; i++)
            {
                if (segments[i].Equals("users", StringComparison.OrdinalIgnoreCase))
                {
                    return segments[i + 1];
                }
            }
            return null;
        }

        protected string ExtractNotificationIdFromPath(string path)
        {
            // Extract notificationId from paths like /notifications/{notificationId}
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < segments.Length - 1; i++)
            {
                if (segments[i].Equals("notifications", StringComparison.OrdinalIgnoreCase))
                {
                    return segments[i + 1];
                }
            }
            return null;
        }
    }

    // Placeholder handlers that extend BaseHandler
    public class GetNotificationByIdHandler : BaseHandler
    {
        private readonly NotificationFunction.Services.NotificationService _notificationService;

        public GetNotificationByIdHandler(NotificationFunction.Services.NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Amazon.Lambda.Core.ILambdaContext context)
        {
            try
            {
                var notificationId = ExtractNotificationIdFromPath(request.RequestContext.Http.Path);
                var userId = request.QueryStringParameters?.ContainsKey("userId") == true ? request.QueryStringParameters["userId"] : null;

                if (string.IsNullOrEmpty(notificationId) || string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "Bad Request", "NotificationId and UserId are required");
                }

                var notification = await _notificationService.GetNotificationByIdAsync(notificationId, userId);
                
                if (notification == null)
                {
                    return CreateErrorResponse(404, "Not Found", "Notification not found");
                }

                return CreateSuccessResponse(notification, "Notification retrieved successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GetNotificationByIdHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class MarkNotificationReadHandler : BaseHandler
    {
        private readonly NotificationFunction.Services.NotificationService _notificationService;

        public MarkNotificationReadHandler(NotificationFunction.Services.NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Amazon.Lambda.Core.ILambdaContext context)
        {
            try
            {
                var notificationId = ExtractNotificationIdFromPath(request.RequestContext.Http.Path);
                var userId = request.QueryStringParameters?.ContainsKey("userId") == true ? request.QueryStringParameters["userId"] : null;

                if (string.IsNullOrEmpty(notificationId) || string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "Bad Request", "NotificationId and UserId are required");
                }

                var success = await _notificationService.MarkAsReadAsync(notificationId, userId);
                
                if (!success)
                {
                    return CreateErrorResponse(404, "Not Found", "Notification not found or could not be marked as read");
                }

                return CreateSuccessResponse(new { NotificationId = notificationId, Status = "READ" }, "Notification marked as read");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[MarkNotificationReadHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class DismissNotificationHandler : BaseHandler
    {
        private readonly NotificationFunction.Services.NotificationService _notificationService;

        public DismissNotificationHandler(NotificationFunction.Services.NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Amazon.Lambda.Core.ILambdaContext context)
        {
            try
            {
                var notificationId = ExtractNotificationIdFromPath(request.RequestContext.Http.Path);
                var userId = request.QueryStringParameters?.ContainsKey("userId") == true ? request.QueryStringParameters["userId"] : null;

                if (string.IsNullOrEmpty(notificationId) || string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "Bad Request", "NotificationId and UserId are required");
                }

                var success = await _notificationService.DismissNotificationAsync(notificationId, userId);
                
                if (!success)
                {
                    return CreateErrorResponse(404, "Not Found", "Notification not found or could not be dismissed");
                }

                return CreateSuccessResponse(new { NotificationId = notificationId, Status = "DISMISSED" }, "Notification dismissed");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[DismissNotificationHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class BulkMarkReadHandler : BaseHandler
    {
        private readonly NotificationFunction.Services.NotificationService _notificationService;

        public BulkMarkReadHandler(NotificationFunction.Services.NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Amazon.Lambda.Core.ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Bad Request", "Request body is required");
                }

                var bulkRequest = JsonHelper.Deserialize<BulkMarkReadRequest>(request.Body);
                if (bulkRequest == null || bulkRequest.NotificationIds == null || !bulkRequest.NotificationIds.Any())
                {
                    return CreateErrorResponse(400, "Bad Request", "NotificationIds are required");
                }

                if (string.IsNullOrEmpty(bulkRequest.UserId))
                {
                    return CreateErrorResponse(400, "Bad Request", "UserId is required");
                }

                var count = await _notificationService.BulkMarkAsReadAsync(bulkRequest.NotificationIds, bulkRequest.UserId);
                
                return CreateSuccessResponse(new { ProcessedCount = count }, $"Marked {count} notifications as read");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[BulkMarkReadHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class BulkMarkReadRequest
    {
        public string UserId { get; set; }
        public List<string> NotificationIds { get; set; }
    }
}
