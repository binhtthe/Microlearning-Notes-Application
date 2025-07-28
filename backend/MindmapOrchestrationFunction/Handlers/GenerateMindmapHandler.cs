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

                    // Logic mới: Bố trí theo tầng hình tròn riêng biệt như FeynmanAI
                    void AssignFeynmanStyleLayout(MindmapOrchestrationService.MindmapNodeModel? node, int level, double centerX, double centerY, double startAngle, double sweepAngle)
                    {
                        if (node == null || node.AtomIds == null || node.AtomIds.Count == 0)
                            return;

                        // Cấu hình khoảng cách giữa các tầng
                        double baseRadius = 200; // Khoảng cách cơ bản giữa các tầng
                        double radius = level * baseRadius; // Tầng 0 (root) ở tâm, tầng 1 cách tâm 200px, tầng 2 cách 400px...
                        
                        int count = node.AtomIds.Count;
                        if (count == 0) return;

                        // Tính góc cho mỗi node trong tầng này
                        double angleStep = count > 1 ? sweepAngle / count : 0;
                        double currentAngle = startAngle;

                        for (int i = 0; i < count; i++)
                        {
                            string atomId = node.AtomIds[i];
                            if (!atomMap.TryGetValue(atomId, out var atom)) continue;

                            // Tính vị trí của node trong tầng hiện tại
                            double angleRad = currentAngle * Math.PI / 180;
                            double nodeX = centerX + radius * Math.Cos(angleRad);
                            double nodeY = centerY + radius * Math.Sin(angleRad);

                            atom.PositionX = (int)Math.Round(nodeX);
                            atom.PositionY = (int)Math.Round(nodeY);

                            // Xử lý node con: tạo sector riêng cho mỗi node con
                            if (node.Children != null && i < node.Children.Count)
                            {
                                var childNode = node.Children[i];
                                if (childNode?.AtomIds != null && childNode.AtomIds.Count > 0)
                                {
                                    // Tính sector cho node con: chia đều góc của node cha
                                    double childSweepAngle = angleStep * 0.8; // Giữ lại 20% khoảng trống
                                    double childStartAngle = currentAngle - (angleStep / 2) + (childSweepAngle / 2);
                                    
                                    // Đệ quy với tầng tiếp theo, sử dụng vị trí của node cha làm tâm
                                    AssignFeynmanStyleLayout(childNode, level + 1, nodeX, nodeY, childStartAngle, childSweepAngle);
                                }
                            }

                            currentAngle += angleStep;
                        }
                    }

                    // Đặt root node ở trung tâm canvas (ví dụ 400, 300)
                    AssignFeynmanStyleLayout(root, 0, 400, 300, 0, 360.0);
                    _logger.LogInformation("✅ Assigned Feynman-style radial positions to atoms.");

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
