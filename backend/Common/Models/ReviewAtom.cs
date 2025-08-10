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

    // Enhanced level statistics from UnifiedAttempts table
    public AtomLevelStatistics LevelStatistics { get; set; } = new();

    // Today's review status for UI display
    /// <summary>
    /// Today's review status: "not_reviewed", "completed", "failed", "reviewed"
    /// </summary>
    public string TodayReviewStatus { get; set; } = "not_reviewed";

    /// <summary>
    /// Whether the atom was completed today
    /// </summary>
    public bool TodayReviewCompleted { get; set; } = false;

    /// <summary>
    /// If failed today, which level it failed at (1, 2, or 3)
    /// </summary>
    public int? TodayFailedAtLevel { get; set; }
}

/// <summary>
/// Comprehensive level statistics aggregated from UnifiedAttempts, UnifiedReviewSessions, and UnifiedSessionQuestions tables
/// </summary>
public class AtomLevelStatistics
{
    // Level 1 Statistics
    public int Level1AttemptCount { get; set; } = 0;
    public int Level1CorrectCount { get; set; } = 0;
    public string LastLevel1QuestionType { get; set; }
    public string LastLevel1Date { get; set; }
    public int BestLevel1Score { get; set; } = 0;
    public double Level1Mastery { get; set; } = 0.0; // 0.0 to 1.0

    // Level 2 Statistics
    public string LastLevel2QuestionType { get; set; }
    public string LastLevel2Date { get; set; }
    public int BestLevel2Score { get; set; } = 0;
    public double Level2Mastery { get; set; } = 0.0; // 0.0 to 1.0
    public bool Level3Unlocked { get; set; } = false;

    // Level 3 Statistics
    public string LastLevel3QuestionType { get; set; }
    public string LastLevel3Date { get; set; }
    public int LastLevel3Score { get; set; } = 0;
    public double Level3Mastery { get; set; } = 0.0; // 0.0 to 1.0
    public bool Level3Mastered { get; set; } = false;

    // Overall Mastery
    public bool HasAchievedFullMastery { get; set; } = false;

    // Progression Status
    public string Level1Status { get; set; } = "not_started"; // not_started, in_progress, completed, failed
    public string Level2Status { get; set; } = "locked"; // locked, not_started, in_progress, completed, failed
    public string Level3Status { get; set; } = "locked"; // locked, not_started, in_progress, completed, failed

    // Current progression state
    public int CurrentLevel { get; set; } = 1; // 1, 2, or 3
    public int MaxLevel { get; set; } = 3;
    public string LastReviewDate { get; set; }

    // Next review level information
    public int NextReviewLevel { get; set; } = 1; // The level that will be presented next (1, 2, 3, or 0 for completed)
    public string NextReviewLevelText { get; set; } = "Level 1"; // Display text for next review level
    public string NextReviewStatusReason { get; set; } = ""; // Reason why this level is next
    public bool IsFullyCompleted { get; set; } = false; // True if all levels are completed

    // Calculated mastery percentage for display (0-100)
    public int MasteryPercentage => (int)((Level1Mastery + Level2Mastery + Level3Mastery) / 3.0 * 100);
}
