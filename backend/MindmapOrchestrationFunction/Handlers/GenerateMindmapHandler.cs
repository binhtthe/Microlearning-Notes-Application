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

                var mindmapJson = payload.Mindmap.GetRawText();
                var atomsJson = payload.Atoms.GetRawText();

                if (!string.IsNullOrWhiteSpace(mindmapJson) && !string.IsNullOrWhiteSpace(atomsJson))
                {
                    _logger.LogInformation("[Pipeline] Using provided mindmap and atoms");

                    var root = JsonHelper.Deserialize<MindmapOrchestrationService.MindmapNodeModel>(mindmapJson);

                    var atoms = JsonHelper.Deserialize<List<Atom>>(atomsJson) ?? new();
                    foreach (var atom in atoms)
                    {
                        atom.NoteId = payload.NoteId;
                        atom.UserId = payload.UserId;
                        atom.CreatedAt = DateTime.UtcNow;
                        atom.IsArchived = false;
                        atom.Tags ??= new HashSet<string>();
                        atom.Type ??= "concept";
                    }

                    _logger.LogInformation($"[INFO] Received {atoms.Count} atoms, mindmap root title: {root?.Title}");
                    // Tạo atomMap để tra nhanh theo atomId
                    var atomMap = atoms.ToDictionary(a => a.AtomId);
                    // ✅ Gán ParentAtomId = null cho node gốc, dựa trên mindmap.atomIds[0]
                    var rootAtomId = root?.AtomIds?.FirstOrDefault();
                    if (rootAtomId != null && atomMap.TryGetValue(rootAtomId, out var rootAtom))
                    {
                        rootAtom.ParentAtomId = null;
                        _logger.LogInformation($"🟢 [FORCE ROOT] AtomId = {rootAtomId} được gán ParentAtomId = null (node gốc của mindmap)");
                    }
                    else
                    {
                        _logger.LogWarning($"⚠️ [NO ROOT FOUND] Không tìm thấy AtomId gốc {rootAtomId} trong atomMap.");
                    }

                    void ReplaceClusterTitles(MindmapOrchestrationService.MindmapNodeModel node)
                    {
                        if (node.Title.StartsWith("Cluster", StringComparison.OrdinalIgnoreCase) &&
                            node.AtomIds != null && node.AtomIds.Count > 0 &&
                            atomMap.ContainsKey(node.AtomIds[0]))
                        {
                            node.Title = atomMap[node.AtomIds[0]].Title ?? node.Title;
                        }
                        foreach (var child in node.Children ?? new()) ReplaceClusterTitles(child);
                    }

                    ReplaceClusterTitles(root);

                    void AssignRadialLayoutPositions(MindmapOrchestrationService.MindmapNodeModel? node, int level, double centerX, double centerY)
                    {
                        if (node == null || node.AtomIds == null || node.AtomIds.Count == 0)
                            return;

                        double baseRadius = 250; // 👈 tăng radius giữa các level
                        double radius = level * baseRadius;
                        int count = node.AtomIds.Count;

                        double startAngle = 0;
                        double totalAngle = 360.0;
                        double angleStep = count > 1 ? totalAngle / count : 360.0; // nếu chỉ có 1 node, tránh chia 0

                        for (int i = 0; i < count; i++)
                        {
                            string atomId = node.AtomIds[i];
                            if (!atomMap.TryGetValue(atomId, out var atom)) continue;

                            double angleDeg = startAngle + i * angleStep;
                            double angleRad = angleDeg * Math.PI / 180;

                            double nodeX = centerX + radius * Math.Cos(angleRad);
                            double nodeY = centerY + radius * Math.Sin(angleRad);

                            atom.PositionX = (int)Math.Round(nodeX);
                            atom.PositionY = (int)Math.Round(nodeY);
                        }

                        // Recursive call for children nodes
                        if (node.Children != null && node.Children.Count > 0)
                        {
                            foreach (var child in node.Children)
                            {
                                // 📌 Sử dụng lại center để các tầng tỏa tròn quanh cùng 1 gốc
                                AssignRadialLayoutPositions(child, level + 1, centerX, centerY);
                            }
                        }
                    }


                    AssignRadialLayoutPositions(root, 0, 0, 0);
                    _logger.LogInformation("✅ Assigned radial positions to atoms.");

                    var createdAtomIds = new HashSet<string>();
                    await _mindmapService.SaveAtomsFromMindmapAsync(root, payload.NoteId, payload.UserId, atomMap, createdAtomIds);
                    await _mindmapService.SaveMindmapToNoteAsync(payload.NoteId, payload.UserId, mindmapJson);

                    _logger.LogInformation("✅ Saved mindmap and atoms.");
                    return;
                }

                _logger.LogWarning("[Fallback] Missing atoms or mindmap. Running full orchestration.");
                var note = await _mindmapService.NoteRepository.GetByIdAsync(payload.NoteId, payload.UserId);
                if (note == null)
                {
                    _logger.LogError("Note not found in fallback.");
                    return;
                }

                var regenerated = await _mindmapService.FullOrchestrationAsync(note);
                if (!string.IsNullOrWhiteSpace(regenerated))
                {
                    await _mindmapService.SaveMindmapToNoteAsync(payload.NoteId, payload.UserId, regenerated);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[AsyncEntryPoint] Failed during execution");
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
