using Amazon.DynamoDBv2;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using MindmapOrchestrationFunction.Handlers;
using MindmapOrchestrationFunction.Services;
using Microsoft.Extensions.Logging;
using Common.Helpers;
using Common.Repositories;
using System.Text;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]
namespace MindmapOrchestrationFunction
{
    public class Function
    {
        private readonly MindmapOrchestrationService _mindmapService;
        private readonly GenerateMindmapHandler _mindmapHandler;
        private readonly GetMindmapsByUserHandler _getMindmapsByUserHandler;
        
        // Mindmap Node handlers
        private readonly GetMindmapNodesHandler _getNodesHandler;
        private readonly GetMindmapNodesTreeHandler _getNodesTreeHandler;
        private readonly GetMindmapNodeByIdHandler _getNodeByIdHandler;
        private readonly CreateMindmapNodeHandler _createNodeHandler;
        private readonly UpdateMindmapNodeHandler _updateNodeHandler;
        private readonly DeleteMindmapNodeHandler _deleteNodeHandler;
        private readonly UpdateNodePositionHandler _updatePositionHandler;
        private readonly UpdateNodeParentHandler _updateParentHandler;

        public Function()
        {
            // DynamoDB client
            var dynamoDb = new AmazonDynamoDBClient();

            // Logger
            var loggerFactory = LoggerFactory.Create(builder =>
            {
                builder.AddConsole();
                builder.SetMinimumLevel(Microsoft.Extensions.Logging.LogLevel.Information);
            });
            var mindmapLogger = loggerFactory.CreateLogger<MindmapOrchestrationService>();
            var handlerLogger = loggerFactory.CreateLogger<GenerateMindmapHandler>();


            // Read all config from Environment Variables
            var notesTable = Environment.GetEnvironmentVariable("NOTES_TABLE") ?? "Notes";
            var mindmapWorkerFunctionName = Environment.GetEnvironmentVariable("MINDMAP_WORKER_FUNCTION") ?? "MindmapWorkerFunction";
            var aiExtractionFunctionName = Environment.GetEnvironmentVariable("AI_EXTRACTION_FUNCTION") ?? "AiExtractionLambda";

            // Repository setup
            var noteRepo = new Common.Repositories.NoteRepository(dynamoDb);
            var mindmapNodeRepo = new Common.Repositories.MindmapNodeRepository(dynamoDb, loggerFactory.CreateLogger<Common.Repositories.MindmapNodeRepository>());

            // Mindmap Node Service and Handlers
            var mindmapNodeService = new MindmapNodeService(mindmapNodeRepo, loggerFactory.CreateLogger<MindmapNodeService>());
            _getNodesHandler = new GetMindmapNodesHandler(mindmapNodeService, loggerFactory.CreateLogger<GetMindmapNodesHandler>());
            _getNodesTreeHandler = new GetMindmapNodesTreeHandler(mindmapNodeService, loggerFactory.CreateLogger<GetMindmapNodesTreeHandler>());
            _getNodeByIdHandler = new GetMindmapNodeByIdHandler(mindmapNodeService, loggerFactory.CreateLogger<GetMindmapNodeByIdHandler>());
            _createNodeHandler = new CreateMindmapNodeHandler(mindmapNodeService, loggerFactory.CreateLogger<CreateMindmapNodeHandler>());
            _updateNodeHandler = new UpdateMindmapNodeHandler(mindmapNodeService, loggerFactory.CreateLogger<UpdateMindmapNodeHandler>());
            _deleteNodeHandler = new DeleteMindmapNodeHandler(mindmapNodeService, loggerFactory.CreateLogger<DeleteMindmapNodeHandler>());
            _updatePositionHandler = new UpdateNodePositionHandler(mindmapNodeService, loggerFactory.CreateLogger<UpdateNodePositionHandler>());
            _updateParentHandler = new UpdateNodeParentHandler(mindmapNodeService, loggerFactory.CreateLogger<UpdateNodeParentHandler>());
            _getMindmapsByUserHandler = new GetMindmapsByUserHandler(noteRepo, mindmapNodeRepo, loggerFactory.CreateLogger<GetMindmapsByUserHandler>());

            // Using Lambda-to-Lambda orchestration
            // Orchestration service
            _mindmapService = new MindmapOrchestrationService(
                dynamoDb,
                mindmapLogger,
                noteRepo,
                mindmapNodeRepo,
                aiExtractionFunctionName,
                mindmapWorkerFunctionName
            );

            _mindmapHandler = new GenerateMindmapHandler(_mindmapService, handlerLogger);
        }

