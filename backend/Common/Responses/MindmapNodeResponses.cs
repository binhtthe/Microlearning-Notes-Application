using System;
using System.Collections.Generic;

namespace Common.Responses
{
    public static class MindmapNodeResponses
    {
        public class MindmapNodeResponse
        {
            public string NodeId { get; set; }
            public string NoteId { get; set; }
            public string Title { get; set; }
            public string Content { get; set; }
            public string? ParentNodeId { get; set; }
            public List<string> ChildNodeIds { get; set; } = new List<string>();
            public float? PositionX { get; set; }
            public float? PositionY { get; set; }
    
            public DateTime CreatedAt { get; set; }
            public DateTime? UpdatedAt { get; set; }
            public List<MindmapNodeResponse> Children { get; set; } = new List<MindmapNodeResponse>();
        }

        public class MindmapTreeResponse
        {
            public string NoteId { get; set; }
            public List<MindmapNodeResponse> Tree { get; set; } = new List<MindmapNodeResponse>();
        }

        public class CreateMindmapNodeResponse
        {
            public MindmapNodeResponse Node { get; set; }
            public string Message { get; set; }
        }

        public class UpdateMindmapNodeResponse
        {
            public MindmapNodeResponse Node { get; set; }
            public string Message { get; set; }
        }

        public class DeleteMindmapNodeResponse
        {
            public bool Success { get; set; }
            public string Message { get; set; }
        }

        public class GetNodesResponse
        {
            public List<MindmapNodeResponse> Nodes { get; set; } = new List<MindmapNodeResponse>();
            public int TotalCount { get; set; }
        }

        public class UpdateNodePositionResponse
        {
            public string Message { get; set; }
        }

        public class UpdateNodeParentResponse
        {
            public MindmapNodeResponse Node { get; set; }
            public string Message { get; set; }
        }
    }
}
