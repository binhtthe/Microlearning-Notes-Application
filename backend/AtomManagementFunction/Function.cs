using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using System.IO;
using System.Text.Json;
using AtomManagementFunction.Services;
using AtomManagementFunction.Handlers;
using Common.Repositories;
using Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using ReviewSystemFunction.Services.Unified;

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
    private readonly GetAtomsByNoteHandler _getAtomsByNoteHandler;
    private readonly GetAtomTagsHandler _getAtomTagsHandler;
    private readonly CreateAtomHandler _createAtomHandler;
    private readonly UpdateAtomHandler _updateAtomHandler;
    private readonly UpdateParentAtomHandler _updateParentAtomHandler;
    private readonly DeleteAtomHandler _deleteAtomHandler;
    private readonly ExtractAtomsHandler _extractAtomsHandler;
    private readonly SaveExtractedAtomsHandler _saveExtractedAtomsHandler;
    private readonly BatchArchiveAtomsHandler _batchArchiveAtomsHandler;
    private readonly BatchDeleteAtomsHandler _batchDeleteAtomsHandler;
    private readonly SearchAtomsHandler _searchAtomsHandler;
    private readonly SoftDeleteAtomHandler _softDeleteAtomHandler;
    private readonly RestoreAtomFromTrashHandler _restoreAtomFromTrashHandler;
    private readonly GetTrashAtomsHandler _getTrashAtomsHandler;
    private readonly EmptyTrashHandler _emptyTrashHandler;
    private readonly PermanentlyDeleteAtomHandler _permanentlyDeleteAtomHandler;
    private readonly ExportAtomHandler _exportAtomHandler;
    private readonly BatchSoftDeleteAtomsHandler _batchSoftDeleteAtomsHandler;
    private readonly UpdateAtomPositionHandler _updateAtomPositionHandler;
    private readonly GetTrashedAtomsByNoteHandler _getTrashedAtomsByNoteHandler;
    private readonly BatchPermanentlyDeleteAtomsHandler _batchPermanentlyDeleteAtomsHandler;
    private readonly BatchRestoreAtomsFromTrashHandler _batchRestoreAtomsFromTrashHandler;
    private readonly ArchiveAtomHandler _archiveAtomHandler;
    /// <summary>
    /// Constructor that initializes the dependency chain:
    /// DynamoDBClient -> Repository -> Service -> Handlers
    /// </summary>
    public Function()
    {
        // Initialize the DynamoDB client
        _dynamoDbClient = new AmazonDynamoDBClient();

        // Initialize the Repositories
        var atomRepository = new AtomRepository(_dynamoDbClient);
        var noteRepository = new NoteRepository(_dynamoDbClient);

        // Initialize session cleanup service for cross-function integration
        var sessionDataService = new UnifiedSessionDataService(_dynamoDbClient);
        var sessionCleanupService = new UnifiedSessionCleanupService(_dynamoDbClient, sessionDataService);

        // Initialize the Service with both repositories and session cleanup service
        _atomService = new AtomService(atomRepository, noteRepository, null, sessionCleanupService);

        // Initialize Knowledge Extraction Service
        var knowledgeExtractionService = new Services.KnowledgeExtractionService();

        // Initialize Title Generation Services with environment variables and hardcoded values
        var configurationData = new Dictionary<string, string?>
        {
            ["TitleGeneration:EnableHuggingFace"] = "true",
            ["TitleGeneration:EnableAnalytics"] = "true",
            ["TitleGeneration:AITimeoutMs"] = "60000",
            ["TitleGeneration:UseHybridByDefault"] = "true",
            ["HuggingFace:EnableTitleGeneration"] = "true",
            ["HuggingFace:PythonLambdaUrl"] = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/generate-title",
            ["HuggingFace:TimeoutMs"] = "60000",
            ["HuggingFace:UseFallbackOnError"] = "true",
            ["AWS:Region"] = "ap-southeast-1"
        };

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(configurationData)
            .AddEnvironmentVariables()
            .Build();

        var loggerFactory = LoggerFactory.Create(builder => builder.AddConsole());
        var enhancedTitleService = new EnhancedTitleGenerationService();
        var huggingFaceLogger = loggerFactory.CreateLogger<HuggingFaceTitleGenerationService>();
        var huggingFaceService = new HuggingFaceTitleGenerationService(configuration, huggingFaceLogger, enhancedTitleService);
        var hybridLogger = loggerFactory.CreateLogger<HybridTitleGenerationService>();
        var hybridTitleService = new HybridTitleGenerationService(enhancedTitleService, huggingFaceService, configuration, hybridLogger);

        // Initialize the Handlers with their dependencies
        _getAllAtomsHandler = new GetAllAtomsHandler(_atomService);
        _getAtomsByUserHandler = new GetAtomsByUserHandler(_atomService);
        _getAtomByIdHandler = new GetAtomByIdHandler(_atomService);
        _getAtomsByNoteHandler = new GetAtomsByNoteHandler(_atomService);
        _getAtomTagsHandler = new GetAtomTagsHandler(_atomService);
        _createAtomHandler = new CreateAtomHandler(_atomService, hybridTitleService);
        _updateAtomHandler = new UpdateAtomHandler(_atomService);
        _updateParentAtomHandler = new UpdateParentAtomHandler(_atomService);
        _deleteAtomHandler = new DeleteAtomHandler(_atomService);
        _extractAtomsHandler = new ExtractAtomsHandler(knowledgeExtractionService);
        _saveExtractedAtomsHandler = new SaveExtractedAtomsHandler(_atomService);
        _batchArchiveAtomsHandler = new BatchArchiveAtomsHandler(_atomService);
        _batchDeleteAtomsHandler = new BatchDeleteAtomsHandler(_atomService);
        _searchAtomsHandler = new SearchAtomsHandler(_atomService, new NoteManagementFunction.Services.LuceneSearchService(
            "/tmp/lucene-index",
            "micronotes-atom-index",
            "atom-index"
        ));
        _softDeleteAtomHandler = new SoftDeleteAtomHandler(_atomService);
        _restoreAtomFromTrashHandler = new RestoreAtomFromTrashHandler(_atomService);
        _getTrashAtomsHandler = new GetTrashAtomsHandler(_atomService);
        _emptyTrashHandler = new EmptyTrashHandler(_atomService);
        _permanentlyDeleteAtomHandler = new PermanentlyDeleteAtomHandler(_atomService);
        _exportAtomHandler = new ExportAtomHandler(atomRepository);
        _batchSoftDeleteAtomsHandler = new BatchSoftDeleteAtomsHandler(_atomService);
        _updateAtomPositionHandler = new UpdateAtomPositionHandler(_atomService);
        _getTrashedAtomsByNoteHandler = new GetTrashedAtomsByNoteHandler(_atomService);
        _batchPermanentlyDeleteAtomsHandler = new BatchPermanentlyDeleteAtomsHandler(_atomService);
        _batchRestoreAtomsFromTrashHandler = new BatchRestoreAtomsFromTrashHandler(_atomService);
        _archiveAtomHandler = new ArchiveAtomHandler(_atomService);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        //test
        
        try
        {
            var method = request.RequestContext.Http.Method.ToUpper();
            var path = request.RequestContext.Http.Path;

            context.Logger.LogInformation($"Processing {method} {path}");
            context.Logger.LogInformation($"Raw path: {request.RawPath}");
            context.Logger.LogInformation($"Route key: {request.RouteKey}");

            // Handle CORS preflight requests
            if (method == "OPTIONS")
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = GetCorsHeaders()
                };
            }

            APIGatewayHttpApiV2ProxyResponse response;

            // Route based on HTTP method and path
            if (method == "GET" && path == "/atoms")
            {
                // Check if this is a request for atoms by note (with noteId query parameter)
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("noteId"))
                {
                    context.Logger.LogInformation($"Routing to GetAtomsByNoteHandler with query parameter");
                    response = await _getAtomsByNoteHandler.HandleAsync(request, context);
                }
                // Check if this is a request for atoms by user (with userId query parameter)
                else if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                {
                    context.Logger.LogInformation($"Routing to GetAtomsByUserHandler with query parameter");
                    response = await _getAtomsByUserHandler.HandleAsync(request, context);
                }
                else
                {
                    // Otherwise, get all atoms
                    response = await _getAllAtomsHandler.HandleAsync(request, context);
                }
            }
            else if (method == "GET" && path == "/atoms/trashed-by-note")
            {
                context.Logger.LogInformation($"Routing to GetTrashedAtomsByNoteHandler for path: {path}");
                response = await _getTrashedAtomsByNoteHandler.HandleAsync(request);
            }
            else if (method == "GET" && path.StartsWith("/atoms/") && path.EndsWith("/tags") && path.Split('/').Length == 4)
            {
                // This is for getting tags for a specific atom: /atoms/{atomId}/tags
                context.Logger.LogInformation($"Routing to GetAtomTagsHandler for path: {path}");
                response = await _getAtomTagsHandler.HandleAsync(request, context);
            }
            else if (method == "GET" && path.StartsWith("/atoms/") && path.Split('/').Length == 3)
            {
                // This is for getting a single atom by ID using path parameter: /atoms/{atomId}
                context.Logger.LogInformation($"Routing to GetAtomByIdHandler for path: {path}");
                response = await _getAtomByIdHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms")
            {
                response = await _createAtomHandler.HandleAsync(request, context);
            }
            else if (method == "PATCH" && path.StartsWith("/atoms/") && path.EndsWith("/parent"))
            {
                context.Logger.LogInformation($"Routing to UpdateParentAtomHandler for path: {path}");
                response = await _updateParentAtomHandler.HandleAsync(request, context);
            }
            else if (method == "PATCH" && path.StartsWith("/atoms/") && path.EndsWith("/position"))
            {
                context.Logger.LogInformation($"Routing to UpdateAtomPositionHandler for path: {path}");
                response = await _updateAtomPositionHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/extract")
            {
                response = await _extractAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/save-extracted")
            {
                response = await _saveExtractedAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/export")
            {
                response = await _exportAtomHandler.HandleAsync(request, context);
            }
            else if (method == "PUT" && path == "/atoms/batch-archive")
            {
                response = await _batchArchiveAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "PUT" && path.StartsWith("/atoms/") && path.EndsWith("/archive"))
            {
                context.Logger.LogInformation($"Routing to ArchiveAtomHandler for path: {path}");
                response = await _archiveAtomHandler.HandleAsync(request, context);
            }
            else if (method == "DELETE" && path == "/atoms/batch-delete")
            {
                response = await _batchDeleteAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/batch-delete")
            {
                response = await _batchDeleteAtomsHandler.HandleAsync(request, context);
            }
            else if (method == "PUT" && path.StartsWith("/atoms/"))
            {
                response = await _updateAtomHandler.HandleAsync(request, context);
            }
            else if (method == "DELETE" && path == "/atoms/permanent-delete")
            {
                response = await _permanentlyDeleteAtomHandler.HandleAsync(request);
            }
            else if (method == "DELETE" && path == "/atoms/batch-permanent-delete")
            {
                context.Logger.LogInformation($"Routing to BatchPermanentlyDeleteAtomsHandler for path: {path}");
                response = await _batchPermanentlyDeleteAtomsHandler.HandleAsync(request);
            }
            else if (method == "DELETE" && path.StartsWith("/atoms/") && path.Split('/').Length == 3)
            {
                // This is for deleting a single atom by ID using path parameter: /atoms/{atomId}
                context.Logger.LogInformation($"Routing to DeleteAtomHandler for path: {path}");
                response = await _deleteAtomHandler.HandleAsync(request, context);
            }
            else if (method == "POST" && path == "/atoms/search")
            {
                response = await _searchAtomsHandler.HandleAsync(request);
            }
            else if (method == "POST" && path == "/atoms/reindex")
            {
                var reindexHandler = new ReindexAtomsHandler(_atomService, new NoteManagementFunction.Services.LuceneSearchService(
                    "/tmp/lucene-index",
                    "micronotes-atom-index",
                    "atom-index"
                ));
                response = await reindexHandler.HandleAsync(request);
            }
            else if (method == "POST" && path == "/atoms/soft-delete")
            {
                response = await _softDeleteAtomHandler.HandleAsync(request);
            }
            else if (method == "POST" && path == "/atoms/restore-from-trash")
            {
                response = await _restoreAtomFromTrashHandler.HandleAsync(request);
            }
            else if (method == "POST" && path == "/atoms/trash")
            {
                response = await _getTrashAtomsHandler.HandleAsync(request);
            }
            else if (method == "DELETE" && path == "/atoms/trash")
            {
                response = await _emptyTrashHandler.HandleAsync(request);
            }
            else if (method == "POST" && path == "/atoms/batch-soft-delete")
            {
                response = await _batchSoftDeleteAtomsHandler.HandleAsync(request);
            }
            else if (method == "POST" && path == "/atoms/batch-restore-from-trash")
            {
                context.Logger.LogInformation($"Routing to BatchRestoreAtomsFromTrashHandler for path: {path}");
                response = await _batchRestoreAtomsFromTrashHandler.HandleAsync(request);
            }
            else
            {
                response = new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonSerializer.Serialize(new { Message = "Endpoint not found", Method = method, Path = path }),
                    Headers = GetCorsHeaders()
                };
            }

            // Add CORS headers to all responses
            if (response.Headers == null)
                response.Headers = new Dictionary<string, string>();
            
            foreach (var header in GetCorsHeaders())
            {
                response.Headers[header.Key] = header.Value;
            }

            return response;
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error processing request: {ex.Message}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 500,
                Body = JsonSerializer.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                Headers = GetCorsHeaders()
            };
        }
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
}
