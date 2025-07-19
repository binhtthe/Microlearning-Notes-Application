using System;
using System.Collections.Generic;
using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    [DynamoDBTable("Notes")]
    public class Note
    {
        [DynamoDBHashKey("NoteId")]
        public string NoteId { get; set; } = Guid.NewGuid().ToString();

        [DynamoDBRangeKey("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty]
        public string Title { get; set; }

        [DynamoDBProperty]
        public string Content { get; set; }

        [DynamoDBProperty]
        public string Format { get; set; } // cornell, zettelkasten, mindmap, plain

        [DynamoDBProperty]
        public HashSet<string> Tags { get; set; } = new HashSet<string>();

        [DynamoDBProperty]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty]
        public DateTime? UpdatedAt { get; set; } = null; // Should be null for newly created notes - only set when actually updated

        [DynamoDBProperty]
        public bool IsArchived { get; set; } = false;

        [DynamoDBProperty]
        public string SourceType { get; set; } // manual, imported, web, pdf

        [DynamoDBProperty]
        public string SourceUrl { get; set; }

        [DynamoDBProperty]
        public double QualityScore { get; set; }

        [DynamoDBProperty]
        public double KnowledgeDensity { get; set; }

        [DynamoDBProperty]
        public int WordCount { get; set; }

        [DynamoDBProperty]
        public int AtomCount { get; set; }

        [DynamoDBProperty]
        public string Mindmap {  get; set; }

        [DynamoDBProperty]
        public bool IsDeleted { get; set; } = false;

        [DynamoDBProperty]
        public DateTime? DeletedAt { get; set; }
        [DynamoDBProperty]
        public string? PublicId { get; set; }

        [DynamoDBProperty]
        public bool IsPublic { get; set; }
        [DynamoDBProperty]
        public bool AllowPublicComment { get; set; } = true;
    }
}