using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class GetAllNotesHandler
    {
        private readonly NoteService _noteService;

        public GetAllNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetAllNotesHandler - Getting all notes from database");
                
                // Get notes for all known users in the database
                var allUserIds = new[] 
                { 
                    "dev-user-89705", 
                    "dev-user-678", 
                    "0e1fafdb-df80-4795-8d58-71b0fe917da3", 
                    "07ffc575-70f4-4eba-8ac9-8480f9d1bff6", 
                    "beb5c062-79bc-473e-9568-499735948688" 
                };
                
                var allNotes = new List<NoteResponse>();
                var userResults = new List<object>();
                
                foreach (var userId in allUserIds)
                {
                    try
                    {
                        var getRequest = new Common.Requests.GetNotesRequest 
                        { 
                            Page = 1, 
                            PageSize = 100, // Get more notes per user
                            IncludeArchived = true 
                        };
                        
                        var userNotes = await _noteService.GetNotesAsync(getRequest, userId);
                        allNotes.AddRange(userNotes.Notes);
                        
                        userResults.Add(new
                        {
                            UserId = userId,
                            NotesCount = userNotes.TotalCount,
                            Success = true
                        });
                        
                        Console.WriteLine($"[DEBUG] Found {userNotes.TotalCount} notes for user {userId}");
                    }
                    catch (Exception ex)
                    {
                        userResults.Add(new
                        {
                            UserId = userId,
                            NotesCount = 0,
                            Success = false,
                            Error = ex.Message
                        });
                        
                        Console.WriteLine($"[DEBUG] Error getting notes for user {userId}: {ex.Message}");
                    }
                }
                
                Console.WriteLine($"[DEBUG] Total notes found across all users: {allNotes.Count}");
                
                var response = new
                {
                    TotalNotes = allNotes.Count,
                    Notes = allNotes,
                    UserResults = userResults,
                    Message = $"Retrieved {allNotes.Count} notes from {allUserIds.Length} users",
                    Timestamp = DateTime.UtcNow
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = true,
                        Data = response,
                        Message = $"All notes retrieved successfully (found {allNotes.Count} total notes)"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetAllNotesHandler error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Internal server error",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
