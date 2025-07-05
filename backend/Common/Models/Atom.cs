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
    public int CurrentInterval { get; set; } = 1;
    public decimal EaseFactor { get; set; } = 2.5m;
    public int ReviewCount { get; set; } = 0;
    public string LastReviewDate { get; set; }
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

    public AtomLevelStatus Level1Status { get; set; } = AtomLevelStatus.Active;
    public AtomLevelStatus Level2Status { get; set; } = AtomLevelStatus.Locked;
    public AtomLevelStatus Level3Status { get; set; } = AtomLevelStatus.Locked;

    public int Level1CorrectCount { get; set; } = 0;
    // Level2CorrectCount and Level3CorrectCount removed - single attempt only

    public int Level1AttemptCount { get; set; } = 0;
    // Level2AttemptCount and Level3AttemptCount removed - single attempt only

    public string LastLevel1Date { get; set; }
    public string LastLevel2Date { get; set; }
    public string LastLevel3Date { get; set; }

    // Daily review tracking - tracks if atom was reviewed today (completed or failed)
    public string LastReviewedToday { get; set; } // ISO date string (YYYY-MM-DD) when atom was last reviewed

    // New priority-based review fields
    public int? Level1AttemptsUsed { get; set; } // Number of attempts used when Level 1 was completed
    public double? Level2Mastery { get; set; } // Mastery score when Level 2 was completed (0-100)
    public double? Level3Mastery { get; set; } // Mastery score when Level 3 was completed (0-100)
    public double Priority { get; set; } = 0.0; // Calculated priority for review scheduling
    public int Level { get; set; } = 1; // Current level (1, 2, or 3)

    public AtomMasteryStatus MasteryStatus { get; set; } = AtomMasteryStatus.NotStarted;
    public AtomLevelContent LevelContent { get; set; } = new();

    public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }
}
