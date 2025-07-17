using Amazon.DynamoDBv2.DataModel;
using Common.Enums;
using System.Text.Json.Serialization;

namespace Common.Models;

[DynamoDBTable("Atoms")]
public class Atom
{
    [DynamoDBHashKey]
    public string AtomId { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; }
    public string NoteId { get; set; }
    public string Title { get; set; }
    public string Content { get; set; }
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
    public HashSet<string> Tags { get; set; } = new HashSet<string>();
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public bool IsArchived { get; set; }
    // Mindmap Structure
    [JsonPropertyName("ParentAtomId")]
    public string? ParentAtomId { get; set; }
    public List<string> ChildAtomIds { get; set; } = new();
    // Extended Information
    public string? Icon { get; set; }
    public string? Description { get; set; }

    // Legacy level-specific fields removed - now calculated from UnifiedAttempts table

    // Daily review tracking removed - now calculated from UnifiedAttempts table
    // - LastReviewedToday (calculated from attempt timestamps)

    // Priority-based review fields removed - calculated dynamically from UnifiedAttempts table
    // - Level1AttemptsUsed (calculated from attempt history)
    // - Level2Mastery (calculated from attempt results)
    // - Level3Mastery (calculated from attempt results)
    // - Priority (calculated dynamically from UnifiedAttempts table)

    // Legacy fields removed - now calculated from UnifiedAttempts table:
    // - Level (current level) - calculated from attempt history
    // - MasteryStatus - calculated from attempt results
    // - LevelContent - stored in UnifiedSessionQuestions table

    public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }
}
