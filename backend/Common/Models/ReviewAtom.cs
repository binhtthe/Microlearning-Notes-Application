using System.Collections.Generic;
using Common.Enums;

namespace Common.Models;

public class ReviewAtom
{
    // Alias for AtomId to match SuperMemoService expectations
    public string Id => AtomId;
    
    public required string AtomId { get; set; }
    public required string UserId { get; set; }
    public string Title { get; set; } // Optional title field
    public required string Content { get; set; }
    public string Type { get; set; } = "concept";
    /// <summary>
    /// Importance score on a 5-point decimal scale (1.0=Low, 2.0=Below Average, 3.0=Medium, 4.0=Above Average, 5.0=High)
    /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
    /// Higher values indicate more critical atoms that should be prioritized for review
    /// </summary>
    public decimal? ImportanceScore { get; set; } = 3.0m;
    /// <summary>
    /// Difficulty score on a 5-point decimal scale (1.0=Very Easy, 2.0=Easy, 3.0=Medium, 4.0=Hard, 5.0=Very Hard)
    /// Supports 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)
    /// Higher values indicate more challenging atoms that require more frequent review
    /// </summary>
    public decimal? DifficultyScore { get; set; } = 3.0m;
    public List<string> Tags { get; set; } = new List<string>();


    public required string CreatedAt { get; set; }
    public required string UpdatedAt { get; set; }
    public required string NoteId { get; set; }

    public ReviewData ReviewData { get; set; } = new();

    // Current review level for this atom (1, 2, or 3) - indicates which level this atom is due for
    public int ReviewLevel { get; set; } = 1;
}
