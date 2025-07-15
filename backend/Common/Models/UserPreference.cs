using System;

namespace Common.Models;

public class UserPreference
{
    public string UserId { get; set; } = string.Empty;
    public int OptimalStudyTimes { get; set; } = 0;
    public string ReviewDifficulty { get; set; } = "medium";
    public int DailyReviewGoal { get; set; } = 10;
    public string NotificationSettings { get; set; } = "all";
    public string LearningStyle { get; set; } = "visual";
    public string ReviewMode { get; set; } = "spaced";
    public bool AutoExtractAtoms { get; set; } = true;
    public string Theme { get; set; } = "auto";
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
} 