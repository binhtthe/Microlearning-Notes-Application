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
                // Get all notes for the user
                var notes = await _noteService.GetAllNotesAsync(userId);

                // Index each note
                foreach (var note in notes)
                {
                    await _luceneSearchService.IndexNoteAsync(note);
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = true,
                        Message = $"Successfully reindexed {notes.Count} notes"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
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