using System;
using System.Collections.Generic;
using Common.Enums;
using System.Text.Json.Serialization;

namespace Common.Models;

public class Atom
{
    public string AtomId { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; }
    public string NoteId { get; set; }
    public string Title { get; set; } // Added title field
    public string Content { get; set; }
    public string Type { get; set; } = "concept";
    public decimal? ImportanceScore { get; set; } = 0.5m;
    public decimal? DifficultyScore { get; set; } = 0.5m;
    public int CurrentInterval { get; set; } = 1;
    public decimal EaseFactor { get; set; } = 2.5m;
    public int ReviewCount { get; set; } = 0;
    public string NextReviewDate { get; set; }
    public string LastReviewDate { get; set; }
    public HashSet<string> Tags { get; set; } = new HashSet<string>();
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    [JsonPropertyName("isArchived")]
    public bool IsArchived { get; set; }

    // Level-specific tracking for 3-level review system
    public AtomLevelStatus Level1Status { get; set; } = AtomLevelStatus.Active; // Start with Level 1 active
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

    public string NextLevel1ReviewDate { get; set; }
    public string NextLevel2ReviewDate { get; set; }
    public string NextLevel3ReviewDate { get; set; }

    // Overall mastery status
    public AtomMasteryStatus MasteryStatus { get; set; } = AtomMasteryStatus.NotStarted;

    // Level-specific content and assessment data
    public AtomLevelContent LevelContent { get; set; } = new();
}
