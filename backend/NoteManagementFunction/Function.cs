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
using Newtonsoft.Json;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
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
        private AudioProcessingHandler _audioProcessingHandler;

        public Function()
        {
            var dynamoDb = new AmazonDynamoDBClient();
            _noteRepository = new NoteRepository(dynamoDb);
            _atomRepository = new AtomRepository(dynamoDb);
            _userRepository = new UserRepository(dynamoDb);
            _luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            _noteService = new NoteService(_noteRepository, _luceneSearchService);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"Processing request: {method} {path}");

                // Initialize AudioProcessingHandler with context
                _audioProcessingHandler = new AudioProcessingHandler(context);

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

                // Handle test endpoints that use userId directly
                if ((method == "GET" && path.EndsWith("/notes/fulltext-search")) ||
                    (method == "POST" && path.EndsWith("/notes/reindex")))
                {
                    string testUserId = null;
                    
                    // Check query parameters
                    if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                    {
                        testUserId = request.QueryStringParameters["userId"];
                    }
                    // Check headers
                    else if (request.Headers != null && request.Headers.ContainsKey("x-user-id"))
                    {
                        testUserId = request.Headers["x-user-id"];
                    }
                    // Check request body for both GET and POST requests
                    else if (!string.IsNullOrEmpty(request.Body))
                    {
                        try
                        {
                            dynamic body = JsonConvert.DeserializeObject(request.Body);
                            if (body != null && body.userId != null)
                            {
                                testUserId = body.userId.ToString();
                            }
                        }
                        catch (Exception ex)
                        {
                            context.Logger.LogError($"Error parsing request body: {ex.Message}");
                        }
                    }

                    if (!string.IsNullOrEmpty(testUserId))
                    {
                        APIGatewayHttpApiV2ProxyResponse testResponse;
                        
                        if (method == "GET" && path.EndsWith("/notes/fulltext-search"))
                        {
                            // For fulltext search, also get other parameters from body
                            string query = null;
                            int page = 1;
                            int pageSize = 20;
                            bool includeArchived = false;

                            try
                            {
                                dynamic body = JsonConvert.DeserializeObject(request.Body);
                                if (body != null)
                                {
                                    if (body.query != null) query = body.query.ToString();
                                    if (body.page != null) page = (int)body.page;
                                    if (body.pageSize != null) pageSize = (int)body.pageSize;
                                    if (body.includeArchived != null) includeArchived = (bool)body.includeArchived;
                                }
                            }
                            catch (Exception ex)
                            {
                                context.Logger.LogError($"Error parsing search parameters: {ex.Message}");
                            }

                            // Add parameters to request for the handler
                            if (request.QueryStringParameters == null)
                                request.QueryStringParameters = new Dictionary<string, string>();
                            
                            request.QueryStringParameters["query"] = query ?? "";
                            request.QueryStringParameters["page"] = page.ToString();
                            request.QueryStringParameters["pageSize"] = pageSize.ToString();
                            request.QueryStringParameters["includeArchived"] = includeArchived.ToString();

                            testResponse = await new FullTextSearchNotesHandler(_luceneSearchService, _noteService).HandleAsync(request, testUserId);
                        }
                        else
                        {
                            testResponse = await new ReindexNotesHandler(_noteService, _luceneSearchService).HandleAsync(request, testUserId);
                        }

                        // Add CORS headers
                        if (testResponse.Headers == null)
                            testResponse.Headers = new Dictionary<string, string>();
                        foreach (var header in GetCorsHeaders())
                        {
                            testResponse.Headers[header.Key] = header.Value;
                        }
                        return testResponse;
                    }
                    else
                    {
                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 400,
                            Body = JsonConvert.SerializeObject(new { 
                                message = "userId is required for test endpoints",
                                details = "Please provide userId in query parameters, x-user-id header, or request body",
                                receivedBody = request.Body
                            }),
                            Headers = GetCorsHeaders()
                        };
                    }
                }

                // Handle audio processing endpoints
                if (path.EndsWith("/notes/audio/presigned-url") && method == "POST")
                {
                    return await _audioProcessingHandler.HandlePresignedUrlRequest(request);
                }
                else if (path.EndsWith("/notes/audio/convert") && method == "POST")
                {
                    return await _audioProcessingHandler.HandleConvertRequest(request);
                }

                // For all other endpoints, require JWT authentication
                var userId = GetUserIdFromClaims(request);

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
                    }
                }

                var response = method switch
                {
                    // Specific endpoint patterns first (most specific to least specific)
                    "GET" when path.EndsWith("/notes/search") => await new SearchNotesHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes/statistics") => await new GetUserLearningStatisticsHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes/current-user") => await new GetCurrentUserHandler().HandleAsync(request, userId),
                    "GET" when path.EndsWith("/tags") && path.Contains("/notes/") => await new GetNoteTagsHandler(_noteService).GetTagByNoteId(request, userId),
                    "GET" when path.EndsWith("/notes/tags") => await new GetNoteTagsHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.EndsWith("/notes/by-user") => await new GetUserNotesHandler(_noteService, _atomRepository).HandleAsync(request, userId),
                    "PUT" when path.Contains("/archive") => await new ArchiveNoteHandler(_noteService, context).HandleAsync(request, userId),
                    "PUT" when path.Contains("/restore") => await new RestoreNoteHandler(_noteService, context).HandleAsync(request, userId),

                    // General patterns last
                    "POST" when path.EndsWith("/notes") => await new CreateNoteHandler(_noteService).HandleAsync(request, userId),
                    "GET" when path.Contains("/notes/") => await new GetNoteByIdHandler(_noteService).HandleAsync(request, userId),
                    "PUT" when path.Contains("/notes/") => await new UpdateNoteHandler(_noteService, context).HandleAsync(request, userId),
                    "DELETE" when path.Contains("/notes/") => await new DeleteNoteHandler(_noteService).HandleAsync(request, userId),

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
                Console.WriteLine($"[DEBUG] Extracting user ID from request");
                Console.WriteLine($"[DEBUG] Available headers: {string.Join(", ", request.Headers?.Keys ?? new string[0])}");

                // Remove query parameter fallback - only use JWT authentication

                // Check for Authorization header with Bearer token
                if (request.Headers?.ContainsKey("authorization") == true)
                {
                    var authHeader = request.Headers["authorization"];
                    Console.WriteLine($"[DEBUG] Found authorization header: {authHeader.Substring(0, Math.Min(20, authHeader.Length))}...");

                    if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                    {
                        var token = authHeader.Substring(7); // Remove "Bearer " prefix
                        var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";

                        Console.WriteLine($"[DEBUG] Attempting to validate JWT token");
                        var principal = JwtHelper.ValidateToken(token, jwtSecret);
                        if (principal != null)
                        {
                            Console.WriteLine($"[DEBUG] JWT validation successful, extracting claims");
                            Console.WriteLine($"[DEBUG] Available claims: {string.Join(", ", principal.Claims.Select(c => c.Type))}");

                            // Log all claim values for debugging
                            foreach (var claim in principal.Claims)
                            {
                                Console.WriteLine($"[DEBUG] Claim '{claim.Type}': {claim.Value}");
                            }

                            // Try multiple claim types in order of preference (userId first since that's what we generate)
                            var possibleUserIdClaims = new[]
                            {
                                "userId",           // This is what JwtHelper.GenerateToken() creates
                                "sub",              // Standard JWT subject claim
                                System.Security.Claims.ClaimTypes.NameIdentifier, // Also generated by JwtHelper
                                "nameid",
                                "user_id",
                                "id",
                                "Email",
                                "email",
                                System.Security.Claims.ClaimTypes.Email,
                                "username",
                                "cognito_username"
                            };

                            foreach (var claimType in possibleUserIdClaims)
                            {
                                var claim = principal.Claims.FirstOrDefault(c => c.Type == claimType);
                                if (claim != null && !string.IsNullOrEmpty(claim.Value))
                                {
                                    Console.WriteLine($"[DEBUG] Using user ID from claim '{claimType}': {claim.Value}");
                                    return claim.Value;
                                }
                            }

                            Console.WriteLine($"[DEBUG] No valid user ID claim found in JWT");
                        }
                        else
                        {
                            Console.WriteLine($"[DEBUG] JWT validation failed");
                        }
                    }
                }

                // No valid authentication found - throw error
                Console.WriteLine($"[ERROR] No valid JWT token found in Authorization header");
                throw new UnauthorizedAccessException("Authentication required. Please provide a valid JWT token in the Authorization header.");
            }
            catch (Exception ex)
            {
                // Log the error and throw - no fallback allowed
                Console.WriteLine($"[ERROR] Error extracting user ID from JWT: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw new UnauthorizedAccessException($"Authentication failed: {ex.Message}");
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