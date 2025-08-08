using System;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Requests;
using NotificationFunction.Services;

namespace NotificationFunction.Handlers
{
    public class GetNotificationsHandler
    {
        private readonly NotificationService _notificationService;

        public GetNotificationsHandler(NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[GetNotificationsHandler] Processing get notifications request");

                // Extract query parameters
                var queryParams = request.QueryStringParameters ?? new Dictionary<string, string>();
                
                if (!queryParams.ContainsKey("userId"))
                {
                    return CreateErrorResponse(400, "Bad Request", "userId query parameter is required");
                }

                var getRequest = new GetNotificationsRequest
                {
                    UserId = queryParams["userId"],
                    Type = queryParams.ContainsKey("type") ? queryParams["type"] : null,
                    Status = queryParams.ContainsKey("status") ? queryParams["status"] : null,
                    Priority = queryParams.ContainsKey("priority") ? queryParams["priority"] : null,
                    Limit = int.TryParse(queryParams.ContainsKey("limit") ? queryParams["limit"] : "50", out var limit) ? limit : 50,
                    LastEvaluatedKey = queryParams.ContainsKey("lastEvaluatedKey") ? queryParams["lastEvaluatedKey"] : null,
                    IncludeRead = bool.TryParse(queryParams.ContainsKey("includeRead") ? queryParams["includeRead"] : "true", out var includeRead) ? includeRead : true,
                    IncludeDismissed = bool.TryParse(queryParams.ContainsKey("includeDismissed") ? queryParams["includeDismissed"] : "false", out var includeDismissed) ? includeDismissed : false
                };

                // Parse date filters if provided
                if (queryParams.ContainsKey("fromDate") && DateTime.TryParse(queryParams["fromDate"], out var fromDate))
                {
                    getRequest.FromDate = fromDate;
                }

                if (queryParams.ContainsKey("toDate") && DateTime.TryParse(queryParams["toDate"], out var toDate))
                {
                    getRequest.ToDate = toDate;
                }

                var notifications = await _notificationService.GetUserNotificationsAsync(getRequest);

                Console.WriteLine($"[GetNotificationsHandler] Successfully retrieved {notifications.Notifications.Count} notifications");
                return CreateSuccessResponse(notifications, "Notifications retrieved successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GetNotificationsHandler] Error: {ex.Message}");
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
