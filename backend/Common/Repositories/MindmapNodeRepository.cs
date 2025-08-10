using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.Model;
using Common.Models;
using Microsoft.Extensions.Logging;

namespace Common.Repositories
{
    public class MindmapNodeRepository : IMindmapNodeRepository
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IDynamoDBContext _context;
        private readonly ILogger<MindmapNodeRepository> _logger;
        private readonly string _tableName;

        public MindmapNodeRepository(IAmazonDynamoDB dynamoDbClient, ILogger<MindmapNodeRepository> logger)
        {
            _dynamoDbClient = dynamoDbClient;
            _context = new DynamoDBContext(dynamoDbClient);
            _logger = logger;
            _tableName = Environment.GetEnvironmentVariable("MINDMAP_NODES_TABLE") ?? "MindmapNodes";
        }

        public async Task<MindmapNode> CreateAsync(MindmapNode node)
        {
            try
            {
                // Use PutItemAsync directly to ensure proper composite key handling
                var putRequest = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = new Dictionary<string, AttributeValue>
                    {
                        { "NoteId", new AttributeValue { S = node.NoteId } },
                        { "NodeId", new AttributeValue { S = node.NodeId } },
                        { "Title", new AttributeValue { S = node.Title ?? string.Empty } },
                        { "Content", new AttributeValue { S = node.Content ?? string.Empty } }
                    }
                };

                // Add optional fields if they have values
                if (!string.IsNullOrEmpty(node.ParentNodeId))
                {
                    putRequest.Item["ParentNodeId"] = new AttributeValue { S = node.ParentNodeId };
                }

                if (node.PositionX.HasValue)
                {
                    putRequest.Item["PositionX"] = new AttributeValue { N = node.PositionX.Value.ToString() };
                }

                if (node.PositionY.HasValue)
                {
                    putRequest.Item["PositionY"] = new AttributeValue { N = node.PositionY.Value.ToString() };
                }

                if (node.ChildNodeIds != null && node.ChildNodeIds.Count > 0)
                {
                    putRequest.Item["ChildNodeIds"] = new AttributeValue 
                    { 
                        L = node.ChildNodeIds.Select(id => new AttributeValue { S = id }).ToList() 
                    };
                }

                // Add timestamps
                putRequest.Item["CreatedAt"] = new AttributeValue { S = node.CreatedAt.ToString("o") };
                if (node.UpdatedAt.HasValue)
                {
                    putRequest.Item["UpdatedAt"] = new AttributeValue { S = node.UpdatedAt.Value.ToString("o") };
                }

                await _dynamoDbClient.PutItemAsync(putRequest);
                _logger?.LogInformation("Created mindmap node: {NodeId} for NoteId: {NoteId}", node.NodeId, node.NoteId);
                return node;
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Error creating mindmap node: {NodeId} for NoteId: {NoteId}", node.NodeId, node.NoteId);
                throw;
            }
        }

        public async Task<MindmapNode> GetByIdAsync(string nodeId)
        {
            try
            {
                // Since we need both NoteId and NodeId, we need to scan or use a GSI
                // For now, we'll use a scan with a filter (not optimal for production)
                var scanRequest = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = "NodeId = :nodeId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":nodeId", new AttributeValue { S = nodeId } }
                    }
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                
                if (response.Items.Count == 0)
                    return null;

                var item = response.Items[0];
                return new MindmapNode
                {
                    NoteId = item.ContainsKey("NoteId") ? item["NoteId"].S : null,
                    NodeId = item.ContainsKey("NodeId") ? item["NodeId"].S : null,
                    Title = item.ContainsKey("Title") ? item["Title"].S : string.Empty,
                    Content = item.ContainsKey("Content") ? item["Content"].S : string.Empty,
                    ParentNodeId = item.ContainsKey("ParentNodeId") ? item["ParentNodeId"].S : null,
                    PositionX = item.ContainsKey("PositionX") && float.TryParse(item["PositionX"].N, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var px) ? px : (float?)null,
                    PositionY = item.ContainsKey("PositionY") && float.TryParse(item["PositionY"].N, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var py) ? py : (float?)null,
                    ChildNodeIds = item.ContainsKey("ChildNodeIds") && item["ChildNodeIds"].L != null ? item["ChildNodeIds"].L.Select(x => x.S).ToList() : new List<string>(),
                    CreatedAt = item.ContainsKey("CreatedAt") && DateTime.TryParse(item["CreatedAt"].S, out var created) ? created : DateTime.UtcNow,
                    UpdatedAt = item.ContainsKey("UpdatedAt") && DateTime.TryParse(item["UpdatedAt"].S, out var updated) ? updated : (DateTime?)null
                };
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Error getting mindmap node by ID: {NodeId}", nodeId);
                throw;
            }
        }

        public async Task<List<MindmapNode>> GetByNoteIdAsync(string noteId)
        {
            try
            {
                var queryRequest = new QueryRequest
                {
                    TableName = _tableName,
                    KeyConditionExpression = "NoteId = :noteId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":noteId", new AttributeValue { S = noteId } }
                    }
                };

                var response = await _dynamoDbClient.QueryAsync(queryRequest);
                
                var nodes = new List<MindmapNode>();
                foreach (var item in response.Items)
                {
                    nodes.Add(new MindmapNode
                    {
                        NoteId = item.ContainsKey("NoteId") ? item["NoteId"].S : null,
                        NodeId = item.ContainsKey("NodeId") ? item["NodeId"].S : null,
                        Title = item.ContainsKey("Title") ? item["Title"].S : string.Empty,
                        Content = item.ContainsKey("Content") ? item["Content"].S : string.Empty,
                        ParentNodeId = item.ContainsKey("ParentNodeId") ? item["ParentNodeId"].S : null,
                        PositionX = item.ContainsKey("PositionX") && float.TryParse(item["PositionX"].N, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var px) ? px : (float?)null,
                        PositionY = item.ContainsKey("PositionY") && float.TryParse(item["PositionY"].N, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var py) ? py : (float?)null,
                        ChildNodeIds = item.ContainsKey("ChildNodeIds") && item["ChildNodeIds"].L != null ? item["ChildNodeIds"].L.Select(x => x.S).ToList() : new List<string>(),
                        CreatedAt = item.ContainsKey("CreatedAt") && DateTime.TryParse(item["CreatedAt"].S, out var created)
                            ? created
                            : DateTime.UtcNow,
                        UpdatedAt = item.ContainsKey("UpdatedAt") && DateTime.TryParse(item["UpdatedAt"].S, out var updated)
                            ? updated
                            : (DateTime?)null
                    });
                }

                _logger?.LogInformation("Retrieved {Count} mindmap nodes for note: {NoteId}", nodes.Count, noteId);
                return nodes;
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Error getting mindmap nodes by note ID: {NoteId}", noteId);
                throw;
            }
        }

        public async Task<MindmapNode> UpdateAsync(MindmapNode node)
        {
            try
            {
                // Use UpdateItemAsync directly for better control
                var updateRequest = new UpdateItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "NoteId", new AttributeValue { S = node.NoteId } },
                        { "NodeId", new AttributeValue { S = node.NodeId } }
                    },
                    UpdateExpression = "SET Title = :title, Content = :content, UpdatedAt = :updatedAt",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":title", new AttributeValue { S = node.Title ?? string.Empty } },
                        { ":content", new AttributeValue { S = node.Content ?? string.Empty } },
                        { ":updatedAt", new AttributeValue { S = DateTime.UtcNow.ToString("o") } }
                    }
                };

                // Add optional fields if they have values
                if (!string.IsNullOrEmpty(node.ParentNodeId))
                {
                    updateRequest.UpdateExpression += ", ParentNodeId = :parentNodeId";
                    updateRequest.ExpressionAttributeValues[":parentNodeId"] = new AttributeValue { S = node.ParentNodeId };
                }

                if (node.PositionX.HasValue)
                {
                    updateRequest.UpdateExpression += ", PositionX = :positionX";
                    updateRequest.ExpressionAttributeValues[":positionX"] = new AttributeValue { N = node.PositionX.Value.ToString() };
                }

                if (node.PositionY.HasValue)
                {
                    updateRequest.UpdateExpression += ", PositionY = :positionY";
                    updateRequest.ExpressionAttributeValues[":positionY"] = new AttributeValue { N = node.PositionY.Value.ToString() };
                }

                if (node.ChildNodeIds != null && node.ChildNodeIds.Count > 0)
                {
                    updateRequest.UpdateExpression += ", ChildNodeIds = :childNodeIds";
                    updateRequest.ExpressionAttributeValues[":childNodeIds"] = new AttributeValue 
                    { 
                        L = node.ChildNodeIds.Select(id => new AttributeValue { S = id }).ToList() 
                    };
                }

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                _logger?.LogInformation("Updated mindmap node: {NodeId} for NoteId: {NoteId}", node.NodeId, node.NoteId);
                return node;
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Error updating mindmap node: {NodeId} for NoteId: {NoteId}", node.NodeId, node.NoteId);
                throw;
            }
        }

        public async Task<bool> DeleteAsync(string nodeId)
        {
            try
            {
                // First get the node to get the NoteId
                var node = await GetByIdAsync(nodeId);
                if (node == null)
                    return false;

                await _context.DeleteAsync<MindmapNode>(node.NoteId, nodeId);
                _logger?.LogInformation("Deleted mindmap node: {NodeId}", nodeId);
                return true;
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Error deleting mindmap node: {NodeId}", nodeId);
                return false;
            }
        }

        public async Task<bool> UpdatePositionFieldsAsync(string nodeId, float? positionX, float? positionY, DateTime updatedAt)
        {
            try
            {
                // First get the node to get the NoteId
                var node = await GetByIdAsync(nodeId);
                if (node == null)
                    return false;

                var updateRequest = new UpdateItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "NoteId", new AttributeValue { S = node.NoteId } },
                        { "NodeId", new AttributeValue { S = nodeId } }
                    },
                    UpdateExpression = "SET UpdatedAt = :updatedAt",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":updatedAt", new AttributeValue { S = updatedAt.ToString("o") } }
                    }
                };

                if (positionX.HasValue)
                {
                    updateRequest.UpdateExpression += ", PositionX = :positionX";
                    updateRequest.ExpressionAttributeValues[":positionX"] = new AttributeValue { N = positionX.Value.ToString() };
                }

                if (positionY.HasValue)
                {
                    updateRequest.UpdateExpression += ", PositionY = :positionY";
                    updateRequest.ExpressionAttributeValues[":positionY"] = new AttributeValue { N = positionY.Value.ToString() };
                }

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                _logger?.LogInformation("Updated position for mindmap node: {NodeId}", nodeId);
                return true;
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Error updating position for mindmap node: {NodeId}", nodeId);
                return false;
            }
        }
    }
}
