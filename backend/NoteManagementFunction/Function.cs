using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using Common.Repositories;
using Common.Helpers;
using Common.Services;
using NoteManagementFunction.Services;
using NoteManagementFunction.Handlers;
using Common.Requests;
using Amazon.S3;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Common.Services;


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
        private readonly NoteCommentRepository _commentRepository;
        private readonly NoteService _noteService;
        private readonly LuceneSearchService _luceneSearchService;
        private readonly TextExtractionService _textExtractionService;
        private readonly BatchSoftDeleteHandler _batchSoftDeleteHandler;
        private readonly NoteStatisticsService _noteStatisticsService;
        private readonly AuthorizationService _authorizationService;
        private readonly string _jwtSecret;
        private readonly CreateNoteHandler _createNoteHandler;

        public Function()
        {
            var dynamoDb = new AmazonDynamoDBClient();
            _noteRepository = new NoteRepository(dynamoDb);
            _atomRepository = new AtomRepository(dynamoDb);
            _userRepository = new UserRepository(dynamoDb);
            _commentRepository = new NoteCommentRepository(dynamoDb);
            _luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            _authorizationService = new AuthorizationService(_userRepository, _noteRepository);
            _jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-default-secret-key";

            // Initialize NoteService without AtomService dependency
            _noteService = new NoteService(
                _noteRepository,
                _luceneSearchService,
                _atomRepository,
                _commentRepository
            );
            _textExtractionService = new TextExtractionService();
            _batchSoftDeleteHandler = new BatchSoftDeleteHandler(_noteService);
            _noteStatisticsService = new NoteStatisticsService(dynamoDb, _atomRepository);

            // Initialize Title Generation Services
            var configuration = new ConfigurationBuilder()
                .SetBasePath(Directory.GetCurrentDirectory())
                .AddJsonFile("appsettings.json", optional: false, reloadOnChange: false)
                .AddEnvironmentVariables()
                .Build();

            var loggerFactory = LoggerFactory.Create(builder => builder.AddConsole());
            var enhancedTitleService = new EnhancedTitleGenerationService();
            var huggingFaceLogger = loggerFactory.CreateLogger<HuggingFaceTitleGenerationService>();
            var huggingFaceService = new HuggingFaceTitleGenerationService(configuration, huggingFaceLogger, enhancedTitleService);
            var hybridLogger = loggerFactory.CreateLogger<HybridTitleGenerationService>();
            var hybridTitleService = new HybridTitleGenerationService(enhancedTitleService, huggingFaceService, configuration, hybridLogger);

            // Initialize CreateNoteHandler with title generation service
            var httpClient = new HttpClient();
            _createNoteHandler = new CreateNoteHandler(_noteService, _textExtractionService, _authorizationService, hybridTitleService, httpClient, null, _jwtSecret);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;
                var s3Client = new AmazonS3Client();
                var commentUploadService = new CommentUploadService(s3Client);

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

                // Extract noteId from path for archive/restore/review-data operations
                string noteId = null;
                if (path.Contains("/archive") || path.Contains("/restore") || path.Contains("/review-data"))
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

                // Extract parentCommentId from path for thread fetch
                if (path.StartsWith("/notes/public/comments/") && path.EndsWith("/thread"))
                {
                    var pathParts = path.Split('/');
                    if (pathParts.Length >= 5)
                    {
                        var parentCommentId = pathParts[4];
                        context.Logger.LogInformation($"Extracted parentCommentId: {parentCommentId}");
                        if (request.PathParameters == null)
                            request.PathParameters = new Dictionary<string, string>();
                        request.PathParameters["parentCommentId"] = parentCommentId;
                    }
                }

                // Extract commentId from path for upload attachment
                if (path.StartsWith("/notes/public/comments/") && path.EndsWith("/attachments"))
                {
                    var pathParts = path.Split('/');
                    if (pathParts.Length >= 5)
                    {
                        var commentId = pathParts[4];
                        context.Logger.LogInformation($"Extracted commentId: {commentId}");
                        if (request.PathParameters == null)
                            request.PathParameters = new Dictionary<string, string>();
                        request.PathParameters["commentId"] = commentId;
                    }
                }

                // Extract publicId from path for all /notes/public/{publicId}/... endpoints
                if (path.StartsWith("/notes/public/"))
                {
                    var pathParts = path.Split('/');
                    // /notes/public/{publicId}/...
                    if (pathParts.Length >= 4)
                    {
                        var publicId = pathParts[3];
                        context.Logger.LogInformation($"Extracted publicId: {publicId}");
                        if (request.PathParameters == null)
                            request.PathParameters = new Dictionary<string, string>();
                        request.PathParameters["publicId"] = publicId;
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
                    "GET" when path.StartsWith("/notes/") && path.EndsWith("/statistics") && path.Split('/').Length == 4 => await new GetNoteStatisticsHandler(_noteStatisticsService).HandleAsync(request),
                    "GET" when path.EndsWith("/notes/statistics") => await new GetUserLearningStatisticsHandler(_noteService).HandleAsync(request),
                    "GET" when path.EndsWith("/notes/current-user") => await new GetCurrentUserHandler().HandleAsync(request),
                    "GET" when path.EndsWith("/notes/tags") => await new GetNoteTagsHandler(_noteService).HandleAsync(request),
                    "GET" when path.EndsWith("/tags") && path.Contains("/notes/") && !path.EndsWith("/notes/tags") => await new GetNoteTagsHandler(_noteService).GetTagByNoteId(request),
                    "PUT" when path.Contains("/archive") => await new ArchiveNoteHandler(_noteService, context).HandleAsync(request),
                    "PUT" when path.Contains("/restore") => await new RestoreNoteHandler(_noteService, context).HandleAsync(request),
                    "DELETE" when path.Contains("/review-data") => await new ClearNoteReviewDataHandler(_noteService, context).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/upload-image") => await new UploadImageHandler().Handle(request, context),
                    "POST" when path.EndsWith("/notes/extract-text-from-document") => await new ExtractTextFromDocumentHandler().Handle(request, context),
                    "POST" when path.EndsWith("/notes/export") => await new ExportNoteHandler().Handle(System.Text.Json.JsonSerializer.Deserialize<ExportNoteRequest>(request.Body), context),
                    "POST" when path.EndsWith("/notes/export-to-google-docs") => await new ExportToGoogleDocsHandler().Handle(System.Text.Json.JsonSerializer.Deserialize<ExportToGoogleDocsRequest>(request.Body), context),

                    // Share note
                    "POST" when path.EndsWith("/notes/share-note") => await new ShareNoteHandler(_noteService, context).HandleAsync(request),
                    // Add comment
                    "POST" when path.StartsWith("/notes/public/") && path.EndsWith("/comments") =>
                        await new CommentHandler(_noteService).AddComment(request),

                    // Get all comments
                    "GET" when path.StartsWith("/notes/public/") && path.EndsWith("/comments") =>
                        await new CommentHandler(_noteService).GetComments(
                            request.PathParameters["publicId"],
                            request.QueryStringParameters != null && request.QueryStringParameters.TryGetValue("atomId", out var atomId) ? atomId : null
                        ),

                    // Get single comment
                    "GET" when path.StartsWith("/notes/public/comments/") && !path.EndsWith("/thread") =>
                        await new CommentHandler(_noteService).GetCommentById(request.PathParameters["commentId"]),

                    // Mark as resolved
                    "PATCH" when path.StartsWith("/notes/public/comments/") && path.EndsWith("/resolve") =>
                        await new CommentHandler(_noteService).ResolveComment(request.PathParameters["commentId"], request),

                    // Re-open comment
                    "PATCH" when path.StartsWith("/notes/public/comments/") && path.EndsWith("/reopen") =>
                        await new CommentHandler(_noteService).ReopenComment(request.PathParameters["commentId"], request),

                    // Update comment
                    "PATCH" when path.StartsWith("/notes/public/comments/") =>
                        await new CommentHandler(_noteService).UpdateComment(request.PathParameters["commentId"], request),

                    // Delete comment
                    "DELETE" when path.StartsWith("/notes/public/comments/") =>
                        await new CommentHandler(_noteService).DeleteComment(request.PathParameters["commentId"], request),

                    // Get thread (replies) for a comment
                    "GET" when path.StartsWith("/notes/public/comments/") && path.EndsWith("/thread") =>
                        await new CommentHandler(_noteService).GetThreadByParentId(request.PathParameters["parentCommentId"]),

                    // Access public note (must be last of all /notes/public/ cases)
                    "GET" when path.StartsWith("/notes/public/") =>
                        await new GetPublicNoteHandler(_noteService, context).HandleAsync(request),

                    // Upload attachment to comment (must be above general /notes/public/comments/ and /notes/public/ routes)
                    "POST" when path.StartsWith("/notes/public/comments/") && path.EndsWith("/attachments") =>
                        await new UploadCommentHandler(commentUploadService).GenerateUploadUrl(request, context),

                    // Trash bin endpoints
                    "POST" when path.EndsWith("/notes/soft-delete") => await new SoftDeleteNoteHandler(_noteService).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/restore-from-trash") => await new RestoreNoteFromTrashHandler(_noteService).HandleAsync(request),
                    "POST" when path.EndsWith("/notes/trash") => await new GetTrashNotesHandler(_noteService).HandleAsync(request),
                    "DELETE" when path.EndsWith("/notes/trash") => await new EmptyTrashHandler(_noteService).HandleAsync(request),
                    "DELETE" when path.EndsWith("/notes/permanent-delete") => await new PermanentlyDeleteNoteHandler(_noteService).HandleAsync(request),

                    // Batch soft delete
                    "POST" when path.EndsWith("/notes/batch-soft-delete") => await _batchSoftDeleteHandler.HandleAsync(request),

                    // Authorization endpoints
                    "POST" when path.EndsWith("/notes/authorization/check-create") => await new AuthorizationHandler(_authorizationService, _userRepository, _noteRepository, context, _jwtSecret).CheckCreatePermissionAsync(request),
                    "POST" when path.EndsWith("/notes/authorization/limits") => await new AuthorizationHandler(_authorizationService, _userRepository, _noteRepository, context, _jwtSecret).GetUserLimitsAsync(request),

                    // General patterns last
                    "POST" when path.EndsWith("/notes") => await _createNoteHandler.HandleAsync(request, context),
                    "GET" when path.Contains("/notes/") => await new GetNoteByIdHandler(_noteService).HandleAsync(request),
                    "PUT" when path.Contains("/notes/") => await new UpdateNoteHandler(_noteService, context).HandleAsync(request),
                    "DELETE" when path.Contains("/notes/") => await new DeleteNoteHandler(_noteService).HandleAsync(request),

                    // Fixed: Make this async and await the Task.FromResult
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