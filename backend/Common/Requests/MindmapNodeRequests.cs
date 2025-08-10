using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Common.Requests
{
    public static class MindmapNodeRequests
    {
        public class CreateMindmapNodeRequest
        {
            [Required]
            public string NoteId { get; set; }
            public string Title { get; set; }
            [Required]
            public string Content { get; set; }
            [JsonPropertyName("ParentNodeId")]
            public string? ParentNodeId { get; set; }
            public float? PositionX { get; set; }
            public float? PositionY { get; set; }
        }

        public class UpdateMindmapNodeRequest
        {
            [Required]
            public string NodeId { get; set; }
            public string Title { get; set; }
            public string Content { get; set; }
            [JsonPropertyName("ParentNodeId")]
            public string? ParentNodeId { get; set; }
        }

        public class UpdateNodePositionRequest
        {
            public float? PositionX { get; set; }
            public float? PositionY { get; set; }
        }

        public class UpdateNodeParentRequest
        {
            [JsonPropertyName("ParentNodeId")]
            public string? ParentNodeId { get; set; } // null to set as root node
        }
    }
}
