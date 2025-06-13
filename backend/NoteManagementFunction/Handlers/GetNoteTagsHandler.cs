using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class GetNoteTagsHandler
    {
        private readonly NoteService _noteService;

        public GetNoteTagsHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        /// <summary>
        /// Get tags for a specific note by noteId from the URL path
        /// Expected URL format: /notes/{noteId}/tags
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetTagByNoteId(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            // Extract noteId from the URL path
            var noteId = ExtractNoteIdFromPath(request.RequestContext.Http.Path);

            if (string.IsNullOrEmpty(noteId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Note ID is required in the URL path",
                        Error = "Invalid URL format. Expected: /notes/{noteId}/tags"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Get the note by ID
            var note = await _noteService.GetNoteByIdAsync(noteId, userId);

            if (note == null)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Note not found",
                        Error = $"No note found with ID: {noteId}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Return the tags for this specific note
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new
                    {
                        NoteId = note.NoteId,
                        Title = note.Title,
                        Tags = note.Tags,
                        TagCount = note.Tags.Count
                    },
                    Message = $"Tags retrieved successfully for note: {note.Title}"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        /// <summary>
        /// Get all tags for the user (original functionality)
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            var tags = await _noteService.GetAllTagsAsync(userId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<List<string>>
                {
                    Success = true,
                    Data = tags,
                    Message = "All user tags retrieved successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        /// <summary>
        /// Extract noteId from URL path like /notes/{noteId}/tags
        /// </summary>
        private string ExtractNoteIdFromPath(string path)
        {
            if (string.IsNullOrEmpty(path))
                return null;

            // Expected format: /notes/{noteId}/tags
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

            // Should have at least 3 segments: ["notes", "{noteId}", "tags"]
            if (segments.Length >= 3 && segments[0] == "notes" && segments[2] == "tags")
            {
                return segments[1]; // Return the noteId
            }

            return null;
        }
    }
}
