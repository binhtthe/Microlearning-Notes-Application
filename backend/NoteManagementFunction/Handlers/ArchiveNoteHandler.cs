using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Newtonsoft.Json;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services;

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

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            _logger.LogInformation($"Request path: {request.RequestContext.Http.Path}");
            _logger.LogInformation($"Request body: {request.Body}");
            _logger.LogInformation($"UserId from JWT: {userId}");

            // Extract noteId from path parameters
            if (!request.PathParameters.TryGetValue("noteId", out string noteId) || string.IsNullOrEmpty(noteId))
            {
                _logger.LogError("Missing noteId in path parameters");
                return BadRequest("Missing noteId in path");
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
                requestBody = JsonConvert.DeserializeObject<ArchiveNoteRequest>(request.Body);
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

            // First, verify the note exists and belongs to the user
            var existingNote = await _noteService.GetNoteByIdAsync(noteId, userId);
            if (existingNote == null)
            {
                _logger.LogError($"Note not found - NoteId: {noteId}, UserId: {userId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Note not found or you don't have permission to access it",
                        Error = $"No note found with ID: {noteId} for user: {userId}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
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
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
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
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            var archived = await _noteService.ArchiveNoteAsync(noteId, userId, requestBody.Archive);

            if (!archived)
            {
                _logger.LogError($"Failed to archive note - NoteId: {noteId}, UserId: {userId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Failed to update note archive status",
                        Error = "Database update operation failed"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Verify the update was successful
            var updatedNote = await _noteService.GetNoteByIdAsync(noteId, userId);
            _logger.LogInformation($"After update - IsArchived: {updatedNote?.IsArchived}");

            _logger.LogInformation($"Note archived successfully - NoteId: {noteId}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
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
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        private APIGatewayHttpApiV2ProxyResponse BadRequest(string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 400,
                Body = JsonConvert.SerializeObject(new { message }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}