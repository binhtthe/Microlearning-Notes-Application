using Amazon.DynamoDBv2;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using MindmapOrchestrationFunction.Handlers;
using MindmapOrchestrationFunction.Services;
using Microsoft.Extensions.Logging;
using Common.Helpers;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]
namespace MindmapOrchestrationFunction
{
    public class Function
    {
        private readonly MindmapOrchestrationService _mindmapService;
        private readonly GenerateMindmapHandler _mindmapHandler;

        public Function()
        {
            // DynamoDB client
            var dynamoDb = new AmazonDynamoDBClient();

            // Logger
            var loggerFactory = LoggerFactory.Create(builder => builder.AddConsole());
            var mindmapLogger = loggerFactory.CreateLogger<MindmapOrchestrationService>();
            var handlerLogger = loggerFactory.CreateLogger<GenerateMindmapHandler>();

            // Read all config from Environment Variables
            var notesTable = Environment.GetEnvironmentVariable("NOTES_TABLE") ?? "Notes";
            var atomsTable = Environment.GetEnvironmentVariable("ATOMS_TABLE") ?? "Atoms";
            var mindmapWorkerFunctionName = Environment.GetEnvironmentVariable("MINDMAP_WORKER_FUNCTION");
            var aiExtractionFunctionName = Environment.GetEnvironmentVariable("AI_EXTRACTION_FUNCTION") ?? "AiExtractionLambda";

            // Repository setup
            var noteRepo = new Common.Repositories.NoteRepository(dynamoDb);
            var atomRepo = new Common.Repositories.AtomRepository(dynamoDb);

            // Using Lambda-to-Lambda orchestration
            // Orchestration service
            _mindmapService = new MindmapOrchestrationService(
                dynamoDb,
                mindmapLogger,
                noteRepo,
                atomRepo,
                aiExtractionFunctionName,
                mindmapWorkerFunctionName
            );

            _mindmapHandler = new GenerateMindmapHandler(_mindmapService, handlerLogger);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"[MindmapFunction] Processing request: {method} {path}");

                if (method == "OPTIONS")
                {
                    return BuildCorsPreflightResponse();
                }

                if (method == "POST" && path.EndsWith("/mindmaps/generate"))
                {
                    var response = await _mindmapHandler.HandleAsync(ConvertRequest(request));
                    return ConvertResponse(response);
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonHelper.Serialize(new { message = "Endpoint not found" }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error", error = ex.Message }),
                    Headers = GetCorsHeaders()
                };
            }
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
            return new Amazon.Lambda.APIGatewayEvents.APIGatewayProxyRequest
            {
                Body = v2Request.Body,
                Headers = v2Request.Headers
            };
        }

        private APIGatewayHttpApiV2ProxyResponse ConvertResponse(APIGatewayProxyResponse v1Response)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = v1Response.StatusCode,
                Body = v1Response.Body,
                Headers = v1Response.Headers
            };
        }
    }
}
