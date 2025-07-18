namespace Common.Models
{
    /// <summary>
    /// Configuration for priority calculation weights and thresholds
    /// </summary>
    public class UnifiedPrioritySettings
    {
        /// <summary>
        /// Weight for urgency factor (how overdue the atom is)
        /// Default: 0.4
        /// </summary>
        public double UrgencyWeight { get; set; } = 0.4;

        /// <summary>
        /// Weight for difficulty factor (how much the user struggles)
        /// Default: 0.3
        /// </summary>
        public double DifficultyWeight { get; set; } = 0.3;

        /// <summary>
        /// Weight for progression factor (level advancement needs)
        /// Default: 0.2
        /// </summary>
        public double ProgressionWeight { get; set; } = 0.2;

        /// <summary>
        /// Weight for spaced repetition factor (optimal timing)
        /// Default: 0.1
        /// </summary>
        public double SpacedRepetitionWeight { get; set; } = 0.1;

        /// <summary>
        /// Maximum priority score (caps the final result)
        /// Default: 1.0
        /// </summary>
        public double MaxPriorityScore { get; set; } = 1.0;

        /// <summary>
        /// Minimum priority score (floor for the final result)
        /// Default: 0.0
        /// </summary>
        public double MinPriorityScore { get; set; } = 0.0;

        /// <summary>
        /// Hours after which an atom is considered overdue
        /// Default: 24 hours
        /// </summary>
        public double OverdueThresholdHours { get; set; } = 24.0;

        /// <summary>
        /// Multiplier for atoms that are significantly overdue
        /// Default: 2.0 (double priority)
        /// </summary>
        public double OverdueMultiplier { get; set; } = 2.0;

        /// <summary>
        /// Success rate threshold below which an atom is considered difficult
        /// Default: 0.6 (60% success rate)
        /// </summary>
        public double DifficultyThreshold { get; set; } = 0.6;

        /// <summary>
        /// Multiplier for atoms below difficulty threshold
        /// Default: 1.5
        /// </summary>
        public double DifficultyMultiplier { get; set; } = 1.5;
    }
}
