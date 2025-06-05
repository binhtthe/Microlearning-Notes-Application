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
        
        [JsonPropertyName("content")]
        public string Content { get; set; }
        
        [JsonPropertyName("type")]
        public string Type { get; set; }
        
        [JsonPropertyName("importanceScore")]
        public decimal? ImportanceScore { get; set; }
        
        [JsonPropertyName("difficultyScore")]
        public decimal? DifficultyScore { get; set; }
        
        [JsonPropertyName("tags")]
        public List<string> Tags { get; set; }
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
        public int ChunkSize { get; set; } = 800;
        
        [JsonPropertyName("chunkOverlap")]
        public int ChunkOverlap { get; set; } = 100;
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
}
