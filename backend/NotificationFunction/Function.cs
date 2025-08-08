using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using Common.Repositories;
using Common.Helpers;
using NotificationFunction.Services;
using NotificationFunction.Handlers;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class.
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace NotificationFunction
{
    public class Function
    {
        private readonly INotificationRepository _notificationRepository;
        private readonly INotificationPreferenceRepository _preferenceRepository;
        private readonly INotificationTemplateRepository _templateRepository;
        private readonly NotificationService _notificationService;
        private readonly NotificationTemplateService _templateService;
        private readonly NotificationSchedulingService _schedulingService;

        // Handlers
        private readonly CreateNotificationHandler _createNotificationHandler;
        private readonly GetNotificationsHandler _getNotificationsHandler;
        private readonly GetNotificationByIdHandler _getNotificationByIdHandler;
        private readonly MarkNotificationReadHandler _markReadHandler;
        private readonly DismissNotificationHandler _dismissHandler;
        private readonly BulkMarkReadHandler _bulkMarkReadHandler;
        private readonly GetNotificationSummaryHandler _summaryHandler;
        private readonly GetNotificationPreferencesHandler _getPreferencesHandler;
        private readonly UpdateNotificationPreferencesHandler _updatePreferencesHandler;
        private readonly ScheduleNotificationHandler _scheduleHandler;
        private readonly ProcessPendingNotificationsHandler _processPendingHandler;
        private readonly CreateFromTemplateHandler _createFromTemplateHandler;
        private readonly InitializeTemplatesHandler _initializeTemplatesHandler;

        public Function()
        {
            // Initialize AWS services
            var dynamoDb = new AmazonDynamoDBClient();

            // Initialize repositories
            _notificationRepository = new NotificationRepository(dynamoDb);
            _preferenceRepository = new NotificationPreferenceRepository(dynamoDb);
            _templateRepository = new NotificationTemplateRepository(dynamoDb);

            // Initialize services
            _templateService = new NotificationTemplateService(_templateRepository);
            _schedulingService = new NotificationSchedulingService(_notificationRepository, _preferenceRepository);
            _notificationService = new NotificationService(
                _notificationRepository,
                _preferenceRepository,
                _templateRepository,
                _templateService,
                _schedulingService
            );

            // Initialize handlers
            _createNotificationHandler = new CreateNotificationHandler(_notificationService);
            _getNotificationsHandler = new GetNotificationsHandler(_notificationService);
            _getNotificationByIdHandler = new GetNotificationByIdHandler(_notificationService);
            _markReadHandler = new MarkNotificationReadHandler(_notificationService);
            _dismissHandler = new DismissNotificationHandler(_notificationService);
            _bulkMarkReadHandler = new BulkMarkReadHandler(_notificationService);
            _summaryHandler = new GetNotificationSummaryHandler(_notificationService);
            _getPreferencesHandler = new GetNotificationPreferencesHandler(_preferenceRepository);
            _updatePreferencesHandler = new UpdateNotificationPreferencesHandler(_preferenceRepository);
            _scheduleHandler = new ScheduleNotificationHandler(_notificationService, _schedulingService);
            _processPendingHandler = new ProcessPendingNotificationsHandler(_notificationService);
            _createFromTemplateHandler = new CreateFromTemplateHandler(_notificationService);
            _initializeTemplatesHandler = new InitializeTemplatesHandler(_templateService);
        }

        /// <summary>
        /// Lambda function handler for API Gateway requests
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine($"[NotificationFunction] Processing {request.RequestContext.Http.Method} {request.RequestContext.Http.Path}");

                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                // Route the request to appropriate handler
                var response = method switch
                {
                    // Notification CRUD operations - Direct creation disabled (system-only via templates)
                    // "POST" when path.EndsWith("/notifications") => await _createNotificationHandler.HandleAsync(request, context),
                    "GET" when path.EndsWith("/notifications") => await _getNotificationsHandler.HandleAsync(request, context),
                    "GET" when path.Contains("/notifications/") && !path.EndsWith("/summary") => await _getNotificationByIdHandler.HandleAsync(request, context),
                    "PUT" when path.Contains("/notifications/") && path.EndsWith("/read") => await _markReadHandler.HandleAsync(request, context),
                    "PUT" when path.Contains("/notifications/") && path.EndsWith("/dismiss") => await _dismissHandler.HandleAsync(request, context),
                    "PUT" when path.EndsWith("/notifications/bulk-read") => await _bulkMarkReadHandler.HandleAsync(request, context),

                    // Notification summary and analytics
                    "GET" when path.EndsWith("/notifications/summary") => await _summaryHandler.HandleAsync(request, context),

                    // Notification preferences
                    "GET" when path.EndsWith("/notification-preferences") => await _getPreferencesHandler.HandleAsync(request, context),
                    "PUT" when path.EndsWith("/notification-preferences") => await _updatePreferencesHandler.HandleAsync(request, context),
                    "POST" when path.EndsWith("/notification-preferences") => await _updatePreferencesHandler.HandleAsync(request, context),

                    // Template-based notifications
                    "POST" when path.EndsWith("/notifications/from-template") => await _createFromTemplateHandler.HandleAsync(request, context),

                    // Scheduling and processing
                    "POST" when path.EndsWith("/notifications/schedule") => await _scheduleHandler.HandleAsync(request, context),
                    "POST" when path.EndsWith("/notifications/process-pending") => await _processPendingHandler.HandleAsync(request, context),

                    // Template management
                    "POST" when path.EndsWith("/notification-templates/initialize") => await _initializeTemplatesHandler.HandleAsync(request, context),

                    // Default case
                    _ => CreateErrorResponse(404, "Endpoint not found", $"No handler found for {method} {path}")
                };

                Console.WriteLine($"[NotificationFunction] Request processed successfully with status {response.StatusCode}");
                return response;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationFunction] Unhandled error: {ex.Message}");
                Console.WriteLine($"[NotificationFunction] Stack trace: {ex.StackTrace}");
                
                return CreateErrorResponse(500, "Internal server error", ex.Message);
            }
        }

        /// <summary>
        /// Lambda function handler for scheduled events (EventBridge)
        /// </summary>
        public async Task ScheduledEventHandler(object eventInput, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[NotificationFunction] Processing scheduled event");

                // Process pending notifications
                await _processPendingHandler.ProcessPendingNotificationsAsync();

                // Cleanup expired notifications
                await _schedulingService.CleanupExpiredNotificationsAsync();

                Console.WriteLine("[NotificationFunction] Scheduled event processed successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationFunction] Error processing scheduled event: {ex.Message}");
                throw;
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
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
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
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                }
            };
        }
    }
}
