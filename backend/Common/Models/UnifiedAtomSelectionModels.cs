using System;
using System.Collections.Generic;

namespace Common.Models
{
    /// <summary>
    /// Criteria for filtering atoms during selection
    /// </summary>
    public class UnifiedAtomSelectionCriteria
    {
        /// <summary>
        /// Filter by mastery level
        /// </summary>
        public List<string> MasteryLevels { get; set; } = new List<string>();

        /// <summary>
        /// Filter by current level (1, 2, 3)
        /// </summary>
        public List<int> CurrentLevels { get; set; } = new List<int>();

        /// <summary>
        /// Filter by difficulty score range
        /// </summary>
        public int? MinDifficultyScore { get; set; }
        public int? MaxDifficultyScore { get; set; }

        /// <summary>
        /// Filter by importance score range
        /// </summary>
        public int? MinImportanceScore { get; set; }
        public int? MaxImportanceScore { get; set; }

        /// <summary>
        /// Filter by success rate range
        /// </summary>
        public double? MinSuccessRate { get; set; }
        public double? MaxSuccessRate { get; set; }

        /// <summary>
        /// Filter by tags
        /// </summary>
        public List<string> RequiredTags { get; set; } = new List<string>();
        public List<string> ExcludedTags { get; set; } = new List<string>();

        /// <summary>
        /// Filter by note IDs
        /// </summary>
        public List<string> NoteIds { get; set; } = new List<string>();

        /// <summary>
        /// Only include atoms that are overdue
        /// </summary>
        public bool OnlyOverdue { get; set; } = false;

        /// <summary>
        /// Only include atoms that haven't been reviewed recently
        /// </summary>
        public int? MinHoursSinceLastReview { get; set; }

        /// <summary>
        /// Maximum atoms to return
        /// </summary>
        public int MaxAtoms { get; set; } = 15;

        /// <summary>
        /// Whether to apply priority ordering
        /// </summary>
        public bool UsePriorityOrdering { get; set; } = true;
    }

    /// <summary>
    /// Preview of atom selection without creating a session
    /// </summary>
    public class UnifiedAtomSelectionPreview
    {
        /// <summary>
        /// Atoms that would be selected
        /// </summary>
        public List<UnifiedAtomForReview> SelectedAtoms { get; set; } = new List<UnifiedAtomForReview>();

        /// <summary>
        /// Breakdown by starting level
        /// </summary>
        public Dictionary<int, int> AtomsByLevel { get; set; } = new Dictionary<int, int>();

        /// <summary>
        /// Breakdown by mastery level
        /// </summary>
        public Dictionary<string, int> AtomsByMastery { get; set; } = new Dictionary<string, int>();

        /// <summary>
        /// Average priority score of selected atoms
        /// </summary>
        public double AveragePriority { get; set; }

        /// <summary>
        /// Number of overdue atoms in selection
        /// </summary>
        public int OverdueCount { get; set; }

        /// <summary>
        /// Estimated session duration in minutes
        /// </summary>
        public int EstimatedDurationMinutes { get; set; }
    }

    /// <summary>
    /// Statistics about atom selection for a user
    /// </summary>
    public class UnifiedAtomSelectionStats
    {
        /// <summary>
        /// Total atoms available for review
        /// </summary>
        public int TotalAtoms { get; set; }

        /// <summary>
        /// Atoms due for review today
        /// </summary>
        public int DueToday { get; set; }

        /// <summary>
        /// Atoms overdue for review
        /// </summary>
        public int Overdue { get; set; }

        /// <summary>
        /// Atoms by current level
        /// </summary>
        public Dictionary<int, int> AtomsByLevel { get; set; } = new Dictionary<int, int>();

        /// <summary>
        /// Atoms by mastery level
        /// </summary>
        public Dictionary<string, int> AtomsByMastery { get; set; } = new Dictionary<string, int>();

        /// <summary>
        /// Atoms needing progression
        /// </summary>
        public int NeedingProgression { get; set; }

        /// <summary>
        /// Atoms struggling (low success rate)
        /// </summary>
        public int Struggling { get; set; }

        /// <summary>
        /// Atoms ready for maintenance review
        /// </summary>
        public int MaintenanceReady { get; set; }

        /// <summary>
        /// Average priority score across all atoms
        /// </summary>
        public double AveragePriority { get; set; }

        /// <summary>
        /// Highest priority atom score
        /// </summary>
        public double HighestPriority { get; set; }
    }
}