        /// <summary>
        /// ✅ Lambda entry point 
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(Stream input, ILambdaContext context)
        {
            var raw = await new StreamReader(input).ReadToEndAsync();

            try
            {
                var apiRequest = JsonHelper.Deserialize<APIGatewayHttpApiV2ProxyRequest>(raw);

                if (apiRequest?.RequestContext?.Http != null)
                {
                    var method = apiRequest.RequestContext.Http.Method?.ToUpper();
                    var path = apiRequest.RequestContext.Http.Path;

                    if (method == "OPTIONS")
                        return BuildCorsPreflightResponse();

                    if (method == "POST" && path.EndsWith("/mindmaps/generate"))
                        return await _mindmapHandler.HandleAsync(apiRequest, context);

                    if (method == "POST" && path.EndsWith("/mindmaps/by-user"))
                        return await _getMindmapsByUserHandler.HandleAsync(apiRequest, context);

                    //if (method == "POST" && path.Contains("/notes/") && path.EndsWith("/mindmap"))
                    //    return await _saveMindmapHandler.HandleAsync(apiRequest, context);

                    // Mindmap Node API routes
                    if (method == "GET" && path.StartsWith("/nodes") && !path.EndsWith("/tree") && path.Split('/').Length == 2)
                        return await _getNodesHandler.HandleAsync(apiRequest, context);

                    if (method == "GET" && path.EndsWith("/tree"))
                        return await _getNodesTreeHandler.HandleAsync(apiRequest, context);

                    if (method == "GET" && path.StartsWith("/nodes/") && !path.EndsWith("/tree") && path.Split('/').Length == 3)
                        return await _getNodeByIdHandler.HandleAsync(apiRequest, context);

                    if (method == "POST" && path == "/nodes")
                        return await _createNodeHandler.HandleAsync(apiRequest, context);

                    if (method == "PUT" && path.StartsWith("/nodes/") && !path.EndsWith("/position") && !path.EndsWith("/parent"))
                        return await _updateNodeHandler.HandleAsync(apiRequest, context);

                    if (method == "DELETE" && path.StartsWith("/nodes/"))
                        return await _deleteNodeHandler.HandleAsync(apiRequest, context);

                    if (method == "PATCH" && path.EndsWith("/position"))
                        return await _updatePositionHandler.HandleAsync(apiRequest, context);

                    if (method == "PATCH" && path.EndsWith("/parent"))
                        return await _updateParentHandler.HandleAsync(apiRequest, context);

                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { message = "Endpoint not found" }),
                        Headers = GetCorsHeaders()
                    };
                }
                else
                {
                    context.Logger.LogInformation("Internal pipeline call detected. Forwarding to AsyncEntryPoint...");
                    var stream = new MemoryStream(Encoding.UTF8.GetBytes(raw));
                    await AsyncEntryPoint(stream, context);

                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 202,
                        Body = JsonHelper.Serialize(new { message = "Internal async call received." }),
                        Headers = GetCorsHeaders()
                    };
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError("[Handler] Unexpected error: {0}", ex.Message);
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error", error = ex.Message }),
                    Headers = GetCorsHeaders()
                };
            }
        }
        // Entry point for async pipeline callback from mindmap_pipeline.py
        public async Task AsyncEntryPoint(Stream input, ILambdaContext context)
        {
            await _mindmapHandler.AsyncEntryPoint(input, context);
        }

        private APIGatewayHttpApiV2ProxyResponse BuildCorsPreflightResponse()
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Headers = GetCorsHeaders()
            };
        }

        private Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, x-user-id" },
                { "Access-Control-Max-Age", "86400" },
                { "Content-Type", "application/json" }
            };
        }

        private Amazon.Lambda.APIGatewayEvents.APIGatewayProxyRequest ConvertRequest(APIGatewayHttpApiV2ProxyRequest v2Request)
        {
            if (v2Request == null)
            {
                return new APIGatewayProxyRequest
                {
                    Body = null,
                    Headers = new Dictionary<string, string>()
                };
            }

            return new APIGatewayProxyRequest
            {
                Body = v2Request.Body,
                Headers = v2Request.Headers ?? new Dictionary<string, string>(),
                IsBase64Encoded = v2Request.IsBase64Encoded
            };
        }

        //private APIGatewayHttpApiV2ProxyResponse ConvertResponse(APIGatewayProxyResponse v1Response)
        //{
        //    return new APIGatewayHttpApiV2ProxyResponse
        //    {
        //        StatusCode = v1Response.StatusCode,
        //        Body = v1Response.Body,
        //        Headers = v1Response.Headers
        //    };
        //}
    }
}
