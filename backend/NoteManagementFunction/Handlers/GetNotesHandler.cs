using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Requests;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Security.Claims;

namespace NoteManagementFunction.Handlers
{
    public class GetNotesHandler
    {
        private readonly NoteService _noteService;

        public GetNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] GetNotesHandler received userId: {userId}");
            Console.WriteLine($"[DEBUG] Request path: {request.RequestContext.Http.Path}");
            Console.WriteLine($"[DEBUG] Request method: {request.RequestContext.Http.Method}");
            Console.WriteLine($"[DEBUG] Query parameters: {JsonHelper.Serialize(request.QueryStringParameters)}");
            
            // Debug: Extract and test all possible user IDs from JWT
            var jwtClaims = ExtractAllJwtClaims(request);
            Console.WriteLine($"[DEBUG] All JWT claims: {JsonHelper.Serialize(jwtClaims)}");
            
            var userIdCandidates = new List<string> { userId };
            if (jwtClaims.ContainsKey("sub") && !string.IsNullOrEmpty(jwtClaims["sub"]))
                userIdCandidates.Add(jwtClaims["sub"]);
            if (jwtClaims.ContainsKey("nameid") && !string.IsNullOrEmpty(jwtClaims["nameid"]))
                userIdCandidates.Add(jwtClaims["nameid"]);
            if (jwtClaims.ContainsKey("Email") && !string.IsNullOrEmpty(jwtClaims["Email"]))
                userIdCandidates.Add(jwtClaims["Email"]);
            if (jwtClaims.ContainsKey("email") && !string.IsNullOrEmpty(jwtClaims["email"]))
                userIdCandidates.Add(jwtClaims["email"]);
                
            userIdCandidates = userIdCandidates.Distinct().ToList();
            Console.WriteLine($"[DEBUG] Testing user ID candidates: {JsonHelper.Serialize(userIdCandidates)}");
            
            foreach (var testUserId in userIdCandidates)
            {
                try
                {
                    var testRequest = new GetNotesRequest { Page = 1, PageSize = 1, IncludeArchived = true };
                    var testNotes = await _noteService.GetNotesAsync(testRequest, testUserId);
                    Console.WriteLine($"[DEBUG] User ID '{testUserId}': Found {testNotes.TotalCount} notes");
                    if (testNotes.TotalCount > 0)
                    {
                        Console.WriteLine($"[DEBUG] *** USER ID WITH NOTES FOUND: {testUserId} ***");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[DEBUG] User ID '{testUserId}': Error - {ex.Message}");
                }
            }
            
            var getRequest = new GetNotesRequest();

            // Parse query parameters
            if (request.QueryStringParameters != null)
            {
                if (request.QueryStringParameters.ContainsKey("includeArchived"))
                {
                    if (bool.TryParse(request.QueryStringParameters["includeArchived"], out var includeArchived))
                    {
                        getRequest.IncludeArchived = includeArchived;
                    }
                }

                if (request.QueryStringParameters.ContainsKey("page"))
                {
                    if (int.TryParse(request.QueryStringParameters["page"], out var page))
                    {
                        getRequest.Page = page;
                    }
                    else
                    {
                        getRequest.Page = 1; // Default page if parsing fails
                    }
                }

                if (request.QueryStringParameters.ContainsKey("pageSize"))
                {
                    if (int.TryParse(request.QueryStringParameters["pageSize"], out var pageSize))
                    {
                        getRequest.PageSize = pageSize;
                    }
                    else
                    {
                        getRequest.PageSize = 20; // Default page size if parsing fails
                    }
                }

                if (request.QueryStringParameters.ContainsKey("sortBy"))
                    getRequest.SortBy = request.QueryStringParameters["sortBy"];

                if (request.QueryStringParameters.ContainsKey("sortOrder"))
                    getRequest.SortOrder = request.QueryStringParameters["sortOrder"];

                if (request.QueryStringParameters.ContainsKey("tag"))
                    getRequest.Tag = request.QueryStringParameters["tag"];
            }

            var notes = await _noteService.GetNotesAsync(getRequest, userId);
            
            Console.WriteLine($"[DEBUG] Retrieved {notes.Notes.Count} notes for user {userId}");
            Console.WriteLine($"[DEBUG] Total count: {notes.TotalCount}, Page: {notes.Page}, PageSize: {notes.PageSize}");
            
            if (notes.Notes.Count > 0)
            {
                Console.WriteLine($"[DEBUG] First note: {notes.Notes[0].Title} (ID: {notes.Notes[0].NoteId})");
            }

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<NoteListResponse>
                {
                    Success = true,
                    Data = notes,
                    Message = "Notes retrieved successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        private Dictionary<string, string> ExtractAllJwtClaims(APIGatewayHttpApiV2ProxyRequest request)
        {
            var claims = new Dictionary<string, string>();
            
            try
            {
                if (request.Headers?.ContainsKey("authorization") == true)
                {
                    var authHeader = request.Headers["authorization"];
                    if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                    {
                        var token = authHeader.Substring(7);
                        var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";
                        
                        var principal = JwtHelper.ValidateToken(token, jwtSecret);
                        if (principal != null)
                        {
                            foreach (var claim in principal.Claims)
                            {
                                claims[claim.Type] = claim.Value;
                            }
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                claims["error"] = ex.Message;
            }
            
            return claims;
        }
    }
}