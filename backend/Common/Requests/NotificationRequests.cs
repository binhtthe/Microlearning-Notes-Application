using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace Common.Requests
{
    public class CreateNotificationRequest
    {
        [Required]
        public string UserId { get; set; }

        [Required]
        public string Type { get; set; } // STUDY_REMINDER, ACHIEVEMENT, CONTENT_UPDATE, PROGRESS_ALERT, SYSTEM

        [Required]
        public string SubType { get; set; }

        public string Priority { get; set; } = "MEDIUM";

        [Required]
        public string Title { get; set; }

        [Required]
        public string Body { get; set; }

        public string ActionText { get; set; }
        public string ActionUrl { get; set; }
        public Dictionary<string, object> Data { get; set; } = new Dictionary<string, object>();
        public DateTime? ScheduledFor { get; set; }
        public HashSet<string> DeliveryChannels { get; set; } = new HashSet<string> { "IN_APP" };
        public DateTime? ExpiresAt { get; set; }
        public string TemplateId { get; set; }
        public Dictionary<string, object> TemplateVariables { get; set; } = new Dictionary<string, object>();
    }

    public class UpdateNotificationRequest
    {
        public string Status { get; set; } // PENDING, SENT, READ, DISMISSED, FAILED
        public DateTime? ScheduledFor { get; set; }
        public DateTime? ExpiresAt { get; set; }
        public string Priority { get; set; }
        public HashSet<string> DeliveryChannels { get; set; }
    }

    public class MarkNotificationReadRequest
    {
        [Required]
        public string NotificationId { get; set; }
        [Required]
        public string UserId { get; set; }
        public DateTime? ReadAt { get; set; } = DateTime.UtcNow;
    }

    public class DismissNotificationRequest
    {
        [Required]
        public string NotificationId { get; set; }
        [Required]
        public string UserId { get; set; }
        public DateTime? DismissedAt { get; set; } = DateTime.UtcNow;
    }

    public class GetNotificationsRequest
    {
        public string UserId { get; set; }
        public string Type { get; set; }
        public string Status { get; set; }
        public string Priority { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public int Limit { get; set; } = 50;
        public string LastEvaluatedKey { get; set; }
        public bool IncludeRead { get; set; } = true;
        public bool IncludeDismissed { get; set; } = false;
    }

    public class CreateNotificationPreferenceRequest
    {
        [Required]
        public string UserId { get; set; }
        public GlobalNotificationSettingsRequest GlobalSettings { get; set; } = new GlobalNotificationSettingsRequest();
        public StudyReminderSettingsRequest StudyReminders { get; set; } = new StudyReminderSettingsRequest();
        public AchievementSettingsRequest Achievements { get; set; } = new AchievementSettingsRequest();
        public ContentUpdateSettingsRequest ContentUpdates { get; set; } = new ContentUpdateSettingsRequest();
        public ProgressAlertSettingsRequest ProgressAlerts { get; set; } = new ProgressAlertSettingsRequest();
        public SystemNotificationSettingsRequest SystemNotifications { get; set; } = new SystemNotificationSettingsRequest();
    }

    public class UpdateNotificationPreferenceRequest
    {
        public GlobalNotificationSettingsRequest GlobalSettings { get; set; }
        public StudyReminderSettingsRequest StudyReminders { get; set; }
        public AchievementSettingsRequest Achievements { get; set; }
        public ContentUpdateSettingsRequest ContentUpdates { get; set; }
        public ProgressAlertSettingsRequest ProgressAlerts { get; set; }
        public SystemNotificationSettingsRequest SystemNotifications { get; set; }
    }

    // Settings request classes
    public class GlobalNotificationSettingsRequest
    {
        public bool? Enabled { get; set; }
        public QuietHoursSettingsRequest QuietHours { get; set; }
        public int? MaxDailyNotifications { get; set; }
        public HashSet<string> DeliveryChannels { get; set; }
    }

    public class QuietHoursSettingsRequest
    {
        public bool? Enabled { get; set; }
        public string Start { get; set; }
        public string End { get; set; }
        public string Timezone { get; set; }
    }

    public class StudyReminderSettingsRequest
    {
        public bool? Enabled { get; set; }
        public bool? DailyReminder { get; set; }
        public bool? OverdueAlerts { get; set; }
        public bool? WeeklySummary { get; set; }
        public bool? GoalReminders { get; set; }
        public string ReminderTime { get; set; }
        public int? MaxDailyReminders { get; set; }
        public List<int> SnoozeOptions { get; set; }
    }

    public class AchievementSettingsRequest
    {
        public bool? Enabled { get; set; }
        public bool? StreakNotifications { get; set; }
        public bool? MilestoneNotifications { get; set; }
        public bool? MasteryNotifications { get; set; }
        public bool? DailyGoalNotifications { get; set; }
        public string CelebrationLevel { get; set; }
        public bool? ShareAchievements { get; set; }
    }

    public class ContentUpdateSettingsRequest
    {
        public bool? Enabled { get; set; }
        public bool? NoteCreated { get; set; }
        public bool? AtomsExtracted { get; set; }
        public bool? NoteUpdated { get; set; }
        public bool? ImportCompleted { get; set; }
        public bool? MindmapUpdated { get; set; }
        public string DeliveryMode { get; set; }
        public string DigestTime { get; set; }
    }

    public class ProgressAlertSettingsRequest
    {
        public bool? Enabled { get; set; }
        public bool? GoalAlerts { get; set; }
        public bool? StreakWarnings { get; set; }
        public bool? WeeklyReports { get; set; }
        public bool? MonthlyAnalytics { get; set; }
        public bool? DifficultyAlerts { get; set; }
        public bool? PlateauSuggestions { get; set; }
        public double? AlertThreshold { get; set; }
        public int? StreakWarningHours { get; set; }
        public string ReportDay { get; set; }
        public string ReportTime { get; set; }
    }

    public class SystemNotificationSettingsRequest
    {
        public bool? Enabled { get; set; }
        public bool? Maintenance { get; set; }
        public bool? FeatureUpdates { get; set; }
        public bool? SecurityAlerts { get; set; }
        public bool? ServiceStatus { get; set; }
        public bool? BackupConfirmations { get; set; }
        public bool? SubscriptionAlerts { get; set; }
        public bool? TermsUpdates { get; set; }
        public bool? CriticalOnly { get; set; }
    }

    public class ScheduleNotificationRequest
    {
        [Required]
        public string UserId { get; set; }
        [Required]
        public string Type { get; set; }
        [Required]
        public string SubType { get; set; }
        [Required]
        public DateTime ScheduledFor { get; set; }
        public Dictionary<string, object> TemplateVariables { get; set; } = new Dictionary<string, object>();
        public string Priority { get; set; } = "MEDIUM";
        public DateTime? ExpiresAt { get; set; }
    }

    public class BulkNotificationRequest
    {
        [Required]
        public List<string> UserIds { get; set; }
        [Required]
        public string Type { get; set; }
        [Required]
        public string SubType { get; set; }
        public string Priority { get; set; } = "MEDIUM";
        public Dictionary<string, object> TemplateVariables { get; set; } = new Dictionary<string, object>();
        public DateTime? ScheduledFor { get; set; }
        public DateTime? ExpiresAt { get; set; }
    }
}
