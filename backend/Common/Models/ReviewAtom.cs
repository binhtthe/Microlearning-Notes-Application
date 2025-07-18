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

    // Legacy fields removed - now calculated from UnifiedAttempts table:
    // - CurrentInterval (spaced repetition interval)
    // - EaseFactor (SuperMemo ease factor)
    // - ReviewCount (total review count)
    // - LastReviewDate (last review timestamp)
    public required string CreatedAt { get; set; }
    public required string UpdatedAt { get; set; }
    public required string NoteId { get; set; }
    
    // Legacy level-specific tracking removed - now calculated from UnifiedAttempts table:
    // - Level1Status, Level2Status, Level3Status (calculated from attempt results)
    // - Level1CorrectCount, Level1AttemptCount (calculated from attempt history)

    // Daily review tracking removed - now calculated from UnifiedAttempts table
    // - LastReviewedToday (calculated from attempt timestamps)

    // Priority-based review fields removed - calculated dynamically from UnifiedAttempts table
    // - Level1AttemptsUsed (calculated from attempt history)
    // - Level2Mastery (calculated from attempt results)
    // - Level3Mastery (calculated from attempt results)
    // - Priority (calculated dynamically from UnifiedAttempts table)

    // Legacy fields removed - now calculated from UnifiedAttempts table:
    // - Level (current level) - calculated from attempt progression
    // - MasteryStatus (overall mastery status) - calculated from attempt results
    // - LevelContent (level-specific content) - stored in UnifiedSessionQuestions

    // Add the missing properties
    public ReviewSchedule ReviewSchedule { get; set; } = new();
    public ReviewData ReviewData { get; set; } = new();

    // Current review level for this atom (1, 2, or 3) - indicates which level this atom is due for
    public int ReviewLevel { get; set; } = 1;
}
