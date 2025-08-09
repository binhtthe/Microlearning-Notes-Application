using System;
using System.Collections.Generic;
using Common.Models;

namespace Common.Responses
{
    public class NotificationResponse
    {
        public string NotificationId { get; set; }
        public string UserId { get; set; }
        public string Type { get; set; }
        public string SubType { get; set; }
        public string Priority { get; set; }
        public string Title { get; set; }
        public string Body { get; set; }
        public string ActionText { get; set; }
        public string ActionUrl { get; set; }
        public Dictionary<string, object> Data { get; set; }
        public DateTime ScheduledFor { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? SentAt { get; set; }
        public DateTime? ReadAt { get; set; }
        public string Status { get; set; }
        public HashSet<string> DeliveryChannels { get; set; }
        public DateTime? ExpiresAt { get; set; }
        public bool IsExpired { get; set; }
        public bool IsHighPriority { get; set; }
        public bool IsCritical { get; set; }
    }

    public class NotificationPreferenceResponse
    {
        public string UserId { get; set; }
        public GlobalNotificationSettings GlobalSettings { get; set; }
        public StudyReminderSettings StudyReminders { get; set; }
        public AchievementSettings Achievements { get; set; }
        public ContentUpdateSettings ContentUpdates { get; set; }
        public ProgressAlertSettings ProgressAlerts { get; set; }
        public SystemNotificationSettings SystemNotifications { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class NotificationTemplateResponse
    {
        public string TemplateId { get; set; }
        public string Type { get; set; }
        public string SubType { get; set; }
        public string Language { get; set; }
        public string TitleTemplate { get; set; }
        public string BodyTemplate { get; set; }
        public string ActionTextTemplate { get; set; }
        public string ActionUrlTemplate { get; set; }
        public List<string> Variables { get; set; }
        public string Priority { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public int Version { get; set; }
    }

    public class NotificationHistoryResponse
    {
        public string HistoryId { get; set; }
        public string UserId { get; set; }
        public string NotificationId { get; set; }
        public string Type { get; set; }
        public string SubType { get; set; }
        public string Priority { get; set; }
        public string Title { get; set; }
        public string Body { get; set; }
        public string Status { get; set; }
        public string DeliveryChannel { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? SentAt { get; set; }
        public DateTime? ReadAt { get; set; }
        public DateTime? DismissedAt { get; set; }
        public string ErrorMessage { get; set; }
        public int RetryCount { get; set; }
        public bool WasDelivered { get; set; }
        public bool WasRead { get; set; }
        public TimeSpan? TimeToRead { get; set; }
    }

    public class GetNotificationsResponse
    {
        public List<NotificationResponse> Notifications { get; set; } = new List<NotificationResponse>();
        public int TotalCount { get; set; }
        public int UnreadCount { get; set; }
        public int HighPriorityCount { get; set; }
        public int CriticalCount { get; set; }
        public string LastEvaluatedKey { get; set; }
        public bool HasMore { get; set; }
        public DateTime? LastNotificationAt { get; set; }
    }

    public class NotificationSummaryResponse
    {
        public string UserId { get; set; }
        public int TotalNotifications { get; set; }
        public int UnreadCount { get; set; }
        public int TodayCount { get; set; }
        public int ThisWeekCount { get; set; }
        public int HighPriorityUnread { get; set; }
        public int CriticalUnread { get; set; }
        public DateTime? LastNotificationAt { get; set; }
        public DateTime? LastReadAt { get; set; }
        public List<NotificationTypeCount> TypeCounts { get; set; } = new List<NotificationTypeCount>();
        public List<NotificationResponse> RecentNotifications { get; set; } = new List<NotificationResponse>();
    }

    public class NotificationTypeCount
    {
        public string Type { get; set; }
        public string SubType { get; set; }
        public int Count { get; set; }
        public int UnreadCount { get; set; }
        public DateTime? LastNotificationAt { get; set; }
    }

    public class NotificationAnalyticsResponse
    {
        public string UserId { get; set; }
        public string Type { get; set; }
        public string SubType { get; set; }
        public DateTime PeriodStart { get; set; }
        public DateTime PeriodEnd { get; set; }
        public int TotalSent { get; set; }
        public int TotalRead { get; set; }
        public int TotalDismissed { get; set; }
        public int TotalFailed { get; set; }
        public double ReadRate { get; set; }
        public double DismissalRate { get; set; }
        public double FailureRate { get; set; }
        public double EngagementRate { get; set; }
        public TimeSpan? AverageTimeToRead { get; set; }
        public TimeSpan? AverageTimeToAction { get; set; }
    }

    public class BulkNotificationResponse
    {
        public int TotalRequested { get; set; }
        public int SuccessfullyCreated { get; set; }
        public int Failed { get; set; }
        public List<string> CreatedNotificationIds { get; set; } = new List<string>();
        public List<BulkNotificationError> Errors { get; set; } = new List<BulkNotificationError>();
        public DateTime ProcessedAt { get; set; } = DateTime.UtcNow;
    }

    public class BulkNotificationError
    {
        public string UserId { get; set; }
        public string ErrorMessage { get; set; }
        public string ErrorCode { get; set; }
    }

    public class NotificationDeliveryResponse
    {
        public string NotificationId { get; set; }
        public string UserId { get; set; }
        public string Status { get; set; } // SENT, FAILED
        public DateTime? SentAt { get; set; }
        public string DeliveryChannel { get; set; }
        public string ErrorMessage { get; set; }
        public int RetryCount { get; set; }
        public DateTime? NextRetryAt { get; set; }
    }

    public class ScheduledNotificationsResponse
    {
        public List<NotificationResponse> ScheduledNotifications { get; set; } = new List<NotificationResponse>();
        public int TotalCount { get; set; }
        public DateTime? NextScheduledAt { get; set; }
        public int PendingCount { get; set; }
        public int OverdueCount { get; set; }
        public string LastEvaluatedKey { get; set; }
        public bool HasMore { get; set; }
    }
}
