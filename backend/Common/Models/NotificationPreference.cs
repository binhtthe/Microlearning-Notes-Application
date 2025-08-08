using System;
using System.Collections.Generic;
using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    [DynamoDBTable("NotificationPreferences")]
    public class NotificationPreference
    {
        [DynamoDBHashKey("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty("GlobalSettings")]
        public GlobalNotificationSettings GlobalSettings { get; set; } = new GlobalNotificationSettings();

        [DynamoDBProperty("StudyReminders")]
        public StudyReminderSettings StudyReminders { get; set; } = new StudyReminderSettings();

        [DynamoDBProperty("Achievements")]
        public AchievementSettings Achievements { get; set; } = new AchievementSettings();

        [DynamoDBProperty("ContentUpdates")]
        public ContentUpdateSettings ContentUpdates { get; set; } = new ContentUpdateSettings();

        [DynamoDBProperty("ProgressAlerts")]
        public ProgressAlertSettings ProgressAlerts { get; set; } = new ProgressAlertSettings();

        [DynamoDBProperty("SystemNotifications")]
        public SystemNotificationSettings SystemNotifications { get; set; } = new SystemNotificationSettings();

        [DynamoDBProperty("CreatedAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("UpdatedAt")]
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }

    public class GlobalNotificationSettings
    {
        public bool Enabled { get; set; } = true;
        public QuietHoursSettings QuietHours { get; set; } = new QuietHoursSettings();
        public int MaxDailyNotifications { get; set; } = 10;
        public HashSet<string> DeliveryChannels { get; set; } = new HashSet<string> { "IN_APP" };
    }

    public class QuietHoursSettings
    {
        public bool Enabled { get; set; } = true;
        public string Start { get; set; } = "22:00";
        public string End { get; set; } = "07:00";
        public string Timezone { get; set; } = "UTC"; // Will be populated from UserProfile
    }

    public class StudyReminderSettings
    {
        public bool Enabled { get; set; } = true;
        public bool DailyReminder { get; set; } = true;
        public bool OverdueAlerts { get; set; } = true;
        public bool WeeklySummary { get; set; } = true;
        public bool GoalReminders { get; set; } = true;
        public string ReminderTime { get; set; } = "09:00"; // Default 9 AM
        public int MaxDailyReminders { get; set; } = 3;
        public List<int> SnoozeOptions { get; set; } = new List<int> { 15, 30, 60 }; // minutes
    }

    public class AchievementSettings
    {
        public bool Enabled { get; set; } = true;
        public bool StreakNotifications { get; set; } = true;
        public bool MilestoneNotifications { get; set; } = true;
        public bool MasteryNotifications { get; set; } = true;
        public bool DailyGoalNotifications { get; set; } = true;
        public string CelebrationLevel { get; set; } = "normal"; // minimal, normal, enthusiastic
        public bool ShareAchievements { get; set; } = false; // for future social features
    }

    public class ContentUpdateSettings
    {
        public bool Enabled { get; set; } = true;
        public bool NoteCreated { get; set; } = true;
        public bool AtomsExtracted { get; set; } = true;
        public bool NoteUpdated { get; set; } = false; // might be too frequent
        public bool ImportCompleted { get; set; } = true;
        public bool MindmapUpdated { get; set; } = true;
        public string DeliveryMode { get; set; } = "immediate"; // immediate, digest, daily
        public string DigestTime { get; set; } = "18:00";
    }

    public class ProgressAlertSettings
    {
        public bool Enabled { get; set; } = true;
        public bool GoalAlerts { get; set; } = true;
        public bool StreakWarnings { get; set; } = true;
        public bool WeeklyReports { get; set; } = true;
        public bool MonthlyAnalytics { get; set; } = true;
        public bool DifficultyAlerts { get; set; } = true;
        public bool PlateauSuggestions { get; set; } = true;
        public double AlertThreshold { get; set; } = 0.5; // 50% of goal before alerting
        public int StreakWarningHours { get; set; } = 18;
        public string ReportDay { get; set; } = "sunday";
        public string ReportTime { get; set; } = "19:00";
    }

    public class SystemNotificationSettings
    {
        public bool Enabled { get; set; } = true;
        public bool Maintenance { get; set; } = true;
        public bool FeatureUpdates { get; set; } = true;
        public bool SecurityAlerts { get; set; } = true; // Cannot be disabled
        public bool ServiceStatus { get; set; } = true;
        public bool BackupConfirmations { get; set; } = false;
        public bool SubscriptionAlerts { get; set; } = true;
        public bool TermsUpdates { get; set; } = true;
        public bool CriticalOnly { get; set; } = false; // Only critical system notifications
    }
}
