using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;

namespace MindmapOrchestrationFunction.Services
{
    public class MindmapNodeService
    {
        private readonly IMindmapNodeRepository _mindmapNodeRepository;
        private readonly ILogger<MindmapNodeService> _logger;

        public MindmapNodeService(IMindmapNodeRepository mindmapNodeRepository, ILogger<MindmapNodeService> logger)
        {
            _mindmapNodeRepository = mindmapNodeRepository;
            _logger = logger;
        }

        /// <summary>
        /// Get all mindmap nodes for a specific note
        /// </summary>
        public async Task<List<MindmapNodeResponses.MindmapNodeResponse>> GetNodesByNoteIdAsync(string noteId)
        {
            try
            {
                var nodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
                
                return nodes.Select(node => new MindmapNodeResponses.MindmapNodeResponse
                {
                    NodeId = node.NodeId,
                    NoteId = node.NoteId,
                    Title = node.Title,
                    Content = node.Content,
                    ParentNodeId = node.ParentNodeId,
                    ChildNodeIds = node.ChildNodeIds ?? new List<string>(),
                    PositionX = node.PositionX,
                    PositionY = node.PositionY,
                    CreatedAt = node.CreatedAt,
                    UpdatedAt = node.UpdatedAt
                }).ToList();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting nodes by note ID: {NoteId}", noteId);
                throw;
            }
        }

