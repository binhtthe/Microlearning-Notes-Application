using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using Newtonsoft.Json;
using Common.Repositories;
using Common.Helpers;
using NoteManagementFunction.Services;
using NoteManagementFunction.Handlers;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

//test
//test
namespace NoteManagementFunction
{
    public class Function
    {
        private readonly INoteRepository _noteRepository;
        private readonly NoteService _noteService;
        private readonly LuceneSearchService _luceneSearchService;

        public Function()
        {
            var dynamoDb = new AmazonDynamoDBClient();
            _noteRepository = new NoteRepository(dynamoDb);
            _luceneSearchService = new LuceneSearchService("/tmp/lucene-index");
            _noteService = new NoteService(_noteRepository, _luceneSearchService);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;
                var userId = GetUserIdFromClaims(request);

                context.Logger.LogInformation($"Processing request: {method} {path}");

                // Extract noteId from path for archive/restore operations
                string noteId = null;
                if (path.Contains("/archive") || path.Contains("/restore"))
                {
                    var pathParts = path.Split('/');
                    if (pathParts.Length >= 3)
                    {
                        noteId = pathParts[2];
                        context.Logger.LogInformation($"Extracted noteId: {noteId}");
                    }
                }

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

                var response = method switch
                {
                    "POST" when path.EndsWith("/notes") => await new CreateNoteHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes") => await new GetNotesHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.Contains("/notes/") && !path.EndsWith("/search") && !path.EndsWith("/tags") => await new GetNoteByIdHandler(_noteService).HandleAsync(request, userId),
                    "PUT" when path.Contains("/notes/") && !path.Contains("/archive") && !path.Contains("/restore") => await new UpdateNoteHandler(_noteService, context).HandleAsync(request, userId),
                    "DELETE" when path.Contains("/notes/") => await new DeleteNoteHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes/search") => await new SearchNotesHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes/fulltext-search") => await new FullTextSearchNotesHandler(_luceneSearchService, _noteService).HandleAsync(request, userId),
                    "POST" when path.EndsWith("/notes/reindex") => await new ReindexNotesHandler(_noteService, _luceneSearchService).HandleAsync(request, userId),
                    "PUT" when path.Contains("/archive") => await new ArchiveNoteHandler(_noteService, context).HandleAsync(request, userId),
                    "PUT" when path.Contains("/restore") => await new RestoreNoteHandler(_noteService, context).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes/tags") => await new GetNoteTagsHandler(_noteService).HandleAsync(request, userId),
                    _ => new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonConvert.SerializeObject(new { message = "Endpoint not found" }),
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
                    Body = JsonConvert.SerializeObject(new { message = "Internal server error", error = ex.Message }),
                    Headers = GetCorsHeaders()
                };
            }
        }

        private string GetUserIdFromClaims(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Check for userId in query parameters first (for testing)
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                {
                    var userId = request.QueryStringParameters["userId"];
                    Console.WriteLine($"Using userId from query parameters: {userId}");
                    return userId;
                }

                // Check for Authorization header with Bearer token
                if (request.Headers?.ContainsKey("authorization") == true)
                {
                    var authHeader = request.Headers["authorization"];
                    if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                    {
                        var token = authHeader.Substring(7); // Remove "Bearer " prefix
                        var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";
                        
                        var principal = JwtHelper.ValidateToken(token, jwtSecret);
                        if (principal != null)
                        {
                            // Try to get user ID from different claim types
                            var userIdClaim = principal.Claims.FirstOrDefault(c => 
                                c.Type == "sub" || 
                                c.Type == System.Security.Claims.ClaimTypes.NameIdentifier ||
                                c.Type == "userId");
                            
                            if (userIdClaim != null && !string.IsNullOrEmpty(userIdClaim.Value))
                            {
                                Console.WriteLine($"Using userId from JWT claims: {userIdClaim.Value}");
                                return userIdClaim.Value;
                            }
                        }
                    }
                }

                // Check for custom user header (fallback)
                if (request.Headers?.ContainsKey("x-user-id") == true)
                {
                    var userId = request.Headers["x-user-id"];
                    Console.WriteLine($"Using userId from x-user-id header: {userId}");
                    return userId;
                }

                // Default fallback for development/testing - use dynamic userId
                var fallbackUserId = $"dev-user-{DateTime.UtcNow.Ticks % 100000}";
                Console.WriteLine($"No authentication found, using fallback: {fallbackUserId}");
                return fallbackUserId;
            }
            catch (Exception ex)
            {
                // Log the error but don't throw - use fallback
                Console.WriteLine($"Error extracting user ID from JWT: {ex.Message}");
                var fallbackUserId = $"dev-user-{DateTime.UtcNow.Ticks % 100000}";
                Console.WriteLine($"Using fallback userId: {fallbackUserId}");
                return fallbackUserId;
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