using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Responses;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class BatchSoftDeleteHandler
    {
        private readonly NoteService _noteService;

        public BatchSoftDeleteHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            // Extract noteId from path
            var noteId = ExtractNoteIdFromPath(request.RequestContext.Http.Path);
            if (string.IsNullOrEmpty(noteId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { message = "Note ID is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Get user ID from request header
            var userId = request.Headers.ContainsKey("x-user-id") ? request.Headers["x-user-id"] : null;
            if (string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 401,
                    Body = JsonHelper.Serialize(new { message = "User ID is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Get selected atom IDs from request body if provided
            List<string> selectedAtomIds = new List<string>();
            if (!string.IsNullOrEmpty(request.Body))
            {
                try
                {
                    var requestBody = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(request.Body);
                    if (requestBody.ContainsKey("atomIds"))
                    {
                        selectedAtomIds = JsonSerializer.Deserialize<List<string>>(requestBody["atomIds"].GetRawText());
                    }
                }
                catch
                {
                    // If body parsing fails, continue with empty atom list
                }
            }

            var result = await _noteService.BatchSoftDeleteAsync(noteId, userId, selectedAtomIds);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = result.StatusCode,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = result.Success,
                    Message = result.Message,
                    Data = null
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        private string ExtractNoteIdFromPath(string path)
        {
            var segments = path.Split('/');
            var noteIndex = -1;
            
            for (int i = 0; i < segments.Length; i++)
            {
                if (segments[i] == "notes" && i + 1 < segments.Length)
                {
                    noteIndex = i + 1;
                    break;
                }
            }

            return noteIndex >= 0 && noteIndex < segments.Length ? segments[noteIndex] : null;
        }
    }
} 