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

        // Initialize the Handlers with their dependencies
        _getAllAtomsHandler = new GetAllAtomsHandler(_atomService);
        _getAtomsByUserHandler = new GetAtomsByUserHandler(_atomService);
        _getAtomByIdHandler = new GetAtomByIdHandler(_atomService);
        _createAtomHandler = new CreateAtomHandler(_atomService);
        _updateAtomHandler = new UpdateAtomHandler(_atomService);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        try
        {
            var method = request.RequestContext.Http.Method.ToUpper();
            var path = request.RequestContext.Http.Path;

            context.Logger.LogInformation($"Processing {method} {path}");

            // Route based on HTTP method and path
            return method switch
            {
                "GET" when path == "/atoms" => await _getAllAtomsHandler.HandleAsync(request, context),
                "GET" when path == "/atoms/user" => await _getAtomsByUserHandler.HandleAsync(request, context),
                "GET" when path.StartsWith("/atoms/") && !path.EndsWith("/user") => await _getAtomByIdHandler.HandleAsync(request, context),
                "POST" when path == "/atoms" => await _createAtomHandler.HandleAsync(request, context),
                "PUT" when path.StartsWith("/atoms/") => await _updateAtomHandler.HandleAsync(request, context),
                _ => new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonSerializer.Serialize(new { Message = "Endpoint not found" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                }
            };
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
