using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Security.Claims;

namespace NoteManagementFunction.Handlers
{
    public class DebugUserNotesHandler
    {
        private readonly NoteService _noteService;

        public DebugUserNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string primaryUserId)
        {
            Console.WriteLine($"[DEBUG] DebugUserNotesHandler - Primary userId: {primaryUserId}");
            
            var jwtClaims = ExtractAllJwtClaims(request);
            var userIdCandidates = new List<string> { primaryUserId };
            
            // Extract all possible user IDs from JWT
            if (jwtClaims.ContainsKey("sub") && !string.IsNullOrEmpty(jwtClaims["sub"]))
                userIdCandidates.Add(jwtClaims["sub"]);
            if (jwtClaims.ContainsKey("nameid") && !string.IsNullOrEmpty(jwtClaims["nameid"]))
                userIdCandidates.Add(jwtClaims["nameid"]);
            if (jwtClaims.ContainsKey("Email") && !string.IsNullOrEmpty(jwtClaims["Email"]))
                userIdCandidates.Add(jwtClaims["Email"]);
            if (jwtClaims.ContainsKey("email") && !string.IsNullOrEmpty(jwtClaims["email"]))
                userIdCandidates.Add(jwtClaims["email"]);
            if (jwtClaims.ContainsKey("userId") && !string.IsNullOrEmpty(jwtClaims["userId"]))
                userIdCandidates.Add(jwtClaims["userId"]);
            
            // Remove duplicates
            userIdCandidates = userIdCandidates.Distinct().ToList();
            
            var results = new List<object>();
            
            foreach (var userId in userIdCandidates)
            {
                try
                {
                    Console.WriteLine($"[DEBUG] Checking notes for user ID: {userId}");
                    var getRequest = new Common.Requests.GetNotesRequest { Page = 1, PageSize = 10, IncludeArchived = true };
                    var notes = await _noteService.GetNotesAsync(getRequest, userId);
                    
                    results.Add(new
                    {
                        UserId = userId,
                        NotesFound = notes.TotalCount,
                        Success = true,
                        FirstNoteTitle = notes.Notes.FirstOrDefault()?.Title ?? "No notes"
                    });
                    
                    Console.WriteLine($"[DEBUG] User ID {userId}: Found {notes.TotalCount} notes");
                }
                catch (Exception ex)
                {
                    results.Add(new
                    {
                        UserId = userId,
                        NotesFound = 0,
                        Success = false,
                        Error = ex.Message
                    });
                    
                    Console.WriteLine($"[DEBUG] User ID {userId}: Error - {ex.Message}");
                }
            }

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new
                    {
                        PrimaryUserId = primaryUserId,
                        JwtClaims = jwtClaims,
                        UserIdCandidates = userIdCandidates,
                        Results = results,
                        Timestamp = DateTime.UtcNow
                    },
                    Message = "Debug user notes query completed"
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