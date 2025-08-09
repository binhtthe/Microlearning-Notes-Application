using System;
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
        public string UserId { get; set; }
    }

    public class CreateAtomRequest
    {
        [Required]
        public string UserId { get; set; }
        public string NoteId { get; set; }
        public string Title { get; set; } // Optional - server will auto-generate if empty

        [Required]
        public string Content { get; set; }
        [JsonPropertyName("ParentAtomId")]
        public string? ParentAtomId { get; set; }
        public float? PositionX { get; set; }
        public float? PositionY { get; set; }
        public string Type { get; set; } = "concept";
        /// <summary>
        /// Importance score on a 5-point decimal scale (1.0=Low, 2.0=Below Average, 3.0=Medium, 4.0=Above Average, 5.0=High)
        /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
        /// </summary>
        public decimal? ImportanceScore { get; set; } = 3.0m;
        /// <summary>
        /// Difficulty score on a 5-point decimal scale (1.0=Very Easy, 2.0=Easy, 3.0=Medium, 4.0=Hard, 5.0=Very Hard)
        /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
        /// </summary>
        public decimal? DifficultyScore { get; set; } = 3.0m;
        public List<string> Tags { get; set; } = new List<string>();
    }

    public class UpdateAtomRequest
    {
        [Required]
        public string AtomId { get; set; }
        public string NoteId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string Type { get; set; }
        /// <summary>
        /// Importance score on a 5-point decimal scale (1.0=Low, 2.0=Below Average, 3.0=Medium, 4.0=Above Average, 5.0=High)
        /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
        /// </summary>
        public decimal? ImportanceScore { get; set; }
        /// <summary>
        /// Difficulty score on a 5-point decimal scale (1.0=Very Easy, 2.0=Easy, 3.0=Medium, 4.0=Hard, 5.0=Very Hard)
        /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
        /// </summary>
        public decimal? DifficultyScore { get; set; }
        public string Description { get; set; }
        public string ParentAtomId { get; set; }
        public List<string> Tags { get; set; } = new List<string>();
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
        public int? ChunkSize { get; set; }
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
        public string UserId { get; set; }
        public string NoteId { get; set; }

        [Required]
        public List<ExtractedAtomData> Atoms { get; set; } = new List<ExtractedAtomData>();
    }

    public class ExtractedAtomData
    {
        public string AtomId { get; set; }
        public string NoteId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string Type { get; set; }
        /// <summary>
        /// Importance score on a 5-point decimal scale (1.0=Low, 2.0=Below Average, 3.0=Medium, 4.0=Above Average, 5.0=High)
        /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
        /// </summary>
        public decimal? ImportanceScore { get; set; }
        /// <summary>
        /// Difficulty score on a 5-point decimal scale (1.0=Very Easy, 2.0=Easy, 3.0=Medium, 4.0=Hard, 5.0=Very Hard)
        /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
        /// </summary>
        public decimal? DifficultyScore { get; set; }
        public List<string> Tags { get; set; } = new List<string>();
    }

    public class BatchArchiveAtomsRequest
    {
        public List<string> AtomIds { get; set; }

        public bool Archive { get; set; }
    }

    public class BatchDeleteAtomsRequest
    {
        public List<string> AtomIds { get; set; }
    }

    public class SoftDeleteAtomRequest
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
    }

    public class RestoreAtomFromTrashRequest
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
    }

    public class PermanentlyDeleteAtomRequest
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
    }

    public class GetTrashAtomsRequest
    {
        public string UserId { get; set; }
    }

    public class EmptyTrashRequest
    {
        public string UserId { get; set; }
    }

    public class ExportAtomRequest
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
        public string Format { get; set; } // "docx", "pdf", "gdocs"
        public string AccessToken { get; set; } // For Google Docs export
    }

    public class UpdateAtomPositionRequest
    {
        public float? PositionX { get; set; }
        public float? PositionY { get; set; }
    }

    public class ArchiveAtomRequest
    {
        public bool Archive { get; set; } = true;
    }
}
