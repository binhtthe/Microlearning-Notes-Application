using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda;
using Amazon.Lambda.Model;
using Microsoft.Extensions.Logging;
using Common.Repositories;
using Common.Models;
using System.Text;
using Common.Helpers;
using System.Text.Json;

namespace MindmapOrchestrationFunction.Services
{
    public class MindmapOrchestrationService
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly AmazonLambdaClient _lambdaClient;
        private readonly ILogger<MindmapOrchestrationService> _logger;
        private readonly NoteRepository _noteRepository;
        private readonly MindmapNodeRepository _mindmapNodeRepository;
        public NoteRepository NoteRepository => _noteRepository;

        private readonly string _mindmapWorkerFunctionName;
        private readonly string _aiExtractionFunctionName;
        public AmazonLambdaClient LambdaClient => _lambdaClient;

        public MindmapOrchestrationService(
            IAmazonDynamoDB dynamoDb,
            ILogger<MindmapOrchestrationService> logger,
            NoteRepository noteRepository,
            MindmapNodeRepository mindmapNodeRepository,
            string aiExtractionFunctionName,
            string mindmapWorkerFunctionName)
        {
            _dynamoDb = dynamoDb;
            _lambdaClient = new AmazonLambdaClient();
            _logger = logger;
            _noteRepository = noteRepository;
            _mindmapNodeRepository = mindmapNodeRepository;
            _aiExtractionFunctionName = aiExtractionFunctionName;
            _mindmapWorkerFunctionName = mindmapWorkerFunctionName;
        }

        public async Task<string> CallMindmapPipelineAsync(string noteContent)
        {
            var payloadJson = JsonHelper.Serialize(new { note = noteContent });
            var payloadStream = new MemoryStream(Encoding.UTF8.GetBytes(payloadJson));

            var request = new InvokeRequest
            {
                FunctionName = "MindmapPipelineFunction",
                PayloadStream = payloadStream
            };

            var response = await _lambdaClient.InvokeAsync(request);
            using var reader = new StreamReader(response.Payload);
            var raw = await reader.ReadToEndAsync();

            _logger.LogInformation("[DEBUG] Pipeline response: {0}", raw);
            return raw;
        }

        public async Task<string?> FullOrchestrationAsync(Note note)
        {
            _logger.LogInformation("[Pipeline] Starting orchestration for noteId={NoteId}, userId={UserId}", note?.NoteId ?? "(null)", note?.UserId ?? "(null)");
            _logger.LogInformation("[DEBUG] Entered FullOrchestrationAsync with note: {NoteJson}", JsonHelper.Serialize(note));

            if (note == null)
            {
                _logger.LogError("[Pipeline] Note is null — cannot proceed.");
                return null;
            }

            if (string.IsNullOrEmpty(note.NoteId) || string.IsNullOrEmpty(note.Content) || string.IsNullOrEmpty(note.UserId))
            {
                _logger.LogError("[Pipeline] Missing required fields: NoteId={NoteId}, ContentLength={ContentLength}, UserId={UserId}",
                    note.NoteId ?? "(null)", note.Content?.Length ?? -1, note.UserId ?? "(null)");
                return null;
            }

            try
            {
                var mindmapJson = await GenerateMindmapFromNoteAsync(note);
                _logger.LogInformation("[Pipeline] Generated mindmap, length={Length}", mindmapJson?.Length ?? 0);

                // Kiểm tra nếu mindmapJson không null trước khi parse
                if (!string.IsNullOrEmpty(mindmapJson))
                {
                    // Parse mindmap và lưu các node vào bảng MindmapNodes
                    await ParseMindmapAndCreateNodesAsync(note.NoteId, note.UserId, mindmapJson);
                    _logger.LogInformation("[Pipeline] Đã parse và tạo nodes thành công cho NoteId: {NoteId}", note.NoteId);
                }
                else
                {
                    _logger.LogWarning("[Pipeline] Mindmap JSON rỗng hoặc null, không thể tạo nodes cho NoteId: {NoteId}", note.NoteId);
                }

                _logger.LogInformation("[Pipeline] Finished successfully for noteId={NoteId}, mindmapLength={Length}",
                    note.NoteId, mindmapJson?.Length ?? 0);

                return mindmapJson;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[Pipeline] Exception during orchestration for noteId={NoteId}", note.NoteId);
                return null;
            }
        }

