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
    public class UpdateNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly ILambdaLogger _logger;

        public UpdateNoteHandler(NoteService noteService, ILambdaContext context)
        {
            _noteService = noteService;
            _logger = context.Logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            _logger.LogInformation("UpdateNoteHandler triggered");
            _logger.LogInformation($"Request body: {request.Body}");

            UpdateNoteRequest updateRequest;
            try
            {
                updateRequest = JsonConvert.DeserializeObject<UpdateNoteRequest>(request.Body);
            }
            catch (Exception ex)
            {
                _logger.LogError($"Failed to parse JSON body: {ex.Message}");
                return BadRequest("Invalid JSON format");
            }

            if (updateRequest == null || string.IsNullOrWhiteSpace(updateRequest.NoteId))
            {
                _logger.LogError("Missing noteId in request body");
                return BadRequest("Missing noteId in request body");
            }

            if (!Guid.TryParse(updateRequest.NoteId, out _))
            {
                _logger.LogError("Invalid noteId format");
                return BadRequest("Invalid noteId format");
            }

            var note = await _noteService.UpdateNoteAsync(updateRequest, userId);

            if (note == null)
            {
                _logger.LogError($"Note not found - NoteId: {updateRequest.NoteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonConvert.SerializeObject(new { message = "Note not found" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            _logger.LogInformation($"Note updated successfully - NoteId: {updateRequest.NoteId}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonConvert.SerializeObject(new ApiResponse<NoteResponse>
                {
                    Success = true,
                    Data = note,
                    Message = "Note updated successfully"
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