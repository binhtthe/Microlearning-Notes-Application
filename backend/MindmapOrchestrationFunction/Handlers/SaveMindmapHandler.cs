using System.IdentityModel.Tokens.Jwt;
using Amazon.Lambda.APIGatewayEvents;
using Microsoft.Extensions.Logging;
using Common.Helpers;
using Common.Repositories;
using Common.Requests;
using System.Text.Json;

namespace MindmapOrchestrationFunction.Handlers
{
    public class SaveMindmapHandler
    {
        private readonly NoteRepository _noteRepository;
        private readonly ILogger<SaveMindmapHandler> _logger;

        public SaveMindmapHandler(NoteRepository noteRepository, ILogger<SaveMindmapHandler> logger)
        {
            _noteRepository = noteRepository;
            _logger = logger;
        }

        public async Task<APIGatewayProxyResponse> HandleAsync(APIGatewayProxyRequest request)
        {
            try
            {
                if (!request.PathParameters.TryGetValue("noteId", out var noteId) || string.IsNullOrEmpty(noteId))
                {
                    return BadRequest("Missing or invalid noteId in path");
                }

                var userId = ExtractUserIdFromAuthorizationHeader(request);
                _logger.LogInformation($"[DEBUG] Saving mindmap for NoteId: {noteId}, UserId: {userId}");

                var rawBody = request.IsBase64Encoded
                    ? System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(request.Body))
                    : request.Body;

                var body = JsonHelper.Deserialize<SaveMindmapRequest>(rawBody);
                var mindmapJson = JsonHelper.Serialize(body.Mindmap);

                var note = await _noteRepository.GetByIdAsync(noteId, userId);
                if (note == null)
                {
                    return NotFound("Note not found");
                }

                note.Mindmap = mindmapJson;
                await _noteRepository.UpdateAsync(note);

                return new APIGatewayProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonSerializer.Serialize(new { success = true, message = "Mindmap saved successfully" }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ERROR] Failed to save mindmap");
                return new APIGatewayProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { message = "Internal server error", error = ex.Message }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
        }

        private string ExtractUserIdFromAuthorizationHeader(APIGatewayProxyRequest request)
        {
            if (request.Headers == null || !request.Headers.ContainsKey("authorization"))
                throw new Exception("Authorization header missing");

            var authHeader = request.Headers["authorization"];
            if (!authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                throw new Exception("Invalid authorization header format");

            var token = authHeader.Substring("Bearer ".Length);
            var jwtToken = new JwtSecurityTokenHandler().ReadJwtToken(token);
            return jwtToken.Subject ?? throw new Exception("JWT token missing subject (userId)");
        }

        private APIGatewayProxyResponse BadRequest(string message)
        {
            return new APIGatewayProxyResponse
            {
                StatusCode = 400,
                Body = JsonSerializer.Serialize(new { message }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        private APIGatewayProxyResponse NotFound(string message)
        {
            return new APIGatewayProxyResponse
            {
                StatusCode = 404,
                Body = JsonSerializer.Serialize(new { message }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
