using System;
using System.Collections.Generic;

namespace Common.Models
{
    /// <summary>
    /// Unified review session that supports all review levels (1, 2, 3) in a single session
    /// This is the proper model for daily unified review sessions
    /// </summary>
    public class UnifiedReviewSession
    {
        public string SessionId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string SessionType { get; set; } = "unified_mixed_levels";
        public string Status { get; set; } = "active"; // active, completed, paused, cancelled
        public DateTime CreatedAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public List<string> AtomsToReview { get; set; } = new List<string>();
        public int TotalAtoms { get; set; }
        public int CurrentAtomIndex { get; set; }
        public int CompletedAtoms { get; set; }
        public UnifiedSessionSettings Settings { get; set; } = new UnifiedSessionSettings();
        
        /// <summary>
        /// Track progress for each atom across all levels
        /// Key: AtomId, Value: AtomProgressInfo
        /// </summary>
        public Dictionary<string, AtomProgressInfo> AtomProgress { get; set; } = new Dictionary<string, AtomProgressInfo>();
        
        /// <summary>
        /// Daily session metadata
        /// </summary>
        public string SessionDate { get; set; } = DateTime.UtcNow.ToString("yyyy-MM-dd"); // UTC date for daily sessions
        public int EstimatedTimeMinutes { get; set; }
        public int ActualTimeMinutes { get; set; }
    }

    /// <summary>
    /// Settings specific to unified review sessions
    /// </summary>
    public class UnifiedSessionSettings
    {
        public bool ShowHints { get; set; } = true;
        public bool ShuffleOrder { get; set; } = false;
        public int? TimeLimitMinutes { get; set; }
        public int MaxAttemptsPerAtom { get; set; } = 3;
        public bool AutoProgressOnCorrect { get; set; } = true;
        
        /// <summary>
        /// Level-specific settings
        /// </summary>
        public Level1Settings Level1 { get; set; } = new Level1Settings();
        public Level2Settings Level2 { get; set; } = new Level2Settings();
        public Level3Settings Level3 { get; set; } = new Level3Settings();
    }

    /// <summary>
    /// Progress information for a specific atom in the unified session
    /// </summary>
    public class AtomProgressInfo
    {
        public string AtomId { get; set; } = string.Empty;
        public int CurrentReviewLevel { get; set; } // 1, 2, or 3
        public string ProgressionStatus { get; set; } = string.Empty; // NeedsRetry, ReadyForNext, etc.
        
        /// <summary>
        /// Track completion status for each level
        /// </summary>
        public bool Level1Completed { get; set; }
        public bool Level2Completed { get; set; }
        public bool Level3Completed { get; set; }
        
        /// <summary>
        /// Track attempts for each level
        /// </summary>
        public int Level1Attempts { get; set; }
        public int Level2Attempts { get; set; }
        public int Level3Attempts { get; set; }
        
        /// <summary>
        /// Last activity timestamp for this atom
        /// </summary>
        public DateTime LastActivity { get; set; } = DateTime.UtcNow;
    }

    /// <summary>
    /// Level 1 specific settings within unified session
    /// </summary>
    public class Level1Settings
    {
        public List<string> PreferredQuestionTypes { get; set; } = new List<string>();
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public bool EnableMultipleChoice { get; set; } = true;
        public bool EnableFillInBlank { get; set; } = true;
    }

    /// <summary>
    /// Level 2 specific settings within unified session
    /// </summary>
    public class Level2Settings
    {
        public int MaxCharacters { get; set; } = 1000;
        public int MinWords { get; set; } = 50;
        public bool UseAIEvaluation { get; set; } = true;
        public bool EnableFreeText { get; set; } = true;
        public bool EnableMultipleChoice { get; set; } = true;
    }

    /// <summary>
    /// Level 3 specific settings within unified session
    /// </summary>
    public class Level3Settings
    {
        public bool UseRAGContext { get; set; } = true;
        public string PreferredQuestionType { get; set; } = "scenario"; // scenario, analysis, application
        public int MaxContextLength { get; set; } = 2000;
        public bool EnableDeepAnalysis { get; set; } = true;
    }
}
