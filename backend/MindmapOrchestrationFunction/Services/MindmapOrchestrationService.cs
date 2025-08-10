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

                // Parse mindmap JSON - xử lý cả trường hợp trực tiếp và wrapped trong response
                var mindmapData = JsonHelper.Deserialize<Dictionary<string, object>>(mindmapJson);
                _logger.LogInformation("[ParseMindmap] Parsed JSON keys: {Keys}", string.Join(", ", mindmapData.Keys));
                
                object? mindmapElement = null;
                
                // Kiểm tra nếu có trường "mindmap" trực tiếp (case insensitive)
                if (mindmapData.ContainsKey("mindmap"))
                {
                    _logger.LogInformation("[ParseMindmap] Tìm thấy trường 'mindmap' trực tiếp");
                    mindmapElement = mindmapData["mindmap"];
                }
                else if (mindmapData.ContainsKey("Mindmap"))
                {
                    _logger.LogInformation("[ParseMindmap] Tìm thấy trường 'Mindmap' (uppercase)");
                    mindmapElement = mindmapData["Mindmap"];
                }
                // Kiểm tra nếu có trường "body" (response từ Lambda function)
                else if (mindmapData.ContainsKey("body"))
                {
                    _logger.LogInformation("[ParseMindmap] Tìm thấy trường 'body', parsing nested JSON");
                    var bodyString = mindmapData["body"]?.ToString();
                    if (!string.IsNullOrEmpty(bodyString))
                    {
                        try
                        {
                            var bodyData = JsonHelper.Deserialize<Dictionary<string, object>>(bodyString);
                            _logger.LogInformation("[ParseMindmap] Body JSON keys: {Keys}", string.Join(", ", bodyData.Keys));
                            
                            if (bodyData.ContainsKey("mindmap"))
                            {
                                _logger.LogInformation("[ParseMindmap] Tìm thấy trường 'mindmap' trong body");
                                mindmapElement = bodyData["mindmap"];
                            }
                            else if (bodyData.ContainsKey("Mindmap"))
                            {
                                _logger.LogInformation("[ParseMindmap] Tìm thấy trường 'Mindmap' (uppercase) trong body");
                                mindmapElement = bodyData["Mindmap"];
                            }
                            else
                            {
                                _logger.LogWarning("[ParseMindmap] Không tìm thấy trường 'mindmap' trong body");
                                _logger.LogWarning("[ParseMindmap] Available body keys: {Keys}", string.Join(", ", bodyData.Keys));
                                return;
                            }
                        }
                        catch (Exception ex)
                        {
                            _logger.LogError(ex, "[ParseMindmap] Lỗi khi parse body JSON");
                            return;
                        }
                    }
                    else
                    {
                        _logger.LogWarning("[ParseMindmap] Body string rỗng hoặc null");
                        return;
                    }
                }
                else
                {
                    _logger.LogWarning("[ParseMindmap] Không tìm thấy trường 'mindmap' hoặc 'body'");
                    _logger.LogWarning("[ParseMindmap] Available keys: {Keys}", string.Join(", ", mindmapData.Keys));
                    
                    // Log tất cả các keys để debug
                    foreach (var kvp in mindmapData)
                    {
                        _logger.LogInformation("[ParseMindmap] Key: '{Key}', Value type: {ValueType}", kvp.Key, kvp.Value?.GetType().Name ?? "null");
                    }
                    return;
                }

                if (mindmapElement == null)
                {
                    _logger.LogWarning("[ParseMindmap] Mindmap element null sau khi parse");
                    return;
                }

                _logger.LogInformation("[ParseMindmap] Mindmap element type: {Type}", mindmapElement?.GetType().Name);
                
                var mindmapJsonString = JsonHelper.Serialize(mindmapElement);
                _logger.LogInformation("[ParseMindmap] Serialized mindmap element: {Element}", mindmapJsonString);
                
                var rootNode = JsonHelper.Deserialize<MindmapNodeModel>(mindmapJsonString);

                if (rootNode == null)
                {
                    _logger.LogWarning("[ParseMindmap] Không thể parse root node");
                    return;
                }

                _logger.LogInformation("[ParseMindmap] Root node parsed successfully: {Title}", rootNode.Title);
                _logger.LogInformation("[ParseMindmap] Root node has {Count} children", rootNode.Children?.Count ?? 0);

                // Xóa các node cũ của note này (nếu có)
                await DeleteExistingNodesForNoteAsync(noteId);

                // Tạo các node mới từ mindmap
                var processedNodeIds = new HashSet<string>();
                await CreateNodesFromMindmapAsync(rootNode, noteId, userId, processedNodeIds, null);

                _logger.LogInformation("[ParseMindmap] Hoàn tất tạo {Count} nodes cho NoteId: {NoteId}", processedNodeIds.Count, noteId);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ParseMindmap] Lỗi khi parse mindmap và tạo nodes cho NoteId: {NoteId}", noteId);
                throw;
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
                
                // Tạo node mới
                var newNode = new MindmapNode
                {
                    NodeId = Guid.NewGuid().ToString(),
                    NoteId = noteId,
                    Title = node.Title ?? "Untitled",
                    Content = node.Description ?? node.Title ?? "No content",
                    ParentNodeId = parentNodeId,
                    PositionX = 0, // Sẽ được tính toán sau
                    PositionY = 0, // Sẽ được tính toán sau
                    ChildNodeIds = new List<string>(),
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = null
                };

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

        public async Task SaveMindmapToNoteAsync(string noteId, string userId, string mindmapJson)
        {
            var table = Table.LoadTable(_dynamoDb, "Notes");
            var document = await table.GetItemAsync(noteId, userId);
            if (document == null)
            {
                throw new Exception($"Note not found for NoteId: {noteId}, UserId: {userId}");
            }
            document["Mindmap"] = mindmapJson;
            await table.PutItemAsync(document);

            // Sau khi lưu mindmap vào note, parse và tạo các node
            if (!string.IsNullOrEmpty(mindmapJson))
            {
                _logger.LogInformation("[SaveMindmap] Bắt đầu parse và tạo nodes cho NoteId: {NoteId}", noteId);
                await ParseMindmapAndCreateNodesAsync(noteId, userId, mindmapJson);
                _logger.LogInformation("[SaveMindmap] Đã parse và tạo nodes thành công cho NoteId: {NoteId}", noteId);
            }
            else
            {
                _logger.LogWarning("[SaveMindmap] Mindmap JSON rỗng hoặc null, không thể tạo nodes cho NoteId: {NoteId}", noteId);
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
        public class MindmapNodeModel
        {
            public string Title { get; set; }
            public List<string> AtomIds { get; set; } = new();
            public List<MindmapNodeModel> Children { get; set; } = new();
            public string? Icon { get; set; }
            public string? Description { get; set; }
        }
    }
}
