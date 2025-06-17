using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class RestoreNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly ILambdaLogger _logger;

        public RestoreNoteHandler(NoteService noteService, ILambdaContext context)
        {
            _noteService = noteService;
            _logger = context.Logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            _logger.LogInformation($"Request path: {request.RequestContext.Http.Path}");
            _logger.LogInformation($"Request body: {request.Body}");

            // Extract noteId from path
            var noteId = ExtractNoteIdFromPath(request.RequestContext.Http.Path);
            
            if (string.IsNullOrEmpty(noteId))
            {
                _logger.LogError("Missing noteId in path");
                return BadRequest("Note ID is required in path");
            }

            _logger.LogInformation($"Extracted noteId from path: {noteId}");

            if (!Guid.TryParse(noteId, out _))
            {
                _logger.LogError("Invalid noteId format");
                return BadRequest("Invalid noteId format");
            }

            // First, verify the note exists
            var existingNote = await _noteService.GetNoteByIdAsync(noteId);
            if (existingNote == null)
            {
                _logger.LogError($"Note not found - NoteId: {noteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Note not found or you don't have permission to access it",
                        Error = $"No note found with ID: {noteId}"
                    }),
                    Headers = GetCorsHeaders()
                };
            }

            _logger.LogInformation($"Found note: {existingNote.Title}, Current IsArchived: {existingNote.IsArchived}");

            // Check if the note is already restored (not archived)
            if (!existingNote.IsArchived)
            {
                _logger.LogInformation("Note is already restored - no update needed");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = true,
                        Data = new
                        {
                            NoteId = noteId,
                            IsArchived = existingNote.IsArchived,
                            Message = "Note is already restored"
                        },
                        Message = "Note is already restored"
                    }),
                    Headers = GetCorsHeaders()
                };
            }

            var restored = await _noteService.ArchiveNoteAsync(noteId, false);

            if (!restored)
            {
                _logger.LogError($"Failed to restore note - NoteId: {noteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Failed to restore note",
                        Error = "Database update operation failed"
                    }),
                    Headers = GetCorsHeaders()
                };
            }

            // Verify the update was successful
            var updatedNote = await _noteService.GetNoteByIdAsync(noteId);
            _logger.LogInformation($"After update - IsArchived: {updatedNote?.IsArchived}");

            _logger.LogInformation($"Note restored successfully - NoteId: {noteId}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new
                    {
                        NoteId = noteId,
                        IsArchived = updatedNote?.IsArchived,
                        Message = "Note restored successfully"
                    },
                    Message = "Note restored successfully"
                }),
                Headers = GetCorsHeaders()
            };
        }

        private APIGatewayHttpApiV2ProxyResponse BadRequest(string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 400,
                Body = JsonHelper.Serialize(new { message }),
                Headers = GetCorsHeaders()
            };
        }

        private string ExtractNoteIdFromPath(string path)
        {
            // Extract noteId from path like "/notes/{noteId}/restore"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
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

        private static Dictionary<string, string> GetCorsHeaders()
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