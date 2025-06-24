using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using MindmapOrchestrationFunction.Services;
using Microsoft.Extensions.Logging;
using System.IdentityModel.Tokens.Jwt;
using System.Text.Json;
using Common.Helpers;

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

        public async Task<APIGatewayProxyResponse> HandleAsync(APIGatewayProxyRequest request)
        {
            try
            {
                string rawBody = request.IsBase64Encoded
                    ? System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(request.Body))
                    : request.Body;

                _logger.LogInformation("[DEBUG] Raw request body: {Body}", rawBody);

                var note = JsonHelper.Deserialize<Note>(rawBody);

                if (note == null || string.IsNullOrEmpty(note.NoteId) || string.IsNullOrEmpty(note.Content))
                {
                    return BadRequest("Missing required fields: NoteId or Content");
                }

                note.UserId = ExtractUserIdFromAuthorizationHeader(request);

                _logger.LogInformation("[Handler] Running FullOrchestrationAsync for NoteId: {NoteId}, UserId: {UserId}", note.NoteId, note.UserId);

                // Call MindmapPipelineFunction
                var fullJson = await _mindmapService.CallMindmapPipelineAsync(note.Content);

                _logger.LogInformation("[DEBUG] Raw response from pipeline: {Response}", fullJson);

                // Parse the outer JSON
                var outerDict = JsonHelper.Deserialize<Dictionary<string, object>>(fullJson);
                if (!outerDict.TryGetValue("body", out var innerJsonRaw) || innerJsonRaw == null)
                {
                    return BadRequest("Pipeline response missing 'body'");
                }

                var innerJson = innerJsonRaw.ToString();
                _logger.LogInformation("[DEBUG] Parsed body JSON: {InnerJson}", innerJson);

                // Parse the inner JSON (actual pipeline output)
                var resultDict = JsonHelper.Deserialize<Dictionary<string, object>>(innerJson);
                if (!resultDict.TryGetValue("mindmap", out var mindmapObj))
                {
                    _logger.LogWarning("[WARNING] Mindmap object not found in parsed body.");
                    return BadRequest("mindmap_pipeline response missing 'mindmap'");
                }

                var responseJson = JsonHelper.Serialize(new { mindmap = mindmapObj });

                return new APIGatewayProxyResponse
                {
                    StatusCode = 200,
                    Body = responseJson,
                    Headers = new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" }
            }
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[Handler] Exception during mindmap orchestration");
                return new APIGatewayProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error", error = ex.Message }),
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
            return jwtToken.Subject;
        }

        private APIGatewayProxyResponse BadRequest(string message)
        {
            return new APIGatewayProxyResponse
            {
                StatusCode = 400,
                Body = JsonHelper.Serialize(new { message }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
