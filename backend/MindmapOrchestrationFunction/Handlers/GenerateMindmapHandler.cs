using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using MindmapOrchestrationFunction.Services;
using Microsoft.Extensions.Logging;
using System.IdentityModel.Tokens.Jwt;
using Common.Helpers;
using Amazon.Lambda.Core;
using System.Text.Json;
using System.Text;
using Common.Requests;

namespace MindmapOrchestrationFunction.Handlers
{
    public class GenerateMindmapHandler
    {
        private readonly MindmapOrchestrationService _mindmapService;
        private readonly ILogger<GenerateMindmapHandler> _logger;

        public GenerateMindmapHandler(MindmapOrchestrationService mindmapService, ILogger<GenerateMindmapHandler> logger)
        {
            _mindmapService = mindmapService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = ExtractUserIdFromAuthorizationHeader(request.Headers);

                var body = request.IsBase64Encoded
                    ? Encoding.UTF8.GetString(Convert.FromBase64String(request.Body))
                    : request.Body;

                var parsedBody = JsonHelper.Deserialize<GenerateMindmapRequest>(body);
                if (parsedBody == null || string.IsNullOrEmpty(parsedBody.NoteId))
                {
                    return BadRequest("Missing or invalid noteId.");
                }

                _logger.LogInformation($"[INFO] Triggering MindmapPipelineFunction for NoteId: {parsedBody.NoteId}, UserId: {userId}");

                await _mindmapService.TriggerMindmapPipelineAsync(parsedBody.NoteId, userId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 202,
                    Body = JsonSerializer.Serialize(new { message = "Mindmap generation started." }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ERROR] Mindmap generation failed.");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { message = "Internal server error", error = ex.Message }),
                    Headers = GetCorsHeaders()
                };
            }
        }

        public async Task AsyncEntryPoint(Stream input, ILambdaContext context)
        {
            try
            {
                using var reader = new StreamReader(input);
                var rawJson = await reader.ReadToEndAsync();

                _logger.LogInformation("[AsyncEntryPoint] Raw payload: {Json}", rawJson);

                var payload = JsonHelper.Deserialize<MindmapPipelinePayload>(rawJson);

                if (payload == null || string.IsNullOrEmpty(payload.NoteId) || string.IsNullOrEmpty(payload.UserId))
                {
                    _logger.LogError("[AsyncEntryPoint] Missing or invalid payload");
                    return;
                }

                string mindmapJson = payload.Mindmap.GetRawText();

                if (string.IsNullOrWhiteSpace(mindmapJson))
                {
                    _logger.LogWarning("[AsyncEntryPoint] No mindmap passed from pipeline. Re-generating from note...");

                    var note = await _mindmapService.NoteRepository.GetByIdAsync(payload.NoteId, payload.UserId);
                    if (note == null)
                    {
                        _logger.LogError("Note not found in AsyncEntryPoint!");
                        return;
                    }

                    _logger.LogInformation("Note found: title={Title}", note.Title);
                    mindmapJson = await _mindmapService.FullOrchestrationAsync(note);
                }

                if (string.IsNullOrWhiteSpace(mindmapJson))
                {
                    _logger.LogError("Mindmap generation failed or is empty.");
                    return;
                }

                await _mindmapService.SaveMindmapToNoteAsync(payload.NoteId, payload.UserId, mindmapJson);
                _logger.LogInformation("✅ Mindmap saved successfully.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[AsyncEntryPoint] Unhandled error");
            }
        }


        private string ExtractUserIdFromAuthorizationHeader(IDictionary<string, string>? headers)
        {
            if (headers == null || !headers.TryGetValue("authorization", out var authHeader))
                throw new Exception("Authorization header missing");

            if (!authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                throw new Exception("Invalid authorization header format");

            var token = authHeader.Substring("Bearer ".Length);
            var jwtToken = new JwtSecurityTokenHandler().ReadJwtToken(token);
            return jwtToken.Subject ?? throw new Exception("JWT token missing subject (userId)");
        }

        private APIGatewayHttpApiV2ProxyResponse BadRequest(string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 400,
                Body = JsonSerializer.Serialize(new { message }),
                Headers = GetCorsHeaders()
            };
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
