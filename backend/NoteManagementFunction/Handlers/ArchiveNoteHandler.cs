using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services;
//test
namespace NoteManagementFunction.Handlers
{
    public class ArchiveNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly ILambdaLogger _logger;

        public ArchiveNoteHandler(NoteService noteService, ILambdaContext context)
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

            // Parse request body for the 'archive' flag only
            ArchiveNoteRequest requestBody;
            try
            {
                requestBody = JsonHelper.Deserialize<ArchiveNoteRequest>(request.Body);
            }
            catch (Exception ex)
            {
                _logger.LogError($"Invalid JSON: {ex.Message}");
                return BadRequest("Invalid JSON body");
            }

            if (requestBody == null)
            {
                _logger.LogError("Request body is null");
                return BadRequest("Request body is null");
            }

            _logger.LogInformation($"Archive flag from request: {requestBody.Archive}");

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

            // Check if the note is already in the desired state
            if (existingNote.IsArchived == requestBody.Archive)
            {
                var statusMessage = requestBody.Archive ? "already archived" : "already restored";
                _logger.LogInformation($"Note is {statusMessage} - no update needed");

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
                            Message = $"Note is {statusMessage}"
                        },
                        Message = $"Note is {statusMessage}"
                    }),
                    Headers = GetCorsHeaders()
                };
            }

            var archived = await _noteService.ArchiveNoteAsync(noteId, requestBody.Archive);

            if (!archived)
            {
                _logger.LogError($"Failed to archive note - NoteId: {noteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Failed to update note archive status",
                        Error = "Database update operation failed"
                    }),
                    Headers = GetCorsHeaders()
                };
            }

            // Verify the update was successful
            var updatedNote = await _noteService.GetNoteByIdAsync(noteId);
            _logger.LogInformation($"After update - IsArchived: {updatedNote?.IsArchived}");

            _logger.LogInformation($"Note archived successfully - NoteId: {noteId}");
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
                        Message = requestBody.Archive ? "Note archived successfully" : "Note restored successfully"
                    },
                    Message = requestBody.Archive ? "Note archived successfully" : "Note restored successfully"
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
            // Extract noteId from path like "/notes/{noteId}/archive"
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