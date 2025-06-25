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
    public decimal? ImportanceScore { get; set; } = 0.5m;
    public decimal? DifficultyScore { get; set; } = 0.5m;
    public int CurrentInterval { get; set; } = 1;
    public decimal EaseFactor { get; set; } = 2.5m;
    public int ReviewCount { get; set; } = 0;
    public required string LastReviewDate { get; set; }
    public List<string> Tags { get; set; } = new List<string>();
    public required string CreatedAt { get; set; }
    public required string UpdatedAt { get; set; }
    public required string NoteId { get; set; }
    
    // Level-specific tracking for 3-level review system
    public AtomLevelStatus Level1Status { get; set; } = AtomLevelStatus.Locked;
    public AtomLevelStatus Level2Status { get; set; } = AtomLevelStatus.Locked;
    public AtomLevelStatus Level3Status { get; set; } = AtomLevelStatus.Locked;

    public int Level1CorrectCount { get; set; } = 0;
    public int Level2CorrectCount { get; set; } = 0;
    public int Level3CorrectCount { get; set; } = 0;

    public int Level1AttemptCount { get; set; } = 0;
    public int Level2AttemptCount { get; set; } = 0;
    public int Level3AttemptCount { get; set; } = 0;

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

    // Overall mastery status
    public AtomMasteryStatus MasteryStatus { get; set; } = AtomMasteryStatus.NotStarted;

    // Level-specific content and assessment data
    public AtomLevelContent LevelContent { get; set; } = new();

    // Add the missing properties
    public ReviewSchedule ReviewSchedule { get; set; } = new();
    public ReviewData ReviewData { get; set; } = new();

    // Current review level for this atom (1, 2, or 3) - indicates which level this atom is due for
    public int ReviewLevel { get; set; } = 1;
}