        private async Task<string> GenerateMindmapFromNoteAsync(Note note)
        {
            _logger.LogInformation($"Invoking Mindmap Worker Lambda for note content");

            var payloadJson = JsonHelper.Serialize(new { content = note.Content });
            var payloadStream = new MemoryStream(Encoding.UTF8.GetBytes(payloadJson));

            var request = new InvokeRequest
            {
                FunctionName = _mindmapWorkerFunctionName,
                PayloadStream = payloadStream
            };

            var response = await _lambdaClient.InvokeAsync(request);
            using var reader = new StreamReader(response.Payload);
            var responseBody = await reader.ReadToEndAsync();

            _logger.LogInformation("Mindmap Worker Response: {Response}", responseBody);

            var outer = JsonHelper.Deserialize<Dictionary<string, object>>(responseBody);
            var bodyString = outer["body"].ToString();
            return bodyString;
        }

        /// <summary>
        /// Parse mindmap JSON và tạo các node trong bảng MindmapNodes
        /// </summary>
        private async Task ParseMindmapAndCreateNodesAsync(string noteId, string userId, string mindmapJson)
        {
            try
            {
                _logger.LogInformation("[ParseMindmap] Bắt đầu parse mindmap cho NoteId: {NoteId}", noteId);
                _logger.LogInformation("[ParseMindmap] Mindmap JSON length: {Length}", mindmapJson?.Length ?? 0);
                _logger.LogInformation("[ParseMindmap] Mindmap JSON preview: {Preview}", mindmapJson?.Substring(0, Math.Min(200, mindmapJson?.Length ?? 0)));

                // Parse ra dictionary để kiểm tra root keys
                Dictionary<string, object>? rootData = null;
                try
                {
                    rootData = JsonHelper.Deserialize<Dictionary<string, object>>(mindmapJson);
                }
                catch
                {
                    _logger.LogWarning("[ParseMindmap] Dữ liệu không phải dictionary — sẽ thử parse trực tiếp như một node tree");
                }

                // Xây dựng atom lookup nếu có 'atoms' ở root
                _currentAtomLookup = null;
                if (rootData != null && rootData.ContainsKey("atoms"))
                {
                    try
                    {
                        var atomsJson = JsonHelper.Serialize(rootData["atoms"]);
                        var atoms = JsonHelper.Deserialize<List<AtomModel>>(atomsJson) ?? new List<AtomModel>();
                        _currentAtomLookup = new Dictionary<string, AtomModel>(StringComparer.OrdinalIgnoreCase);
                        foreach (var a in atoms)
                        {
                            var key = !string.IsNullOrWhiteSpace(a.AtomId) ? a.AtomId : (a.Id ?? string.Empty);
                            if (!string.IsNullOrWhiteSpace(key) && !_currentAtomLookup.ContainsKey(key))
                            {
                                _currentAtomLookup[key] = a;
                            }
                        }
                        _logger.LogInformation("[ParseMindmap] Built atom lookup with {Count} items from root 'atoms'", _currentAtomLookup.Count);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "[ParseMindmap] Không thể build atom lookup từ root 'atoms'");
                    }
                }

                // Nếu root có 'mindmap' thì parse từ đó; nếu không, coi mindmapJson chính là node tree
                string rootMindmapJsonToParse = mindmapJson;
                if (rootData != null && rootData.ContainsKey("mindmap"))
                {
                    rootMindmapJsonToParse = JsonHelper.Serialize(rootData["mindmap"]);
                }

                // Thử parse trực tiếp mindmap structure (tree format)
                _logger.LogInformation("[ParseMindmap] Parse root mindmap structure");
                var rootNode = ParseNode(rootMindmapJsonToParse);
                if (rootNode == null)
                {
                    _logger.LogWarning("[ParseMindmap] Không parse được root node");
                    return;
                }

                _logger.LogInformation("[ParseMindmap] Root node parsed: Title='{Title}', Content.Len={ContentLen}, Children={ChildrenCount}",
                    rootNode.Title, (rootNode.Content?.Length ?? 0), rootNode.Children?.Count ?? 0);

                await DeleteExistingNodesForNoteAsync(noteId);
                var processedNodeIds = new HashSet<string>();
                await CreateNodesFromMindmapAsync(rootNode, noteId, userId, processedNodeIds, null);
                _logger.LogInformation("[ParseMindmap] Hoàn tất tạo {Count} nodes cho NoteId: {NoteId}", processedNodeIds.Count, noteId);

                // Sau khi tạo cây đầy đủ, tính layout radial theo tầng để gọn gàng
                await ComputeRadialLayoutAsync(noteId, radiusStep: 260);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ParseMindmap] Lỗi khi parse mindmap và tạo nodes cho NoteId: {NoteId}", noteId);
                throw;
            }
            finally
            {
                // Clear atom lookup sau khi parse xong
                _currentAtomLookup = null;
            }
        }

        /// <summary>
        /// Parse node JSON một cách thông minh theo gợi ý của GPT
        /// Xử lý atoms array và đảm bảo Content luôn có giá trị
        /// </summary>
        private MindmapNodeModel ParseNode(string jsonString)
        {
            try
            {
                var nodeJson = JsonHelper.Deserialize<Dictionary<string, object>>(jsonString);
                if (nodeJson == null) return null;

                var node = new MindmapNodeModel();

                // Lấy title
                node.Title = nodeJson.ContainsKey("title") ? nodeJson["title"]?.ToString() : null;

                // Nếu có mảng atoms
                if (nodeJson.ContainsKey("atoms"))
                {
                    var atomsElement = nodeJson["atoms"];
                    if (atomsElement is JsonElement atomsJsonElement && atomsJsonElement.ValueKind == JsonValueKind.Array)
                    {
                        var atomsArray = atomsJsonElement.EnumerateArray().ToList();
                        _logger.LogInformation("[ParseNode] Phát hiện atoms array với {Count} atoms", atomsArray.Count);
                        
                        // Nếu Content rỗng → ghép từ atoms
                        var contents = new List<string>();
                        foreach (var atomElement in atomsArray)
                        {
                            if (atomElement.ValueKind == JsonValueKind.Object)
                            {
                                var atomDict = JsonHelper.Deserialize<Dictionary<string, object>>(atomElement.GetRawText());
                                if (atomDict != null && atomDict.ContainsKey("content"))
                                {
                                    var content = atomDict["content"]?.ToString();
                                    if (!string.IsNullOrWhiteSpace(content))
                                    {
                                        contents.Add(content);
                                    }
                                }
                            }
                        }

                        if (contents.Any())
                        {
                            node.Content = string.Join("\n\n", contents);
                            _logger.LogInformation("[ParseNode] Ghép Content từ {Count} atoms: {Content}", contents.Count, node.Content);
                        }
                        
                        // Nếu title rỗng → lấy từ atom đầu tiên
                        if (string.IsNullOrWhiteSpace(node.Title) && atomsArray.Count > 0)
                        {
                            var firstAtomElement = atomsArray[0];
                            if (firstAtomElement.ValueKind == JsonValueKind.Object)
                            {
                                var firstAtomDict = JsonHelper.Deserialize<Dictionary<string, object>>(firstAtomElement.GetRawText());
                                if (firstAtomDict != null && firstAtomDict.ContainsKey("title"))
                                {
                                    node.Title = firstAtomDict["title"]?.ToString();
                                    _logger.LogInformation("[ParseNode] Lấy Title từ atom đầu tiên: {Title}", node.Title);
                                }
                            }
                        }
                    }
                }
                
                // Nếu node chứa atomIds và có lookup → ghép content từ các atom liên quan
                if (string.IsNullOrWhiteSpace(node.Content) && nodeJson.ContainsKey("atomIds") && _currentAtomLookup != null)
                {
                    var atomIdsObj = nodeJson["atomIds"];
                    if (atomIdsObj is JsonElement idsEl && idsEl.ValueKind == JsonValueKind.Array)
                    {
                        var ids = idsEl.EnumerateArray()
                                       .Where(e => e.ValueKind == JsonValueKind.String)
                                       .Select(e => e.GetString())
                                       .Where(s => !string.IsNullOrWhiteSpace(s))
                                       .ToList();
                        var parts = new List<string>();
                        foreach (var id in ids)
                        {
                            if (id != null && _currentAtomLookup.TryGetValue(id, out var atom))
                            {
                                if (!string.IsNullOrWhiteSpace(atom.Content)) parts.Add(atom.Content);
                                if (string.IsNullOrWhiteSpace(node.Title) && !string.IsNullOrWhiteSpace(atom.Title)) node.Title = atom.Title;
                            }
                        }
                        if (parts.Count > 0)
                        {
                            node.Content = string.Join("\n\n", parts);
                            _logger.LogInformation("[ParseNode] Ghép Content từ {Count} atomIds: {Content}", parts.Count, node.Content);
                        }
                    }
                }

                // Nếu không có atoms hoặc Content vẫn rỗng, fallback
                if (string.IsNullOrWhiteSpace(node.Content))
                {
                    node.Content = node.Title ?? "Untitled";
                    _logger.LogInformation("[ParseNode] Fallback: Content = Title = {Content}", node.Content);
                }

                // Parse children
                if (nodeJson.ContainsKey("children"))
                {
                    var childrenElement = nodeJson["children"];
                    if (childrenElement is JsonElement childrenJsonElement && childrenJsonElement.ValueKind == JsonValueKind.Array)
                    {
                        var childrenArray = childrenJsonElement.EnumerateArray().ToList();
                        _logger.LogInformation("[ParseNode] Phát hiện {Count} children", childrenArray.Count);
                        
                        node.Children = new List<MindmapNodeModel>();
                        foreach (var childElement in childrenArray)
                        {
                            if (childElement.ValueKind == JsonValueKind.Object)
                            {
                                var childJson = childElement.GetRawText();
                                var childNode = ParseNode(childJson);
                                if (childNode != null)
                                {
                                    node.Children.Add(childNode);
                                }
                            }
                        }
                        
                        _logger.LogInformation("[ParseNode] Parsed {Count} children successfully", node.Children.Count);
                    }
                }

                _logger.LogInformation("[ParseNode] Final node: Title='{Title}', Content='{Content}', Children={ChildrenCount}", 
                    node.Title, node.Content, node.Children?.Count ?? 0);

                return node;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ParseNode] Lỗi khi parse node JSON: {JsonString}", jsonString);
                return null;
            }
        }

        /// <summary>
        /// Xóa các node cũ của note (nếu có)
        /// </summary>
        private async Task DeleteExistingNodesForNoteAsync(string noteId)
        {
            try
            {
                _logger.LogInformation("[DeleteExistingNodes] Bắt đầu xóa nodes cũ cho NoteId: {NoteId}", noteId);
                
                // Sử dụng MindmapNodeRepository đã được inject
                var existingNodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
                _logger.LogInformation("[DeleteExistingNodes] Tìm thấy {Count} nodes cũ cho NoteId: {NoteId}", 
                    existingNodes?.Count ?? 0, noteId);
                
                if (existingNodes != null && existingNodes.Count > 0)
                {
                    _logger.LogInformation("[DeleteExistingNodes] Xóa {Count} nodes cũ cho NoteId: {NoteId}", existingNodes.Count, noteId);
                    
                    foreach (var node in existingNodes)
                    {
                        _logger.LogInformation("[DeleteExistingNodes] Xóa node: {NodeId} với title: {Title}", node.NodeId, node.Title);
                        await _mindmapNodeRepository.DeleteAsync(node.NodeId);
                        _logger.LogInformation("[DeleteExistingNodes] Đã xóa thành công node: {NodeId}", node.NodeId);
                    }
                    
                    _logger.LogInformation("[DeleteExistingNodes] Hoàn tất xóa {Count} nodes cũ", existingNodes.Count);
                }
                else
                {
                    _logger.LogInformation("[DeleteExistingNodes] Không có nodes cũ nào để xóa cho NoteId: {NoteId}", noteId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "[DeleteExistingNodes] Lỗi khi xóa nodes cũ cho NoteId: {NoteId}", noteId);
            }
        }

        /// <summary>
        /// Đệ quy tạo các node từ mindmap
        /// </summary>
        private async Task CreateNodesFromMindmapAsync(MindmapNodeModel node, string noteId, string userId, HashSet<string> processedNodeIds, string? parentNodeId = null)
        {
            try
            {
                _logger.LogInformation("[CreateNode] Bắt đầu tạo node với title: {Title}, parentId: {ParentId}", node.Title, parentNodeId ?? "none");
                _logger.LogInformation("[CreateNode] Node data: Title='{Title}', Content='{Content}', Description='{Description}'", 
                    node.Title, node.Content, node.Description);
                
                // Tạo node mới
                var newNode = new MindmapNode
                {
                    NodeId = Guid.NewGuid().ToString(),
                    NoteId = noteId,
                    Title = node.Title ?? "Untitled",
                    // Đảm bảo Content luôn có giá trị hữu ích
                    // Ưu tiên: Content > Description > Title (fallback để tránh Content trống)
                    Content = !string.IsNullOrWhiteSpace(node.Content) 
                              ? node.Content 
                              : (!string.IsNullOrWhiteSpace(node.Description) 
                                  ? node.Description 
                                  : node.Title ?? "Untitled"),
                    ParentNodeId = parentNodeId,
                    PositionX = 0, // Sẽ được tính toán sau
                    PositionY = 0, // Sẽ được tính toán sau
                    ChildNodeIds = new List<string>(),
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = null
                };

                _logger.LogInformation("[CreateNode] Final node values: Title='{Title}', Content='{Content}'", newNode.Title, newNode.Content);
                _logger.LogInformation("[CreateNode] Node object created: {NodeId}, Title: {Title}, NoteId: {NoteId}", 
                    newNode.NodeId, newNode.Title, newNode.NoteId);

                // Lưu node vào database
                _logger.LogInformation("[CreateNode] Bắt đầu lưu node vào database...");
                var createdNode = await _mindmapNodeRepository.CreateAsync(newNode);
                _logger.LogInformation("[CreateNode] Node đã được lưu thành công vào database: {NodeId}", createdNode.NodeId);
                
                processedNodeIds.Add(createdNode.NodeId);

                _logger.LogInformation("[CreateNode] Đã tạo node: {NodeId} với title: {Title}", createdNode.NodeId, createdNode.Title);

                // Cập nhật parent's child list nếu có
                if (!string.IsNullOrEmpty(parentNodeId))
                {
                    _logger.LogInformation("[CreateNode] Cập nhật parent node {ParentId} với child {ChildId}", parentNodeId, createdNode.NodeId);
                    var parentNode = await _mindmapNodeRepository.GetByIdAsync(parentNodeId);
                    if (parentNode != null)
                    {
                        parentNode.ChildNodeIds ??= new List<string>();
                        if (!parentNode.ChildNodeIds.Contains(createdNode.NodeId))
                        {
                            parentNode.ChildNodeIds.Add(createdNode.NodeId);
                            parentNode.UpdatedAt = DateTime.UtcNow;
                            await _mindmapNodeRepository.UpdateAsync(parentNode);
                            _logger.LogInformation("[CreateNode] Đã cập nhật parent node {ParentId}", parentNodeId);
                        }
                    }
                    else
                    {
                        _logger.LogWarning("[CreateNode] Không tìm thấy parent node {ParentId}", parentNodeId);
                    }
                }

                // Tạo các node con
                if (node.Children != null && node.Children.Count > 0)
                {
                    _logger.LogInformation("[CreateNode] Tạo {Count} child nodes cho node {NodeId}", node.Children.Count, createdNode.NodeId);
                    foreach (var child in node.Children)
                    {
                        await CreateNodesFromMindmapAsync(child, noteId, userId, processedNodeIds, createdNode.NodeId);
                    }
                }

                // Tính toán vị trí thông minh cho node
                _logger.LogInformation("[CreateNode] Tính toán vị trí cho node {NodeId}", createdNode.NodeId);
                await CalculateAndUpdateNodePositionAsync(createdNode, noteId);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[CreateNodesFromMindmap] Lỗi khi tạo node với title: {Title}", node.Title);
                throw;
            }
        }

        /// <summary>
        /// Tính toán vị trí thông minh cho node
        /// </summary>
        private async Task CalculateAndUpdateNodePositionAsync(MindmapNode node, string noteId)
        {
            try
            {
                // Nếu là root node (không có parent), đặt ở tâm
                if (string.IsNullOrEmpty(node.ParentNodeId))
                {
                    node.PositionX = 0;
                    node.PositionY = 0;
                }
                else
                {
                    // Lấy parent node
                    var parentNode = await _mindmapNodeRepository.GetByIdAsync(node.ParentNodeId);
                    if (parentNode != null)
                    {
                        // Lấy tất cả siblings
                        var allNodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
                        var siblings = allNodes?.Where(n => n.ParentNodeId == node.ParentNodeId).ToList() ?? new List<MindmapNode>();
                        var siblingCount = siblings.Count;

                        // Tính vị trí theo hình tròn quanh parent
                        const double baseRadius = 220.0;
                        double parentX = parentNode.PositionX ?? 0.0;
                        double parentY = parentNode.PositionY ?? 0.0;

                        // Tìm vị trí không bị collision
                        for (int attempt = 0; attempt < 16; attempt++)
                        {
                            double angle, radius;

                            if (attempt == 0)
                            {
                                double angleStep = (2 * Math.PI) / Math.Max(siblingCount, 8);
                                angle = angleStep * (siblings.IndexOf(node) + 1);
                                radius = baseRadius;
                            }
                            else
                            {
                                angle = (2 * Math.PI) / 8 * attempt;
                                radius = baseRadius + (attempt * 60);
                            }

                            double positionX = parentX + Math.Cos(angle) * radius;
                            double positionY = parentY + Math.Sin(angle) * radius;

                            // Kiểm tra collision
                            bool hasCollision = false;
                            foreach (var existingNode in allNodes)
                            {
                                if (existingNode.NodeId != node.NodeId && 
                                    existingNode.PositionX.HasValue && 
                                    existingNode.PositionY.HasValue)
                                {
                                    double distance = Math.Sqrt(
                                        Math.Pow(positionX - existingNode.PositionX.Value, 2) +
                                        Math.Pow(positionY - existingNode.PositionY.Value, 2)
                                    );

                                    if (distance < 200) // Khoảng cách tối thiểu
                                    {
                                        hasCollision = true;
                                        break;
                                    }
                                }
                            }

                            if (!hasCollision)
                            {
                                node.PositionX = (float)positionX;
                                node.PositionY = (float)positionY;
                                break;
                            }
                        }
                    }
                }

                // Cập nhật vị trí vào database
                await _mindmapNodeRepository.UpdateAsync(node);
                _logger.LogInformation("[PositionUpdate] Node {NodeId} được đặt tại ({X}, {Y})", node.NodeId, node.PositionX, node.PositionY);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "[CalculateAndUpdateNodePosition] Lỗi khi tính toán vị trí cho node {NodeId}", node.NodeId);
                // Không throw exception vì đây không phải lỗi nghiêm trọng
            }
        }

        public async Task SaveMindmapToNoteAsync(string noteId, string userId, string mindmapJson, bool alsoParseNodes = true, string? parseJsonOverride = null)
        {
            var table = Table.LoadTable(_dynamoDb, "Notes");
 
            // Only update Mindmap and UpdatedAt to avoid overwriting other fields (title/content/etc.)
            var updateDoc = new Document
            {
                ["NoteId"] = noteId,
                ["UserId"] = userId,
                ["Mindmap"] = mindmapJson,
                ["UpdatedAt"] = DateTime.UtcNow
            };
            await table.UpdateItemAsync(updateDoc);
 
            // Sau khi lưu mindmap vào note, parse và tạo các node (có thể override JSON để parse, ví dụ: dùng full payload chứa 'atoms')
            if (alsoParseNodes && !string.IsNullOrEmpty(mindmapJson))
            {
                _logger.LogInformation("[SaveMindmap] Bắt đầu parse và tạo nodes cho NoteId: {NoteId}", noteId);
                await ParseMindmapAndCreateNodesAsync(noteId, userId, parseJsonOverride ?? mindmapJson);
                _logger.LogInformation("[SaveMindmap] Đã parse và tạo nodes thành công cho NoteId: {NoteId}", noteId);
            }
        }

        public async Task TriggerMindmapPipelineAsync(string noteId, string userId)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            if (note == null)
            {
                _logger.LogError("Note not found: {NoteId}", noteId);
                return;
            }

            var payload = new
            {
                noteId,
                userId,
                note = note.Content
            };

            var jsonPayload = JsonHelper.Serialize(payload);
            var request = new InvokeRequest
            {
                FunctionName = "MindmapPipelineFunction",
                InvocationType = InvocationType.Event,
                PayloadStream = new MemoryStream(Encoding.UTF8.GetBytes(jsonPayload))
            };

            _logger.LogInformation("Triggering MindmapPipelineFunction for noteId={NoteId}, userId={UserId}", noteId, userId);
            await _lambdaClient.InvokeAsync(request);
        }

        /// <summary>
        /// Model để parse mindmap JSON
        /// </summary>
        private sealed class MindmapNodeModel
        {
            public string Title { get; set; }
            public List<string> AtomIds { get; set; } = new();
            public List<MindmapNodeModel> Children { get; set; } = new();
            public string? Icon { get; set; }
            public string? Description { get; set; }
            // Một số pipeline có thể trả về trường Content; thêm để không mất dữ liệu
            public string? Content { get; set; }
        }

        // Atom DTO cho format 'atoms' từ pipeline
        public class AtomModel
        {
            public string? Id { get; set; }
            public string? AtomId { get; set; }
            public string? Title { get; set; }
            public string? Content { get; set; }
            public string? Type { get; set; }
            public double? Importance { get; set; }
        }

        // Atom lookup cho lần parse hiện tại (khi raw JSON có cả 'mindmap' và 'atoms')
        private Dictionary<string, AtomModel>? _currentAtomLookup;

        /// <summary>
        /// Radial layout theo tầng: mỗi depth là một vòng tròn, chia góc theo kích thước subtree để gọn nhóm
        /// </summary>
        private async Task ComputeRadialLayoutAsync(string noteId, double radiusStep)
        {
            var nodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
            if (nodes == null || nodes.Count == 0) return;

            // Guard against null NodeId and null ParentNodeId group key
            var dict = nodes.Where(n => !string.IsNullOrWhiteSpace(n.NodeId))
                            .ToDictionary(n => n.NodeId!);
            var children = nodes.Where(n => !string.IsNullOrWhiteSpace(n.ParentNodeId))
                                .GroupBy(n => n.ParentNodeId)
                                .ToDictionary(g => g.Key!, g => g.ToList());

            MindmapNode? root = nodes.FirstOrDefault(n => string.IsNullOrEmpty(n.ParentNodeId));
            if (root == null) root = nodes.First();

            // Tính size subtree để chia góc công bằng
            var subtreeSize = new Dictionary<string, int>();
            int DfsSize(MindmapNode n)
            {
                int size = 1;
                if (!string.IsNullOrWhiteSpace(n.NodeId) && children.TryGetValue(n.NodeId, out var list))
                {
                    foreach (var c in list)
                    {
                        size += DfsSize(c);
                    }
                }
                if (!string.IsNullOrWhiteSpace(n.NodeId))
                {
                    subtreeSize[n.NodeId] = size;
                }
                return size;
            }
            DfsSize(root);

            // Gán vị trí bằng DFS theo sector
            void Assign(MindmapNode n, double start, double end, int depth)
            {
                double angleMid = (start + end) / 2.0;
                double r = depth == 0 ? 0 : depth * radiusStep;
                n.PositionX = (float)(r * Math.Cos(angleMid));
                n.PositionY = (float)(r * Math.Sin(angleMid));
                n.UpdatedAt = DateTime.UtcNow;

                if (string.IsNullOrWhiteSpace(n.NodeId) || !children.TryGetValue(n.NodeId, out var list) || list.Count == 0) return;
                double total = list.Sum(c => (double)subtreeSize[c.NodeId]);
                double cursor = start;
                foreach (var c in list)
                {
                    double span = (end - start) * (subtreeSize[c.NodeId] / total);
                    double childStart = cursor;
                    double childEnd = cursor + span;
                    Assign(c, childStart, childEnd, depth + 1);
                    cursor += span;
                }
            }

            Assign(root, 0, 2 * Math.PI, 0);

            // Cập nhật tất cả nodes
            foreach (var n in nodes)
            {
                await _mindmapNodeRepository.UpdateAsync(n);
            }
        }
    }
}
