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

            // Extract noteId from path parameters
            if (!request.PathParameters.TryGetValue("noteId", out string noteId) || string.IsNullOrEmpty(noteId))
            {
                _logger.LogError("Missing noteId in path parameters");
                return BadRequest("Missing noteId in path");
            }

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

            var archived = await _noteService.ArchiveNoteAsync(noteId, userId, requestBody.Archive);

            if (!archived)
            {
                _logger.LogError($"Note not found or failed to archive - NoteId: {noteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonConvert.SerializeObject(new { message = "Note not found or could not be archived" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            _logger.LogInformation($"Note archived successfully - NoteId: {noteId}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
                {
                    Success = true,
                    Data = null,
                    Message = "Note archived successfully"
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