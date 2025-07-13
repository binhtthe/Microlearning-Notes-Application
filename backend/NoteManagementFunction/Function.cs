using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using Common.Repositories;
using Common.Helpers;
using NoteManagementFunction.Services;
using NoteManagementFunction.Handlers;
using Common.Requests;

[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

//test
//test
namespace NoteManagementFunction
{
    public class Function
    {
        private readonly INoteRepository _noteRepository;
        private readonly IAtomRepository _atomRepository;
        private readonly IUserRepository _userRepository;
        private readonly NoteService _noteService;
        private readonly LuceneSearchService _luceneSearchService;
        private readonly TextExtractionService _textExtractionService;

        public Function()
        {
             var dynamoDb = new AmazonDynamoDBClient();
            _noteRepository = new NoteRepository(dynamoDb);
            _atomRepository = new AtomRepository(dynamoDb);
            _userRepository = new UserRepository(dynamoDb);
            _luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            _noteService = new NoteService(_noteRepository, _luceneSearchService, _atomRepository);
            _textExtractionService = new TextExtractionService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"Processing request: {method} {path}");
                context.Logger.LogInformation($"Request body: {request.Body}");

               

                // Handle CORS preflight requests
                if (method == "OPTIONS")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Headers = new Dictionary<string, string>
                        {
                            { "Access-Control-Allow-Origin", "*" },
                            { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                            { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, x-user-id" },
                            { "Access-Control-Max-Age", "86400" }
                        }
                    };
                }

                // Handle test endpoints without authentication
                if (method == "GET" && path.EndsWith("/notes/generate-test-token"))
                {
                    var tokenResponse = await new GenerateJwtTokenTestHandler(_userRepository).HandleAsync(request);
                    if (tokenResponse.Headers == null)
                        tokenResponse.Headers = new Dictionary<string, string>();
                    foreach (var header in GetCorsHeaders())
                    {
                        tokenResponse.Headers[header.Key] = header.Value;
                    }
                    return tokenResponse;
                }


                // Handle get all notes endpoint with authentication
                if (method == "GET" && path.EndsWith("/notes") && !path.Contains("/notes/"))
                {
                    var allNotesResponse = await new GetAllNotesHandler(_noteService).HandleAsync(request);
                    if (allNotesResponse.Headers == null)
                        allNotesResponse.Headers = new Dictionary<string, string>();
                    foreach (var header in GetCorsHeaders())
                    {
                        allNotesResponse.Headers[header.Key] = header.Value;
                    }
                    return allNotesResponse;
                }

                // Extract noteId from path for archive/restore operations
                string noteId = null;
                if (path.Contains("/archive") || path.Contains("/restore"))
                {
                    var pathParts = path.Split('/');
                    if (pathParts.Length >= 3)
                    {
                        noteId = pathParts[2];
                        context.Logger.LogInformation($"Extracted noteId: {noteId}");
                        
                        // Set the noteId as a path parameter so handlers can access it
                        if (request.PathParameters == null)
                            request.PathParameters = new Dictionary<string, string>();
                        request.PathParameters["noteId"] = noteId;
                    }
                }



                var response = method switch
                {
                    // Specific endpoint patterns first (most specific to least specific)
                    "POST" when path.EndsWith("/notes/import-from-google-docs") => await new ImportFromGoogleDocsHandler().Handle(request, context),
                    "POST" when path.EndsWith("/notes/extract-text") => await new ExtractTextFromImageHandler().Handle(request, context),
                    "POST" when path.EndsWith("/notes/by-user") => await new GetUserNotesHandler(_noteService, _atomRepository).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/reindex") => await new ReindexNotesHandler(_noteService, _luceneSearchService).HandleAsync(request),
                    "GET" when path.EndsWith("/notes/search") => await new SearchNotesHandler(_noteService, _luceneSearchService).HandleAsync(request),
                    "GET" when path.EndsWith("/notes/statistics") => await new GetUserLearningStatisticsHandler(_noteService).HandleAsync(request),
                    "GET" when path.EndsWith("/notes/current-user") => await new GetCurrentUserHandler().HandleAsync(request),
                    "GET" when path.EndsWith("/notes/tags") => await new GetNoteTagsHandler(_noteService).HandleAsync(request),
                    "GET" when path.EndsWith("/tags") && path.Contains("/notes/") && !path.EndsWith("/notes/tags") => await new GetNoteTagsHandler(_noteService).GetTagByNoteId(request),
                    "PUT" when path.Contains("/archive") => await new ArchiveNoteHandler(_noteService, context).HandleAsync(request),
                    "PUT" when path.Contains("/restore") => await new RestoreNoteHandler(_noteService, context).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/upload-image") => await new UploadImageHandler().Handle(request, context),
                    "POST" when path.EndsWith("/notes/extract-text-from-document") => await new ExtractTextFromDocumentHandler().Handle(request, context),
                    "POST" when path.EndsWith("/notes/export") => await new ExportNoteHandler().Handle(System.Text.Json.JsonSerializer.Deserialize<ExportNoteRequest>(request.Body), context),
                    "POST" when path.EndsWith("/notes/export-to-google-docs") => await new ExportToGoogleDocsHandler().Handle(System.Text.Json.JsonSerializer.Deserialize<ExportToGoogleDocsRequest>(request.Body), context),
                    
                    // Share note
                    "POST" when path.EndsWith("/share-note") => await new ShareNoteHandler(_noteService, context).HandleAsync(request),
                    // Access public note 
                    "GET" when path.StartsWith("/public/") => await new GetPublicNoteHandler(_noteService, context).HandleAsync(request),

                    // Trash bin endpoints
                    "POST" when path.EndsWith("/notes/soft-delete") => await new SoftDeleteNoteHandler(_noteService).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/restore-from-trash") => await new RestoreNoteFromTrashHandler(_noteService).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/trash") => await new GetTrashNotesHandler(_noteService).HandleAsync(request),
                    "DELETE" when path.EndsWith("/notes/trash") => await new EmptyTrashHandler(_noteService).HandleAsync(request),
                    "DELETE" when path.EndsWith("/notes/permanent-delete") => await new PermanentlyDeleteNoteHandler(_noteService).HandleAsync(request),

                    // General patterns last
                    "POST" when path.EndsWith("/notes") => await new CreateNoteHandler(_noteService, _textExtractionService, context).HandleAsync(request),
                    "GET" when path.Contains("/notes/") => await new GetNoteByIdHandler(_noteService).HandleAsync(request),
                    "PUT" when path.Contains("/notes/") => await new UpdateNoteHandler(_noteService, context).HandleAsync(request),
                    "DELETE" when path.Contains("/notes/") => await new DeleteNoteHandler(_noteService).HandleAsync(request),

                    _ => new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { message = "Endpoint not found" }),
                        Headers = GetCorsHeaders()
                    }
                };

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
                context.Logger.LogError($"Error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error", error = ex.Message }),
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
}