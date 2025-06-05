using System.ComponentModel.DataAnnotations;
using System.Collections.Generic;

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
        public string UserId { get; set; }
    }

    public class CreateAtomRequest
    {
        [Required]
        public string UserId { get; set; }

        public string NoteId { get; set; }

        [Required]
        public string Content { get; set; }

        public string Type { get; set; } = "concept";
        public decimal? ImportanceScore { get; set; } = 0.5m;
        public decimal? DifficultyScore { get; set; } = 0.5m;
        public List<string> Tags { get; set; } = new List<string>();
    }

    public class UpdateAtomRequest
    {
        [Required]
        public string AtomId { get; set; }

        public string NoteId { get; set; }
        public string Content { get; set; }
        public string Type { get; set; }
        public decimal? ImportanceScore { get; set; }
        public decimal? DifficultyScore { get; set; }
        public List<string> Tags { get; set; }
    }

    public class DeleteAtomRequest
    {
        [Required]
        public string AtomId { get; set; }
    }

    public class ExtractAtomsRequest
    {
        [Required]
        public string UserId { get; set; }

        public string NoteId { get; set; }

        [Required]
        public string Content { get; set; }

        public int ChunkSize { get; set; } = 800;
        public int ChunkOverlap { get; set; } = 100;
    }

    public class SaveExtractedAtomsRequest
    {
        [Required]
        public string UserId { get; set; }

        public string NoteId { get; set; }

        [Required]
        public List<ExtractedAtomData> Atoms { get; set; } = new List<ExtractedAtomData>();
    }

    public class ExtractedAtomData
    {
        public string AtomId { get; set; }
        public string NoteId { get; set; }
        public string Content { get; set; }
        public string Type { get; set; }
        public decimal? ImportanceScore { get; set; }
        public decimal? DifficultyScore { get; set; }
        public List<string> Tags { get; set; } = new List<string>();
    }
}
