using System;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using NotificationFunction.Services;

namespace NotificationFunction.Handlers
{
    public class GetNotificationSummaryHandler : BaseHandler
    {
        private readonly NotificationService _notificationService;

        public GetNotificationSummaryHandler(NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[GetNotificationSummaryHandler] Processing get summary request");

                var userId = request.QueryStringParameters?.ContainsKey("userId") == true ? request.QueryStringParameters["userId"] : null;
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "Bad Request", "userId query parameter is required");
                }

                var summary = await _notificationService.GetUserSummaryAsync(userId);

                Console.WriteLine($"[GetNotificationSummaryHandler] Successfully retrieved summary for user {userId}");
                return CreateSuccessResponse(summary, "Notification summary retrieved successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GetNotificationSummaryHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class ScheduleNotificationHandler : BaseHandler
    {
        private readonly NotificationService _notificationService;
        private readonly NotificationSchedulingService _schedulingService;

        public ScheduleNotificationHandler(NotificationService notificationService, NotificationSchedulingService schedulingService)
        {
            _notificationService = notificationService;
            _schedulingService = schedulingService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[ScheduleNotificationHandler] Processing schedule notification request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Bad Request", "Request body is required");
                }

                var scheduleRequest = JsonHelper.Deserialize<ScheduleNotificationRequest>(request.Body);
                if (scheduleRequest == null)
                {
                    return CreateErrorResponse(400, "Bad Request", "Invalid request format");
                }

                // Validate required fields
                if (string.IsNullOrEmpty(scheduleRequest.UserId))
                {
                    return CreateErrorResponse(400, "Bad Request", "UserId is required");
                }

                if (string.IsNullOrEmpty(scheduleRequest.Type))
                {
                    return CreateErrorResponse(400, "Bad Request", "Type is required");
                }

                if (string.IsNullOrEmpty(scheduleRequest.SubType))
                {
                    return CreateErrorResponse(400, "Bad Request", "SubType is required");
                }

                var notification = await _notificationService.CreateFromTemplateAsync(
                    scheduleRequest.UserId,
                    scheduleRequest.Type,
                    scheduleRequest.SubType,
                    scheduleRequest.TemplateVariables ?? new System.Collections.Generic.Dictionary<string, object>(),
                    scheduleRequest.ScheduledFor
                );

                if (notification == null)
                {
                    return CreateSuccessResponse<object>(null, "Notification not scheduled due to user preferences or missing template");
                }

                Console.WriteLine($"[ScheduleNotificationHandler] Successfully scheduled notification {notification.NotificationId}");
                return CreateSuccessResponse(notification, "Notification scheduled successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ScheduleNotificationHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class ProcessPendingNotificationsHandler : BaseHandler
    {
        private readonly NotificationService _notificationService;

        public ProcessPendingNotificationsHandler(NotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[ProcessPendingNotificationsHandler] Processing pending notifications");

                var processedCount = await ProcessPendingNotificationsAsync();

                Console.WriteLine($"[ProcessPendingNotificationsHandler] Successfully processed {processedCount} pending notifications");
                return CreateSuccessResponse(new { ProcessedCount = processedCount }, "Pending notifications processed successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ProcessPendingNotificationsHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }

        public async Task<int> ProcessPendingNotificationsAsync()
        {
            try
            {
                var pendingNotifications = await _notificationService.GetPendingNotificationsAsync();
                var processedCount = 0;

                Console.WriteLine($"[ProcessPendingNotificationsHandler] Found {pendingNotifications.Count} pending notifications to process");

                foreach (var notification in pendingNotifications)
                {
                    try
                    {
                        Console.WriteLine($"[ProcessPendingNotificationsHandler] Processing notification {notification.NotificationId} for user {notification.UserId}");

                        // In a real implementation, this would send the notification via various channels:
                        // - Push notification services (FCM, APNS)
                        // - Email services (SES, SendGrid)
                        // - SMS services (SNS)
                        // - WebSocket connections for real-time notifications

                        // For now, we'll simulate successful delivery by marking as SENT
                        var success = await _notificationService.MarkAsSentAsync(notification.NotificationId, notification.UserId);

                        if (success)
                        {
                            Console.WriteLine($"[ProcessPendingNotificationsHandler] Successfully marked notification {notification.NotificationId} as SENT");
                            processedCount++;
                        }
                        else
                        {
                            Console.WriteLine($"[ProcessPendingNotificationsHandler] Failed to mark notification {notification.NotificationId} as SENT");
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[ProcessPendingNotificationsHandler] Error processing notification {notification.NotificationId}: {ex.Message}");
                    }
                }

                Console.WriteLine($"[ProcessPendingNotificationsHandler] Successfully processed {processedCount} notifications");
                return processedCount;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ProcessPendingNotificationsHandler] Error processing pending notifications: {ex.Message}");
                throw;
            }
        }
    }

    public class InitializeTemplatesHandler : BaseHandler
    {
        private readonly NotificationTemplateService _templateService;

        public InitializeTemplatesHandler(NotificationTemplateService templateService)
        {
            _templateService = templateService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[InitializeTemplatesHandler] Initializing default notification templates");

                await _templateService.InitializeDefaultTemplatesAsync();

                Console.WriteLine("[InitializeTemplatesHandler] Successfully initialized default templates");
                return CreateSuccessResponse(new { Message = "Default templates initialized" }, "Default notification templates initialized successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[InitializeTemplatesHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    // Request models
    public class ScheduleNotificationRequest
    {
        public string UserId { get; set; }
        public string Type { get; set; }
        public string SubType { get; set; }
        public DateTime ScheduledFor { get; set; }
        public System.Collections.Generic.Dictionary<string, object> TemplateVariables { get; set; }
        public string Priority { get; set; } = "MEDIUM";
        public DateTime? ExpiresAt { get; set; }
    }
}
