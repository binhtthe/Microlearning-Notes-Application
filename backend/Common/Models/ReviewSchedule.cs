namespace Common.Models;

// DEPRECATED: ReviewSchedule model removed
// Review scheduling data is now stored in UnifiedAttempts table
// This file is kept for backward compatibility during migration
// TODO: Remove this file after migration is complete

[Obsolete("ReviewSchedule is deprecated. Use UnifiedAttempts table for review data.")]
public class ReviewSchedule
{
    [Obsolete("IntervalDays is deprecated. Calculate from UnifiedAttempts.")]
    public int IntervalDays { get; set; } = 1;

    [Obsolete("EaseFactor is deprecated. Calculate from UnifiedAttempts.")]
    public double EaseFactor { get; set; } = 2.5;

    [Obsolete("ReviewCount is deprecated. Calculate from UnifiedAttempts.")]
    public int ReviewCount { get; set; } = 0;
}