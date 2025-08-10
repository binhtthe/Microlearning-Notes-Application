using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using ReviewSystemFunction.Handlers.Unified;
using ReviewSystemFunction.Handlers.Reports;
using ReviewSystemFunction.Services.Unified;
using ReviewSystemFunction.Services;
using Common.Helpers;
using Common.Repositories;

[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace ReviewSystemFunction
{
    public class Function
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewOrchestrationService;

        // Unified handlers
        private readonly StartUnifiedSessionHandler _startUnifiedSessionHandler;
        private readonly SubmitUnifiedAnswerHandler _submitUnifiedAnswerHandler;
        private readonly GetUnifiedSessionHandler _getUnifiedSessionHandler;
        private readonly GetTodayReviewAtomsHandler _getTodayReviewAtomsHandler;
        private readonly GenerateQuestionHandler _generateQuestionHandler;

        // Reports handlers
        private readonly SubmitReportHandler _submitReportHandler;
        private readonly GetReportsHandler _getReportsHandler;

        /// <summary>
        /// Constructor that initializes the unified review system
        /// </summary>
        public Function()
        {
            // Initialize the DynamoDB client
            _dynamoDbClient = new AmazonDynamoDBClient();

            // Initialize HTTP client for external API calls
            var httpClient = new HttpClient();

            // Initialize unified services
            var unifiedSessionDataService = new UnifiedSessionDataService(_dynamoDbClient);
            var unifiedQuestionGenerationService = new UnifiedQuestionGenerationService(httpClient);
            var unifiedEvaluationService = new UnifiedEvaluationService(httpClient);
            var noteRepository = new NoteRepository(_dynamoDbClient);
            var unifiedSessionQuestionService = new UnifiedSessionQuestionService(_dynamoDbClient);
            var unifiedAtomPriorityService = new UnifiedAtomPriorityService();
            var atomLevelCalculationService = new AtomLevelCalculationService(_dynamoDbClient);

            // Initialize the main unified orchestration service
            _unifiedReviewOrchestrationService = new UnifiedReviewOrchestrationService(
                _dynamoDbClient,
                unifiedSessionDataService,
                unifiedQuestionGenerationService,
                unifiedEvaluationService,
                noteRepository,
                httpClient,
                unifiedSessionQuestionService,
                unifiedAtomPriorityService,
                atomLevelCalculationService);

            // Initialize unified handlers
            _startUnifiedSessionHandler = new StartUnifiedSessionHandler(_unifiedReviewOrchestrationService);
            _submitUnifiedAnswerHandler = new SubmitUnifiedAnswerHandler(_unifiedReviewOrchestrationService);
            _getUnifiedSessionHandler = new GetUnifiedSessionHandler(_unifiedReviewOrchestrationService);
            _getTodayReviewAtomsHandler = new GetTodayReviewAtomsHandler(_unifiedReviewOrchestrationService);
            _generateQuestionHandler = new GenerateQuestionHandler(_unifiedReviewOrchestrationService);

            // Initialize reports handlers
            var reportService = new ReportService(_dynamoDbClient);
            _submitReportHandler = new SubmitReportHandler(reportService);
            _getReportsHandler = new GetReportsHandler(reportService);
        }

        /// <summary>
        /// Main Lambda function handler
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"Processing {request.RequestContext.Http.Method} request to {request.RequestContext.Http.Path}");

                var method = request.RequestContext.Http.Method;
                var path = request.RequestContext.Http.Path;

                // Route based on HTTP method and path
                return method switch
                {
                    // Today's review atoms endpoint (read-only, no session creation)
                    "GET" when path == "/reviews/today" => await _getTodayReviewAtomsHandler.HandleAsync(request, context),

                    // Unified review session endpoints
                    "POST" when path == "/reviews/unified/sessions" => await _startUnifiedSessionHandler.HandleAsync(request, context),
                    "GET" when path.StartsWith("/reviews/unified/sessions/") => await _getUnifiedSessionHandler.HandleAsync(request, context),
                    "POST" when path.Contains("/reviews/unified/sessions/") && path.Contains("/questions") =>
                        await _generateQuestionHandler.HandleAsync(request, context),
                    "POST" when path.Contains("/reviews/unified/sessions/") && path.Contains("/answers") =>
                        await _submitUnifiedAnswerHandler.HandleAsync(request, context),

                    // Simple pause endpoint
                    "POST" when path.Contains("/reviews/unified/sessions/") && path.Contains("/pause") =>
                        await HandlePauseSessionAsync(request, context),

                    // Reports endpoints
                    "POST" when path == "/reports" => await _submitReportHandler.HandleAsync(request, context),
                    "GET" when path == "/reports" => await _getReportsHandler.HandleAsync(request, context),

                    "OPTIONS" => CreateCorsResponse(),

                    _ => CreateErrorResponse(404, $"Endpoint not found: {method} {path}")
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Unhandled exception: {ex.Message}");
                context.Logger.LogError($"Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, "Internal server error");
            }
        }

        /// <summary>
        /// Simple handler to pause a session
        /// </summary>
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandlePauseSessionAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            try
            {
                // Extract session ID from path
                var pathParts = request.RequestContext.Http.Path.Split('/');
                var sessionId = pathParts[4]; // /reviews/unified/sessions/{sessionId}/pause

                context.Logger.LogInformation($"[PauseSession] Pausing session {sessionId}");

                // Use the orchestration service to pause
                var response = await _unifiedReviewOrchestrationService.PauseSessionAsync(sessionId, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                        { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                    },
                    Body = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        success = true,
                        data = response,
                        message = "Session paused successfully",
                        timestamp = DateTime.UtcNow
                    })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[PauseSession] Error: {ex.Message}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                        { "Access-Control-Allow-Headers", "Content-Type, Authorization" }
                    },
                    Body = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        success = false,
                        error = ex.Message,
                        timestamp = DateTime.UtcNow
                    })
                };
            }
        }

        /// <summary>
        /// Creates CORS response for OPTIONS requests
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse CreateCorsResponse()
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Headers = new Dictionary<string, string>
                {
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                    { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" },
                    { "Content-Type", "application/json" }
                }
            };
        }

        /// <summary>
        /// Creates error response with CORS headers
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Headers = new Dictionary<string, string>
                {
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                    { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" },
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new { error = message })
            };
        }
    }
}
