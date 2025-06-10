using System.ComponentModel.DataAnnotations;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Common.Requests;

public class AtomRequests
{
    public class GetAllAtomsRequest
    {
        // No parameters needed for getting all atoms
    }

    public class GetAtomsByUserRequest
    {
        [Required]
        [JsonPropertyName("userId")]
        public string UserId { get; set; }
    }

    public class CreateAtomRequest
    {
        [Required]
        [JsonPropertyName("userId")]
        public string UserId { get; set; }

        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }

        [JsonPropertyName("title")]
        public string Title { get; set; }

        [Required]
        [JsonPropertyName("content")]
        public string Content { get; set; }

        [JsonPropertyName("type")]
        public string Type { get; set; } = "concept";
        
        [JsonPropertyName("importanceScore")]
        public decimal? ImportanceScore { get; set; } = 0.5m;
        
        [JsonPropertyName("difficultyScore")]
        public decimal? DifficultyScore { get; set; } = 0.5m;
        
        [JsonPropertyName("tags")]
        public List<string> Tags { get; set; } = new List<string>();
    }

    public class UpdateAtomRequest
    {
        [Required]
        [JsonPropertyName("atomId")]
        public string AtomId { get; set; }

        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }
        
        [JsonPropertyName("title")]
        public string Title { get; set; }
        
        [JsonPropertyName("content")]
        public string Content { get; set; }
        
        [JsonPropertyName("type")]
        public string Type { get; set; }
        
        [JsonPropertyName("importanceScore")]
        public decimal? ImportanceScore { get; set; }
        
        [JsonPropertyName("difficultyScore")]
        public decimal? DifficultyScore { get; set; }
        
        [JsonPropertyName("tags")]
        public List<string> Tags { get; set; } = new List<string>();
    }

    public class DeleteAtomRequest
    {
        [Required]
        [JsonPropertyName("atomId")]
        public string AtomId { get; set; }
    }

    public class ExtractAtomsRequest
    {
        [Required]
        [JsonPropertyName("userId")]
        public string UserId { get; set; }

        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }

        [Required]
        [JsonPropertyName("content")]
        public string Content { get; set; }

        [JsonPropertyName("chunkSize")]
        public int? ChunkSize { get; set; }

        [JsonPropertyName("chunkOverlap")]
        public int? ChunkOverlap { get; set; }

        /// <summary>
        /// Calculate optimal chunk size based on content length
        /// </summary>
        /// <returns>Optimal chunk size for the content</returns>
        public int GetOptimalChunkSize()
        {
            if (ChunkSize.HasValue) return ChunkSize.Value;

            var contentLength = Content?.Length ?? 0;

            return contentLength switch
            {
                < 2000 => 400,   // Short note
                < 5000 => 600,   // Medium note
                < 10000 => 800,  // Long note
                _ => 1000        // Very long note
            };
        }

        /// <summary>
        /// Calculate optimal chunk overlap based on chunk size
        /// </summary>
        /// <returns>Optimal chunk overlap (12.5% of chunk size, minimum 50)</returns>
        public int GetOptimalChunkOverlap()
        {
            if (ChunkOverlap.HasValue) return ChunkOverlap.Value;

            var chunkSize = GetOptimalChunkSize();
            return Math.Max(50, chunkSize / 8); // 12.5% overlap, minimum 50
        }
    }

    public class SaveExtractedAtomsRequest
    {
        [Required]
        [JsonPropertyName("userId")]
        public string UserId { get; set; }

        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }

        [Required]
        [JsonPropertyName("atoms")]
        public List<ExtractedAtomData> Atoms { get; set; } = new List<ExtractedAtomData>();
    }

    public class ExtractedAtomData
    {
        [JsonPropertyName("atomId")]
        public string AtomId { get; set; }
        
        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }
        
        [JsonPropertyName("title")]
        public string Title { get; set; }
        
        [JsonPropertyName("content")]
        public string Content { get; set; }
        
        [JsonPropertyName("type")]
        public string Type { get; set; }
        
        [JsonPropertyName("importanceScore")]
        public decimal? ImportanceScore { get; set; }
        
        [JsonPropertyName("difficultyScore")]
        public decimal? DifficultyScore { get; set; }
        
        [JsonPropertyName("tags")]
        public List<string> Tags { get; set; } = new List<string>();
    }

    public class BatchArchiveAtomsRequest
    {
        [JsonPropertyName("atomIds")]
        public List<string> AtomIds { get; set; }

        [JsonPropertyName("archive")]
        public bool Archive { get; set; }
    }
}