        /// <summary>
        /// Get mindmap nodes as tree structure for a specific note
        /// </summary>
        public async Task<MindmapNodeResponses.MindmapTreeResponse> GetNodesTreeAsync(string noteId)
        {
            try
            {
                var allNodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
                
                // Build tree structure
                var nodeDict = allNodes.ToDictionary(n => n.NodeId);
                var rootNodes = new List<MindmapNodeResponses.MindmapNodeResponse>();

                foreach (var node in allNodes)
                {
                    var nodeResponse = new MindmapNodeResponses.MindmapNodeResponse
                    {
                        NodeId = node.NodeId,
                        NoteId = node.NoteId,
                        Title = node.Title,
                        Content = node.Content,
                        ParentNodeId = node.ParentNodeId,
                        ChildNodeIds = node.ChildNodeIds ?? new List<string>(),
                        PositionX = node.PositionX,
                        PositionY = node.PositionY,
                        CreatedAt = node.CreatedAt,
                        UpdatedAt = node.UpdatedAt,
                        Children = new List<MindmapNodeResponses.MindmapNodeResponse>()
                    };

                    // If it's a root node (no parent), add to root list
                    if (string.IsNullOrEmpty(node.ParentNodeId))
                    {
                        rootNodes.Add(nodeResponse);
                    }
                    else
                    {
                        // Add as child to parent
                        if (nodeDict.ContainsKey(node.ParentNodeId))
                        {
                            var parent = nodeDict[node.ParentNodeId];
                            var parentResponse = rootNodes.FirstOrDefault(r => r.NodeId == parent.NodeId) 
                                ?? FindNodeInTree(rootNodes, parent.NodeId);
                            
                            if (parentResponse != null)
                            {
                                parentResponse.Children.Add(nodeResponse);
                            }
                        }
                    }
                }

                return new MindmapNodeResponses.MindmapTreeResponse
                {
                    NoteId = noteId,
                    Tree = rootNodes
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting nodes tree for note ID: {NoteId}", noteId);
                throw;
            }
        }

                private MindmapNodeResponses.MindmapNodeResponse FindNodeInTree(List<MindmapNodeResponses.MindmapNodeResponse> nodes, string nodeId)
        {
            foreach (var node in nodes)
            {
                if (node.NodeId == nodeId)
                    return node;

                var found = FindNodeInTree(node.Children, nodeId);
                if (found != null)
                    return found;
            }
            return null;
        }

        /// <summary>
        /// Get a specific mindmap node by ID
        /// </summary>
        public async Task<MindmapNodeResponses.MindmapNodeResponse> GetNodeByIdAsync(string nodeId)
        {
            try
            {
                var node = await _mindmapNodeRepository.GetByIdAsync(nodeId);
                
                if (node == null)
                    return null;

                return new MindmapNodeResponses.MindmapNodeResponse
                {
                    NodeId = node.NodeId,
                    NoteId = node.NoteId,
                    Title = node.Title,
                    Content = node.Content,
                    ParentNodeId = node.ParentNodeId,
                    ChildNodeIds = node.ChildNodeIds ?? new List<string>(),
                    PositionX = node.PositionX,
                    PositionY = node.PositionY,
                    CreatedAt = node.CreatedAt,
                    UpdatedAt = node.UpdatedAt
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting node by ID: {NodeId}", nodeId);
                throw;
            }
        }

        /// <summary>
        /// Create a new mindmap node
        /// </summary>
        public async Task<MindmapNodeResponses.CreateMindmapNodeResponse> CreateNodeAsync(MindmapNodeRequests.CreateMindmapNodeRequest request)
        {
            try
            {
                // Log the incoming request
                _logger.LogInformation($"MindmapNodeService.CreateNodeAsync: Received request - NoteId: {request.NoteId}, Title: {request.Title}");

                // Generate node ID first so we can use it in the calculation
                var nodeId = Guid.NewGuid().ToString();

                // Calculate smart position if not provided
                var (finalPositionX, finalPositionY) = await CalculateSmartPositionAsync(request);

                var node = new MindmapNode
                {
                    NodeId = nodeId,
                    NoteId = request.NoteId,
                    Title = request.Title ?? string.Empty,
                    Content = request.Content,
                    ParentNodeId = request.ParentNodeId,
                    PositionX = finalPositionX,
                    PositionY = finalPositionY,
                    ChildNodeIds = new List<string>(),
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = null
                };

                _logger.LogInformation($"MindmapNodeService.CreateNodeAsync: Created node object - NodeId: {node.NodeId}, NoteId: {node.NoteId}");

                var createdNode = await _mindmapNodeRepository.CreateAsync(node);
                
                // Update parent's child list if this node has a parent
                if (!string.IsNullOrEmpty(createdNode.ParentNodeId))
                {
                    var parentNode = await _mindmapNodeRepository.GetByIdAsync(createdNode.ParentNodeId);
                    if (parentNode != null)
                    {
                        if (parentNode.ChildNodeIds == null)
                            parentNode.ChildNodeIds = new List<string>();

                        if (!parentNode.ChildNodeIds.Contains(createdNode.NodeId))
                        {
                            parentNode.ChildNodeIds.Add(createdNode.NodeId);
                            parentNode.UpdatedAt = DateTime.UtcNow;
                            await _mindmapNodeRepository.UpdateAsync(parentNode);
                        }

                        // Tự động sắp xếp lại tất cả node con quanh parent để cân đối
                        await RearrangeChildrenPositionsAsync(createdNode.ParentNodeId, request.NoteId);
                    }
                }

                _logger.LogInformation($"MindmapNodeService.CreateNodeAsync: Node created in repository - NodeId: {createdNode.NodeId}, NoteId: {createdNode.NoteId}");

                var nodeResponse = new MindmapNodeResponses.MindmapNodeResponse
                {
                    NodeId = createdNode.NodeId,
                    NoteId = createdNode.NoteId,
                    Title = createdNode.Title,
                    Content = createdNode.Content,
                    ParentNodeId = createdNode.ParentNodeId,
                    ChildNodeIds = createdNode.ChildNodeIds ?? new List<string>(),
                    PositionX = createdNode.PositionX,
                    PositionY = createdNode.PositionY,
                    CreatedAt = createdNode.CreatedAt,
                    UpdatedAt = createdNode.UpdatedAt
                };

                return new MindmapNodeResponses.CreateMindmapNodeResponse
                {
                    Node = nodeResponse,
                    Message = "Mindmap node created successfully"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating mindmap node");
                throw;
            }
        }

        /// <summary>
        /// Update an existing mindmap node
        /// </summary>
        public async Task<MindmapNodeResponses.UpdateMindmapNodeResponse> UpdateNodeAsync(MindmapNodeRequests.UpdateMindmapNodeRequest request)
        {
            try
            {
                // First, get the existing node
                var existingNode = await _mindmapNodeRepository.GetByIdAsync(request.NodeId);
                var originalParentId = existingNode.ParentNodeId;
                if (existingNode == null)
                    return null;

                bool hasChanges = false;

                // Update only the provided fields and track if any changes were made
                if (!string.IsNullOrEmpty(request.Title) && request.Title != existingNode.Title)
                {
                    existingNode.Title = request.Title;
                    hasChanges = true;
                }

                if (!string.IsNullOrEmpty(request.Content) && request.Content != existingNode.Content)
                {
                    existingNode.Content = request.Content;
                    hasChanges = true;
                }

                if (!string.IsNullOrEmpty(request.ParentNodeId) && request.ParentNodeId != existingNode.ParentNodeId)
                {
                    existingNode.ParentNodeId = request.ParentNodeId;
                    hasChanges = true;
                }

                // Only update the UpdatedAt timestamp if there were actual changes
                if (hasChanges)
                {
                    existingNode.UpdatedAt = DateTime.UtcNow;
                }

                var updatedNode = await _mindmapNodeRepository.UpdateAsync(existingNode);

                if (originalParentId != updatedNode.ParentNodeId)
                {
                    // Gỡ khỏi node cha cũ
                    if (!string.IsNullOrEmpty(originalParentId))
                    {
                        var oldParent = await _mindmapNodeRepository.GetByIdAsync(originalParentId);
                        if (oldParent?.ChildNodeIds?.Contains(updatedNode.NodeId) == true)
                        {
                            oldParent.ChildNodeIds.Remove(updatedNode.NodeId);
                            oldParent.UpdatedAt = DateTime.UtcNow;
                            await _mindmapNodeRepository.UpdateAsync(oldParent);
                        }
                    }

                    // Thêm vào node cha mới
                    if (!string.IsNullOrEmpty(updatedNode.ParentNodeId))
                    {
                        var newParent = await _mindmapNodeRepository.GetByIdAsync(updatedNode.ParentNodeId);
                        if (newParent != null)
                        {
                            newParent.ChildNodeIds ??= new List<string>();
                            if (!newParent.ChildNodeIds.Contains(updatedNode.NodeId))
                            {
                                newParent.ChildNodeIds.Add(updatedNode.NodeId);
                                newParent.UpdatedAt = DateTime.UtcNow;
                                await _mindmapNodeRepository.UpdateAsync(newParent);
                            }
                        }
                    }
                }

                var nodeResponse = new MindmapNodeResponses.MindmapNodeResponse
                {
                    NodeId = updatedNode.NodeId,
                    NoteId = updatedNode.NoteId,
                    Title = updatedNode.Title,
                    Content = updatedNode.Content,
                    ParentNodeId = updatedNode.ParentNodeId,
                    ChildNodeIds = updatedNode.ChildNodeIds ?? new List<string>(),
                    PositionX = updatedNode.PositionX,
                    PositionY = updatedNode.PositionY,
                    CreatedAt = updatedNode.CreatedAt,
                    UpdatedAt = updatedNode.UpdatedAt
                };

                return new MindmapNodeResponses.UpdateMindmapNodeResponse
                {
                    Node = nodeResponse,
                    Message = "Mindmap node updated successfully"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating mindmap node: {NodeId}", request.NodeId);
                throw;
            }
        }

        /// <summary>
        /// Delete a mindmap node
        /// </summary>
        public async Task<MindmapNodeResponses.DeleteMindmapNodeResponse> DeleteNodeAsync(string nodeId)
        {
            try
            {
                var existingNode = await _mindmapNodeRepository.GetByIdAsync(nodeId);

                if (existingNode == null)
                {
                    return new MindmapNodeResponses.DeleteMindmapNodeResponse
                    {
                        Success = false,
                        Message = "Node not found"
                    };
                }

                // 1. Đệ quy xoá toàn bộ node con nếu có
                if (existingNode.ChildNodeIds != null && existingNode.ChildNodeIds.Count > 0)
                {
                    foreach (var childId in existingNode.ChildNodeIds.ToList())
                    {
                        var childDeleteResult = await DeleteNodeAsync(childId);
                        if (!childDeleteResult.Success)
                        {
                            _logger.LogWarning("Failed to delete child node: {ChildId}", childId);
                        }
                    }
                }

                // 2. Cập nhật lại node cha nếu có
                if (!string.IsNullOrEmpty(existingNode.ParentNodeId))
                {
                    var parentNode = await _mindmapNodeRepository.GetByIdAsync(existingNode.ParentNodeId);
                    if (parentNode != null && parentNode.ChildNodeIds != null)
                    {
                        parentNode.ChildNodeIds.Remove(nodeId);
                        parentNode.UpdatedAt = DateTime.UtcNow;
                        await _mindmapNodeRepository.UpdateAsync(parentNode);
                    }
                }

                // 3. Xoá node hiện tại
                var deleteResult = await _mindmapNodeRepository.DeleteAsync(nodeId);

                return new MindmapNodeResponses.DeleteMindmapNodeResponse
                {
                    Success = deleteResult,
                    Message = deleteResult ? "Node deleted successfully" : "Failed to delete node"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting mindmap node: {NodeId}", nodeId);
                throw;
            }
        }

        /// <summary>
        /// Update node position
        /// </summary>
        public async Task<bool> UpdateNodePositionAsync(string nodeId, float? x, float? y)
        {
            try
            {
                _logger.LogInformation($"[DEBUG] Called UpdateNodePositionAsync with nodeId={nodeId}, x={x}, y={y}");
                var node = await _mindmapNodeRepository.GetByIdAsync(nodeId);
                if (node == null || string.IsNullOrEmpty(node.NodeId))
                {
                    _logger.LogError($"[ERROR] node is null or missing NodeId: node={node}, nodeId={node?.NodeId}");
                    return false;
                }

                _logger.LogInformation($"[DEBUG] UpdatePositionFieldsAsync: nodeId={nodeId}, x={x}, y={y}");
                await _mindmapNodeRepository.UpdatePositionFieldsAsync(nodeId, x, y, DateTime.UtcNow);
                return true;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating node position: {NodeId}", nodeId);
                return false;
            }
        }

        /// <summary>
        /// Update node parent and recalculate position
        /// </summary>
        public async Task<MindmapNodeResponses.UpdateMindmapNodeResponse> UpdateNodeParentAsync(string nodeId, string newParentId)
        {
            try
            {
                _logger.LogInformation($"[UpdateParent] 🔄 Bắt đầu cập nhật parent cho NodeId: {nodeId}");

                var node = await _mindmapNodeRepository.GetByIdAsync(nodeId);
                if (node == null)
                {
                    _logger.LogError($"[UpdateParent] ❌ NodeId {nodeId} không tồn tại");
                    return null;
                }

                var oldParentId = node.ParentNodeId;
                _logger.LogInformation($"[UpdateParent] 📍 Parent cũ: {oldParentId ?? "null"}, Parent mới: {newParentId ?? "null"}");

                if (oldParentId == newParentId)
                {
                    _logger.LogInformation($"[UpdateParent] ⚠️ Không có thay đổi nào về parent, bỏ qua cập nhật.");
                    return new MindmapNodeResponses.UpdateMindmapNodeResponse
                    {
                        Node = new MindmapNodeResponses.MindmapNodeResponse { NodeId = nodeId, ParentNodeId = newParentId },
                        Message = "No change in parent"
                    };
                }

                // Tính toán vị trí mới cho node khi đổi parent
                var (newPositionX, newPositionY) = await CalculatePositionForParentChangeAsync(nodeId, newParentId, node.NoteId);
                
                // Cập nhật parent và vị trí mới
                node.ParentNodeId = newParentId;
                node.PositionX = newPositionX;
                node.PositionY = newPositionY;
                node.UpdatedAt = DateTime.UtcNow;
                await _mindmapNodeRepository.UpdateAsync(node);
                _logger.LogInformation($"[UpdateParent] ✅ Đã cập nhật parent mới và vị trí cho Node {nodeId}: ({newPositionX}, {newPositionY})");

                // Gỡ khỏi parent cũ nếu có
                if (!string.IsNullOrEmpty(oldParentId))
                {
                    var oldParent = await _mindmapNodeRepository.GetByIdAsync(oldParentId);
                    if (oldParent?.ChildNodeIds?.Contains(nodeId) == true)
                    {
                        oldParent.ChildNodeIds.Remove(nodeId);
                        oldParent.UpdatedAt = DateTime.UtcNow;
                        await _mindmapNodeRepository.UpdateAsync(oldParent);
                        _logger.LogInformation($"[UpdateParent] ➖ Đã gỡ Node {nodeId} khỏi ChildNodeIds của parent cũ {oldParentId}");
                    }
                    else
                    {
                        _logger.LogWarning($"[UpdateParent] ⚠️ Không tìm thấy NodeId trong ChildNodeIds của parent cũ hoặc parent không tồn tại.");
                    }
                }

                // Thêm vào parent mới nếu có
                if (!string.IsNullOrEmpty(newParentId))
                {
                    var newParent = await _mindmapNodeRepository.GetByIdAsync(newParentId);
                    if (newParent != null)
                    {
                        newParent.ChildNodeIds ??= new List<string>();
                        if (!newParent.ChildNodeIds.Contains(nodeId))
                        {
                            newParent.ChildNodeIds.Add(nodeId);
                            newParent.UpdatedAt = DateTime.UtcNow;
                            await _mindmapNodeRepository.UpdateAsync(newParent);
                            _logger.LogInformation($"[UpdateParent] ➕ Đã thêm Node {nodeId} vào ChildNodeIds của parent mới {newParentId}");
                        }
                        else
                        {
                            _logger.LogWarning($"[UpdateParent] ⚠️ Node {nodeId} đã tồn tại trong ChildNodeIds của parent mới.");
                        }
                    }
                    else
                    {
                        _logger.LogError($"[UpdateParent] ❌ Không tìm thấy parent mới với NodeId: {newParentId}");
                    }
                }

                _logger.LogInformation($"[UpdateParent] ✅ Cập nhật parent hoàn tất cho Node {nodeId}");

                // Tự động sắp xếp lại tất cả node con quanh parent mới để cân đối
                if (!string.IsNullOrEmpty(newParentId))
                {
                    await RearrangeChildrenPositionsAsync(newParentId, node.NoteId);
                }

                return new MindmapNodeResponses.UpdateMindmapNodeResponse
                {
                    Node = new MindmapNodeResponses.MindmapNodeResponse
                    {
                        NodeId = node.NodeId,
                        ParentNodeId = newParentId,
                        PositionX = newPositionX,
                        PositionY = newPositionY
                    },
                    Message = "Parent updated successfully"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating node parent: {NodeId}", nodeId);
                throw;
            }
        }

        /// <summary>
        /// Tính toán vị trí thông minh cho node mới với collision detection
        /// </summary>
        private async Task<(float positionX, float positionY)> CalculateSmartPositionAsync(MindmapNodeRequests.CreateMindmapNodeRequest request)
        {
            // Nếu đã có vị trí được cung cấp, sử dụng luôn
            if (request.PositionX.HasValue && request.PositionY.HasValue)
            {
                return (request.PositionX.Value, request.PositionY.Value);
            }

            // Nếu là root node (không có parent), đặt ở tâm
            if (string.IsNullOrEmpty(request.ParentNodeId))
            {
                return (0, 0);
            }

            // Lấy thông tin node cha
            var parentNode = await _mindmapNodeRepository.GetByIdAsync(request.ParentNodeId);
            if (parentNode == null)
            {
                // Fallback: đặt cách node cha 200px
                return (200, 200);
            }

            // Lấy tất cả nodes của note để kiểm tra collision
            var allNodes = await _mindmapNodeRepository.GetByNoteIdAsync(request.NoteId);
            var siblings = allNodes?.Where(n => n.ParentNodeId == request.ParentNodeId).ToList() ?? new List<MindmapNode>();
            var siblingCount = siblings.Count;

            // Các tham số cho Feynman AI style layout - tăng khoảng cách để tránh overlap
            const double baseRadius = 220.0; // Tăng từ 180 lên 220 để tránh overlap
            const double nodeSize = 120.0; // Tăng kích thước node để tính toán chính xác hơn
            const double minDistance = nodeSize * 1.8; // Tăng từ 1.4 lên 1.8 để đảm bảo không overlap
            const int maxAttempts = 16; // Tăng số lần thử

            double parentX = parentNode.PositionX ?? 0.0;
            double parentY = parentNode.PositionY ?? 0.0;

            // Thử các vị trí khác nhau cho đến khi tìm được vị trí không bị collision
            for (int attempt = 0; attempt < maxAttempts; attempt++)
            {
                double angle, radius;

                if (attempt == 0)
                {
                    // Lần đầu: phân bố đều theo hình tròn quanh parent
                    double angleStep = (2 * Math.PI) / Math.Max(siblingCount + 1, 8); // Tối thiểu 8 sector
                    angle = angleStep * siblingCount;
                    radius = baseRadius;
                }
                else if (attempt < 6)
                {
                    // Các lần thử đầu: thử các góc khác nhau với cùng bán kính
                    angle = (2 * Math.PI) / 6 * attempt;
                    radius = baseRadius;
                }
                else
                {
                    // Các lần thử sau: tăng bán kính dần dần
                    angle = (2 * Math.PI) / (maxAttempts - 6) * (attempt - 6);
                    radius = baseRadius + ((attempt - 5) * 60); // Tăng 60px mỗi lần để tránh overlap
                }

                double positionX = parentX + Math.Cos(angle) * radius;
                double positionY = parentY + Math.Sin(angle) * radius;

                // Kiểm tra collision với tất cả nodes hiện có
                bool hasCollision = false;
                foreach (var existingNode in allNodes)
                {
                    if (existingNode.PositionX.HasValue && existingNode.PositionY.HasValue)
                    {
                        double distance = Math.Sqrt(
                            Math.Pow(positionX - existingNode.PositionX.Value, 2) +
                            Math.Pow(positionY - existingNode.PositionY.Value, 2)
                        );

                        if (distance < minDistance)
                        {
                            hasCollision = true;
                            break;
                        }
                    }
                }

                if (!hasCollision)
                {
                    _logger.LogInformation($"Smart position calculation: Parent({parentX}, {parentY}) -> Child({positionX}, {positionY}) with {siblingCount} siblings, attempt {attempt + 1}");
                    return ((float)positionX, (float)positionY);
                }
            }

            // Fallback: đặt ở vị trí xa hơn với góc ngẫu nhiên
            double fallbackAngle = (2 * Math.PI) / maxAttempts * maxAttempts;
            double fallbackRadius = baseRadius + (maxAttempts * 60);
            double fallbackX = parentX + Math.Cos(fallbackAngle) * fallbackRadius;
            double fallbackY = parentY + Math.Sin(fallbackAngle) * fallbackRadius;

            _logger.LogWarning($"Could not find collision-free position after {maxAttempts} attempts, using fallback position: ({fallbackX}, {fallbackY})");
            return ((float)fallbackX, (float)fallbackY);
        }

        /// <summary>
        /// Tính toán vị trí mới cho node khi đổi parent
        /// </summary>
        private async Task<(float positionX, float positionY)> CalculatePositionForParentChangeAsync(string nodeId, string newParentId, string noteId)
        {
            // Nếu không có parent mới (trở thành root), đặt ở tâm
            if (string.IsNullOrEmpty(newParentId))
            {
                return (0, 0);
            }

            // Lấy thông tin parent mới
            var newParent = await _mindmapNodeRepository.GetByIdAsync(newParentId);
            if (newParent == null)
            {
                _logger.LogWarning($"New parent {newParentId} not found, using fallback position");
                return (200, 200);
            }

            // Lấy tất cả nodes của note để kiểm tra collision
            var allNodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
            var siblings = allNodes?.Where(n => n.ParentNodeId == newParentId && n.NodeId != nodeId).ToList() ?? new List<MindmapNode>();
            var siblingCount = siblings.Count;

            // Các tham số cho Feynman AI style layout - tăng khoảng cách để tránh overlap
            const double baseRadius = 220.0; // Tăng từ 180 lên 220 để tránh overlap
            const double nodeSize = 120.0; // Tăng kích thước node để tính toán chính xác hơn
            const double minDistance = nodeSize * 1.8; // Tăng từ 1.4 lên 1.8 để đảm bảo không overlap
            const int maxAttempts = 16; // Tăng số lần thử cho trường hợp đổi parent

            double parentX = newParent.PositionX ?? 0.0;
            double parentY = newParent.PositionY ?? 0.0;

            // Thử các vị trí khác nhau cho đến khi tìm được vị trí không bị collision
            for (int attempt = 0; attempt < maxAttempts; attempt++)
            {
                double angle, radius;

                if (attempt == 0)
                {
                    // Lần đầu: phân bố đều theo hình tròn quanh parent
                    double angleStep = (2 * Math.PI) / Math.Max(siblingCount + 1, 8); // Tối thiểu 8 sector
                    angle = angleStep * siblingCount;
                    radius = baseRadius;
                }
                else if (attempt < 8)
                {
                    // Các lần thử đầu: thử các góc khác nhau với cùng bán kính
                    angle = (2 * Math.PI) / 8 * attempt;
                    radius = baseRadius;
                }
                else
                {
                    // Các lần thử sau: tăng bán kính dần dần
                    angle = (2 * Math.PI) / (maxAttempts - 8) * (attempt - 8);
                    radius = baseRadius + ((attempt - 7) * 60); // Tăng 60px mỗi lần để tránh overlap
                }

                double positionX = parentX + Math.Cos(angle) * radius;
                double positionY = parentY + Math.Sin(angle) * radius;

                // Kiểm tra collision với tất cả nodes hiện có (trừ chính node này)
                bool hasCollision = false;
                foreach (var existingNode in allNodes)
                {
                    if (existingNode.NodeId != nodeId && existingNode.PositionX.HasValue && existingNode.PositionY.HasValue)
                    {
                        double distance = Math.Sqrt(
                            Math.Pow(positionX - existingNode.PositionX.Value, 2) +
                            Math.Pow(positionY - existingNode.PositionY.Value, 2)
                        );

                        if (distance < minDistance)
                        {
                            hasCollision = true;
                            break;
                        }
                    }
                }

                if (!hasCollision)
                {
                    _logger.LogInformation($"Parent change position calculation: NewParent({parentX}, {parentY}) -> Node({positionX}, {positionY}) with {siblingCount} siblings, attempt {attempt + 1}");
                    return ((float)positionX, (float)positionY);
                }
            }

            // Fallback: đặt ở vị trí xa hơn với góc ngẫu nhiên
            double fallbackAngle = (2 * Math.PI) / maxAttempts * maxAttempts;
            double fallbackRadius = baseRadius + (maxAttempts * 60);
            double fallbackX = parentX + Math.Cos(fallbackAngle) * fallbackRadius;
            double fallbackY = parentY + Math.Sin(fallbackAngle) * fallbackRadius;

            _logger.LogWarning($"Could not find collision-free position for parent change after {maxAttempts} attempts, using fallback position: ({fallbackX}, {fallbackY})");
            return ((float)fallbackX, (float)fallbackY);
        }

        /// <summary>
        /// Tự động sắp xếp lại tất cả node con quanh parent để có layout cân đối
        /// </summary>
        private async Task RearrangeChildrenPositionsAsync(string parentNodeId, string noteId)
        {
            try
            {
                _logger.LogInformation($"[Rearrange] 🔄 Bắt đầu sắp xếp lại node con quanh parent {parentNodeId}");

                // Lấy parent node
                var parentNode = await _mindmapNodeRepository.GetByIdAsync(parentNodeId);
                if (parentNode == null)
                {
                    _logger.LogWarning($"[Rearrange] ❌ Không tìm thấy parent node {parentNodeId}");
                    return;
                }

                // Lấy tất cả node con của parent này
                var allNodes = await _mindmapNodeRepository.GetByNoteIdAsync(noteId);
                var children = allNodes?.Where(n => n.ParentNodeId == parentNodeId).ToList() ?? new List<MindmapNode>();
                
                if (children.Count <= 1)
                {
                    _logger.LogInformation($"[Rearrange] ⚠️ Parent {parentNodeId} chỉ có {children.Count} node con, không cần sắp xếp lại");
                    return;
                }

                _logger.LogInformation($"[Rearrange] 📊 Sắp xếp lại {children.Count} node con quanh parent {parentNodeId}");

                // Các tham số cho Feynman AI style layout - tăng khoảng cách để tránh overlap
                const double baseRadius = 220.0; // Tăng từ 180 lên 220 để tránh overlap
                const double nodeSize = 120.0; // Tăng kích thước node để tính toán chính xác hơn
                const double minDistance = nodeSize * 1.8; // Tăng từ 1.4 lên 1.8 để đảm bảo không overlap

                double parentX = parentNode.PositionX ?? 0.0;
                double parentY = parentNode.PositionY ?? 0.0;

                // Tính toán vị trí mới cho từng node con
                for (int i = 0; i < children.Count; i++)
                {
                    var child = children[i];
                    
                    // Tính góc đều đặn quanh parent
                    double angleStep = (2 * Math.PI) / children.Count;
                    double angle = angleStep * i;
                    double radius = baseRadius;

                    // Tính vị trí mới
                    double newPositionX = parentX + Math.Cos(angle) * radius;
                    double newPositionY = parentY + Math.Sin(angle) * radius;

                    // Kiểm tra collision với các node khác (trừ chính node này)
                    bool hasCollision = false;
                    foreach (var otherNode in allNodes)
                    {
                        if (otherNode.NodeId != child.NodeId && 
                            otherNode.PositionX.HasValue && 
                            otherNode.PositionY.HasValue)
                        {
                            double distance = Math.Sqrt(
                                Math.Pow(newPositionX - otherNode.PositionX.Value, 2) +
                                Math.Pow(newPositionY - otherNode.PositionY.Value, 2)
                            );

                            if (distance < minDistance)
                            {
                                hasCollision = true;
                                break;
                            }
                        }
                    }

                    // Nếu có collision, thử tăng bán kính
                    if (hasCollision)
                    {
                        for (int attempt = 1; attempt <= 5; attempt++)
                        {
                            double adjustedRadius = baseRadius + (attempt * 60);
                            newPositionX = parentX + Math.Cos(angle) * adjustedRadius;
                            newPositionY = parentY + Math.Sin(angle) * adjustedRadius;

                            hasCollision = false;
                            foreach (var otherNode in allNodes)
                            {
                                if (otherNode.NodeId != child.NodeId && 
                                    otherNode.PositionX.HasValue && 
                                    otherNode.PositionY.HasValue)
                                {
                                    double distance = Math.Sqrt(
                                        Math.Pow(newPositionX - otherNode.PositionX.Value, 2) +
                                        Math.Pow(newPositionY - otherNode.PositionY.Value, 2)
                                    );

                                    if (distance < minDistance)
                                    {
                                        hasCollision = true;
                                        break;
                                    }
                                }
                            }

                            if (!hasCollision) break;
                        }
                    }

                    // Cập nhật vị trí mới cho node con
                    child.PositionX = (float)newPositionX;
                    child.PositionY = (float)newPositionY;
                    child.UpdatedAt = DateTime.UtcNow;
                    await _mindmapNodeRepository.UpdateAsync(child);

                    _logger.LogInformation($"[Rearrange] ✅ Node {child.NodeId} được sắp xếp lại tại ({newPositionX}, {newPositionY})");
                }

                _logger.LogInformation($"[Rearrange] ✅ Hoàn tất sắp xếp lại {children.Count} node con quanh parent {parentNodeId}");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"[Rearrange] ❌ Lỗi khi sắp xếp lại node con quanh parent {parentNodeId}");
            }
        }
    }
}
