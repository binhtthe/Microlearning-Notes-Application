using System;
using System.Collections.Generic;
using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    [DynamoDBTable("NotificationTemplates")]
    public class NotificationTemplate
    {
        [DynamoDBHashKey("TemplateId")]
        public string TemplateId { get; set; } = Guid.NewGuid().ToString();

        [DynamoDBProperty("Type")]
        public string Type { get; set; } // STUDY_REMINDER, ACHIEVEMENT, etc.

        [DynamoDBProperty("SubType")]
        public string SubType { get; set; } // daily_reminder, streak_milestone, etc.

        [DynamoDBProperty("Language")]
        public string Language { get; set; } = "en-US";

        [DynamoDBProperty("TitleTemplate")]
        public string TitleTemplate { get; set; }

        [DynamoDBProperty("BodyTemplate")]
        public string BodyTemplate { get; set; }

        [DynamoDBProperty("ActionTextTemplate")]
        public string ActionTextTemplate { get; set; }

        [DynamoDBProperty("ActionUrlTemplate")]
        public string ActionUrlTemplate { get; set; }

        [DynamoDBProperty("Variables")]
        public List<string> Variables { get; set; } = new List<string>();

        [DynamoDBProperty("Priority")]
        public string Priority { get; set; } = "MEDIUM";

        [DynamoDBProperty("IsActive")]
        public bool IsActive { get; set; } = true;

        [DynamoDBProperty("CreatedAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("UpdatedAt")]
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("CreatedBy")]
        public string CreatedBy { get; set; } = "system";

        [DynamoDBProperty("Version")]
        public int Version { get; set; } = 1;

        // Helper method to generate unique template key
        public string GetTemplateKey() => $"{Type}_{SubType}_{Language}";
    }

    // Static class containing default notification templates
    public static class DefaultNotificationTemplates
    {
        public static List<NotificationTemplate> GetDefaultTemplates()
        {
            return new List<NotificationTemplate>
            {
                // Study Reminder Templates
                new NotificationTemplate
                {
                    TemplateId = "study_reminder_daily",
                    Type = "STUDY_REMINDER",
                    SubType = "daily_reminder",
                    TitleTemplate = "Time for your daily review! 📚",
                    BodyTemplate = "You have {pendingCount} items ready for review. Let's keep your learning streak going!",
                    ActionTextTemplate = "Start Review",
                    ActionUrlTemplate = "/review",
                    Variables = new List<string> { "pendingCount" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "study_reminder_overdue",
                    Type = "STUDY_REMINDER",
                    SubType = "overdue_alert",
                    TitleTemplate = "Don't lose your progress! ⏰",
                    BodyTemplate = "{overdueCount} items are overdue for review. Quick review now will strengthen your memory.",
                    ActionTextTemplate = "Review Now",
                    ActionUrlTemplate = "/review/overdue",
                    Variables = new List<string> { "overdueCount" },
                    Priority = "HIGH"
                },
                new NotificationTemplate
                {
                    TemplateId = "study_reminder_weekly",
                    Type = "STUDY_REMINDER",
                    SubType = "weekly_summary",
                    TitleTemplate = "Weekly Review Summary 📊",
                    BodyTemplate = "This week: {reviewedCount} items reviewed, {streakDays} day streak. {pendingCount} items waiting.",
                    ActionTextTemplate = "View Progress",
                    ActionUrlTemplate = "/progress",
                    Variables = new List<string> { "reviewedCount", "streakDays", "pendingCount" },
                    Priority = "LOW"
                },
                new NotificationTemplate
                {
                    TemplateId = "study_reminder_goal",
                    Type = "STUDY_REMINDER",
                    SubType = "goal_reminder",
                    TitleTemplate = "Almost there! 🎯",
                    BodyTemplate = "You've completed {completedCount}/{dailyGoal} reviews today. {remainingCount} more to reach your goal!",
                    ActionTextTemplate = "Continue",
                    ActionUrlTemplate = "/review",
                    Variables = new List<string> { "completedCount", "dailyGoal", "remainingCount" },
                    Priority = "MEDIUM"
                },

                // Achievement Templates
                new NotificationTemplate
                {
                    TemplateId = "achievement_streak",
                    Type = "ACHIEVEMENT",
                    SubType = "study_streak",
                    TitleTemplate = "🔥 {streakDays} Day Streak!",
                    BodyTemplate = "Amazing! You've been consistent for {streakDays} days. Keep the momentum going!",
                    ActionTextTemplate = "Share Achievement",
                    ActionUrlTemplate = "/achievements",
                    Variables = new List<string> { "streakDays" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "achievement_review_milestone",
                    Type = "ACHIEVEMENT",
                    SubType = "review_milestone",
                    TitleTemplate = "🎉 {reviewCount} Reviews Completed!",
                    BodyTemplate = "You've reviewed {reviewCount} atoms! Your knowledge is growing stronger every day.",
                    ActionTextTemplate = "View Progress",
                    ActionUrlTemplate = "/progress",
                    Variables = new List<string> { "reviewCount" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "achievement_note_milestone",
                    Type = "ACHIEVEMENT",
                    SubType = "note_milestone",
                    TitleTemplate = "📝 {noteCount} Notes Created!",
                    BodyTemplate = "You've created {noteCount} notes! Building a solid knowledge foundation.",
                    ActionTextTemplate = "View Notes",
                    ActionUrlTemplate = "/notes",
                    Variables = new List<string> { "noteCount" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "achievement_mastery",
                    Type = "ACHIEVEMENT",
                    SubType = "mastery_achievement",
                    TitleTemplate = "🏆 Mastery Unlocked!",
                    BodyTemplate = "You've mastered '{atomTitle}'! This knowledge is now solidly in your long-term memory.",
                    ActionTextTemplate = "View Mastered Items",
                    ActionUrlTemplate = "/mastered",
                    Variables = new List<string> { "atomTitle" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "achievement_daily_goal",
                    Type = "ACHIEVEMENT",
                    SubType = "daily_goal",
                    TitleTemplate = "✅ Daily Goal Achieved!",
                    BodyTemplate = "Perfect! You've completed your daily review goal of {goalCount} items.",
                    ActionTextTemplate = "Set Tomorrow's Goal",
                    ActionUrlTemplate = "/settings/goals",
                    Variables = new List<string> { "goalCount" },
                    Priority = "LOW"
                },

                // Content Update Templates
                new NotificationTemplate
                {
                    TemplateId = "content_note_created",
                    Type = "CONTENT_UPDATE",
                    SubType = "note_created",
                    TitleTemplate = "📝 Note Created Successfully",
                    BodyTemplate = "'{noteTitle}' has been saved. {atomCount} atoms were extracted for review.",
                    ActionTextTemplate = "View Note",
                    ActionUrlTemplate = "/notes/{noteId}",
                    Variables = new List<string> { "noteTitle", "atomCount", "noteId" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "content_atoms_extracted",
                    Type = "CONTENT_UPDATE",
                    SubType = "atoms_extracted",
                    TitleTemplate = "🧠 {atomCount} New Learning Items",
                    BodyTemplate = "Extracted {atomCount} atoms from '{noteTitle}'. Ready to start learning!",
                    ActionTextTemplate = "Start Review",
                    ActionUrlTemplate = "/review",
                    Variables = new List<string> { "atomCount", "noteTitle" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "content_import_completed",
                    Type = "CONTENT_UPDATE",
                    SubType = "import_completed",
                    TitleTemplate = "📥 Import Completed",
                    BodyTemplate = "Successfully imported {noteCount} notes with {atomCount} learning items.",
                    ActionTextTemplate = "View Imported Content",
                    ActionUrlTemplate = "/notes",
                    Variables = new List<string> { "noteCount", "atomCount" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "content_mindmap_updated",
                    Type = "CONTENT_UPDATE",
                    SubType = "mindmap_updated",
                    TitleTemplate = "🔗 New Mindmap Connections Found",
                    BodyTemplate = "Discovered {connectionCount} new mindmap connections in your notes.",
                    ActionTextTemplate = "Explore Mindmap",
                    ActionUrlTemplate = "/mindmap",
                    Variables = new List<string> { "connectionCount" },
                    Priority = "LOW"
                },

                // Progress Alert Templates
                new NotificationTemplate
                {
                    TemplateId = "progress_behind_goals",
                    Type = "PROGRESS_ALERT",
                    SubType = "behind_goals",
                    TitleTemplate = "📉 Behind Your Goals",
                    BodyTemplate = "You're at {completionPercent}% of your daily goal. {remainingItems} quick reviews can get you back on track!",
                    ActionTextTemplate = "Quick Review",
                    ActionUrlTemplate = "/review",
                    Variables = new List<string> { "completionPercent", "remainingItems" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "progress_streak_at_risk",
                    Type = "PROGRESS_ALERT",
                    SubType = "streak_at_risk",
                    TitleTemplate = "⚠️ Streak at Risk!",
                    BodyTemplate = "Your {streakDays}-day streak is at risk! Just 5 minutes of review will keep it alive.",
                    ActionTextTemplate = "Save Streak",
                    ActionUrlTemplate = "/review",
                    Variables = new List<string> { "streakDays" },
                    Priority = "HIGH"
                },
                new NotificationTemplate
                {
                    TemplateId = "progress_weekly_report",
                    Type = "PROGRESS_ALERT",
                    SubType = "weekly_report",
                    TitleTemplate = "📊 Weekly Progress Report",
                    BodyTemplate = "This week: {reviewsCompleted} reviews, {accuracy}% accuracy, {newNotes} new notes. {improvement} vs last week!",
                    ActionTextTemplate = "View Details",
                    ActionUrlTemplate = "/progress/weekly",
                    Variables = new List<string> { "reviewsCompleted", "accuracy", "newNotes", "improvement" },
                    Priority = "LOW"
                },

                // System Notification Templates
                new NotificationTemplate
                {
                    TemplateId = "system_maintenance",
                    Type = "SYSTEM",
                    SubType = "maintenance_notice",
                    TitleTemplate = "🔧 Scheduled Maintenance",
                    BodyTemplate = "System maintenance on {date} from {startTime} to {endTime}. Your data will be safe and accessible afterward.",
                    ActionTextTemplate = "View Details",
                    ActionUrlTemplate = "/system/maintenance",
                    Variables = new List<string> { "date", "startTime", "endTime" },
                    Priority = "MEDIUM"
                },
                new NotificationTemplate
                {
                    TemplateId = "system_feature_update",
                    Type = "SYSTEM",
                    SubType = "feature_update",
                    TitleTemplate = "✨ New Features Available!",
                    BodyTemplate = "We've added {featureCount} new features to improve your learning experience. Check them out!",
                    ActionTextTemplate = "What's New",
                    ActionUrlTemplate = "/features/new",
                    Variables = new List<string> { "featureCount" },
                    Priority = "LOW"
                },
                new NotificationTemplate
                {
                    TemplateId = "system_security_alert",
                    Type = "SYSTEM",
                    SubType = "security_alert",
                    TitleTemplate = "🔒 Security Alert",
                    BodyTemplate = "New login detected from {location} on {device}. If this wasn't you, secure your account immediately.",
                    ActionTextTemplate = "Review Activity",
                    ActionUrlTemplate = "/account/security",
                    Variables = new List<string> { "location", "device" },
                    Priority = "CRITICAL"
                }
            };
        }
    }
}
