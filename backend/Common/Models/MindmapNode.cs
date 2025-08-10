using Amazon.DynamoDBv2.DataModel;
using System.Text.Json.Serialization;

namespace Common.Models
{
    [DynamoDBTable("MindmapNodes")]
    public class MindmapNode
    {
        [DynamoDBHashKey]
        public string NoteId { get; set; }
        [DynamoDBRangeKey]
        public string NodeId { get; set; } = Guid.NewGuid().ToString();

        // Basic content
        public string Title { get; set; }
        public string Content { get; set; }

        // Mindmap structure
        [JsonPropertyName("ParentNodeId")]
        public string? ParentNodeId { get; set; }

        public List<string> ChildNodeIds { get; set; } = new();

        // Position (for mindmap UI)
        public float? PositionX { get; set; }
        public float? PositionY { get; set; }

        // Metadata
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? UpdatedAt { get; set; }
    }
}
