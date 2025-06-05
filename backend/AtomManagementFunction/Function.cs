using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using System.Text.Json;
using AtomManagementFunction.Services;
using AtomManagementFunction.Handlers;
using Common.Repositories;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace AtomManagementFunction;

public class Function
{
    private readonly IAmazonDynamoDB _dynamoDbClient;
    private readonly AtomService _atomService;
    private readonly GetAllAtomsHandler _getAllAtomsHandler;
    private readonly GetAtomsByUserHandler _getAtomsByUserHandler;
    private readonly GetAtomByIdHandler _getAtomByIdHandler;
    private readonly CreateAtomHandler _createAtomHandler;
    private readonly UpdateAtomHandler _updateAtomHandler;
    private readonly DeleteAtomHandler _deleteAtomHandler;
    private readonly ExtractAtomsHandler _extractAtomsHandler;
    private readonly SaveExtractedAtomsHandler _saveExtractedAtomsHandler;

    /// <summary>
    /// Constructor that initializes the dependency chain:
    /// DynamoDBClient -> Repository -> Service -> Handlers
    /// </summary>
    public Function()
    {
        // Initialize the DynamoDB client
        _dynamoDbClient = new AmazonDynamoDBClient();

        // Initialize the Repository
        var atomRepository = new AtomRepository(_dynamoDbClient);

        // Initialize the Service
        _atomService = new AtomService(atomRepository);

        // Initialize Knowledge Extraction Service
        var knowledgeExtractionService = new Services.KnowledgeExtractionService();

        // Initialize the Handlers with their dependencies
        _getAllAtomsHandler = new GetAllAtomsHandler(_atomService);
        _getAtomsByUserHandler = new GetAtomsByUserHandler(_atomService);
        _getAtomByIdHandler = new GetAtomByIdHandler(_atomService);
        _createAtomHandler = new CreateAtomHandler(_atomService);
        _updateAtomHandler = new UpdateAtomHandler(_atomService);
        _deleteAtomHandler = new DeleteAtomHandler(_atomService);
        _extractAtomsHandler = new ExtractAtomsHandler(knowledgeExtractionService);
        _saveExtractedAtomsHandler = new SaveExtractedAtomsHandler(_atomService);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        
        try
        {
            var method = request.RequestContext.Http.Method.ToUpper();
            var path = request.RequestContext.Http.Path;

            context.Logger.LogInformation($"Processing {method} {path}");
            context.Logger.LogInformation($"Raw path: {request.RawPath}");
            context.Logger.LogInformation($"Route key: {request.RouteKey}");

            // Route based on HTTP method and path
            if (method == "GET" && path == "/atoms")
            {
                // Check if this is a request for atoms by user (with userId query parameter)
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                {
                    context.Logger.LogInformation($"Routing to GetAtomsByUserHandler with query parameter");
                    return await _getAtomsByUserHandler.HandleAsync(request, context);
                }
                else
                {
                    // Otherwise, get all atoms
                    return await _getAllAtomsHandler.HandleAsync(request, context);
                }
            }
            else if (method == "GET" && path.StartsWith("/atoms/") && path.Split('/').Length == 3)
            {
                // This is for getting a single atom by ID using path parameter: /atoms/{atomId}
                context.Logger.LogInformation($"Routing to GetAtomByIdHandler for path: {path}");
                return await _getAtomByIdHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms")
            {
                return await _createAtomHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/extract")
            {
                return await _extractAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/save-extracted")
            {
                return await _saveExtractedAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "PUT" && path.StartsWith("/atoms/"))
            {
                return await _updateAtomHandler.HandleAsync(request, context);
            }
            else if (method == "DELETE" && path.StartsWith("/atoms/") && path.Split('/').Length == 3)
            {
                // This is for deleting a single atom by ID using path parameter: /atoms/{atomId}
                context.Logger.LogInformation($"Routing to DeleteAtomHandler for path: {path}");
                return await _deleteAtomHandler.HandleAsync(request, context);
            }
            else
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonSerializer.Serialize(new { Message = "Endpoint not found", Method = method, Path = path }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error processing request: {ex.Message}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 500,
                Body = JsonSerializer.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
