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
    public class RestoreNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly ILambdaLogger _logger;

        public RestoreNoteHandler(NoteService noteService, ILambdaContext context)
        {
            _noteService = noteService;
            _logger = context.Logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            _logger.LogInformation($"Request path: {request.RequestContext.Http.Path}");
            _logger.LogInformation($"Request body: {request.Body}");

            // Parse request body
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

            if (requestBody == null || string.IsNullOrWhiteSpace(requestBody.NoteId))
            {
                _logger.LogError("Missing noteId in request body");
                return BadRequest("Missing noteId in request body");
            }

            if (!Guid.TryParse(requestBody.NoteId, out _))
            {
                _logger.LogError("Invalid noteId format");
                return BadRequest("Invalid noteId format");
            }

            var noteId = requestBody.NoteId;

            var restored = await _noteService.ArchiveNoteAsync(noteId, userId, false);

            if (!restored)
            {
                _logger.LogError($"Note not found or could not be restored - NoteId: {noteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonConvert.SerializeObject(new { message = "Note not found or could not be restored" }),
                    Headers = GetCorsHeaders()
                };
            }

            _logger.LogInformation($"Note restored successfully - NoteId: {noteId}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
                {
                    Success = true,
                    Data = null,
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
                Body = JsonConvert.SerializeObject(new { message }),
                Headers = GetCorsHeaders()
            };
        }

        private static Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,HEAD,OPTIONS,POST,PUT,DELETE" },
                { "Access-Control-Max-Age", "86400" }
            };
        }
    }
}