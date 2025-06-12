using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Models;
using NoteManagementFunction.Services;
using Common.Helpers;

namespace NoteManagementFunction.Handlers
{
    public class ReindexNotesHandler
    {
        private readonly NoteService _noteService;
        private readonly LuceneSearchService _luceneSearchService;

        public ReindexNotesHandler(NoteService noteService, LuceneSearchService luceneSearchService)
        {
            _noteService = noteService;
            _luceneSearchService = luceneSearchService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            try
            {
                Console.WriteLine($"Starting reindex for user: {userId}");

                // Get all notes for the user
                var notes = await _noteService.GetAllNotesAsync(userId);
                Console.WriteLine($"Found {notes.Count} notes for user {userId}");

                if (notes.Count == 0)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = true,
                            Message = $"No notes found for user {userId}"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Index each note
                foreach (var note in notes)
                {
                    Console.WriteLine($"Indexing note: {note.NoteId} - {note.Title}");
                    await _luceneSearchService.IndexNoteAsync(note);
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = true,
                        Message = $"Successfully reindexed {notes.Count} notes for user {userId}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error during reindex: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = $"Error reindexing notes: {ex.Message}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 