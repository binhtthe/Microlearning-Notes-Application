using System;
using System.Collections.Generic;
using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    [DynamoDBTable("Notifications")]
    public class Notification
    {
        [DynamoDBHashKey("NotificationId")]
        public string NotificationId { get; set; } = Guid.NewGuid().ToString();

        [DynamoDBRangeKey("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty("Type")]
        public string Type { get; set; } // STUDY_REMINDER, ACHIEVEMENT, CONTENT_UPDATE, PROGRESS_ALERT, SYSTEM

        [DynamoDBProperty("SubType")]
        public string SubType { get; set; } // daily_reminder, streak_milestone, note_created, etc.

        [DynamoDBProperty("Priority")]
        public string Priority { get; set; } = "MEDIUM"; // LOW, MEDIUM, HIGH, CRITICAL

        [DynamoDBProperty("Title")]
        public string Title { get; set; }

        [DynamoDBProperty("Body")]
        public string Body { get; set; }

        [DynamoDBProperty("ActionText")]
        public string ActionText { get; set; }

        [DynamoDBProperty("ActionUrl")]
        public string ActionUrl { get; set; }

        [DynamoDBProperty("Data")]
        public Dictionary<string, object> Data { get; set; } = new Dictionary<string, object>();

        [DynamoDBProperty("ScheduledFor")]
        public DateTime ScheduledFor { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("CreatedAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("SentAt")]
        public DateTime? SentAt { get; set; }

        [DynamoDBProperty("ReadAt")]
        public DateTime? ReadAt { get; set; }

        [DynamoDBProperty("Status")]
        public string Status { get; set; } = "SENT"; // SENT, READ, DISMISSED, FAILED (default: immediately visible to users)

        [DynamoDBProperty("DeliveryChannels")]
        public HashSet<string> DeliveryChannels { get; set; } = new HashSet<string> { "IN_APP" };

        [DynamoDBProperty("ExpiresAt")]
        public DateTime? ExpiresAt { get; set; }

        [DynamoDBProperty("TemplateId")]
        public string TemplateId { get; set; }

        [DynamoDBProperty("TemplateVariables")]
        public Dictionary<string, object> TemplateVariables { get; set; } = new Dictionary<string, object>();

        [DynamoDBProperty("RetryCount")]
        public int RetryCount { get; set; } = 0;

        [DynamoDBProperty("LastRetryAt")]
        public DateTime? LastRetryAt { get; set; }

        [DynamoDBProperty("ErrorMessage")]
        public string ErrorMessage { get; set; }

        // Helper methods
        public bool IsExpired => ExpiresAt.HasValue && ExpiresAt.Value < DateTime.UtcNow;
        public bool IsPending => Status == "PENDING";
        public bool IsSent => Status == "SENT";
        public bool IsRead => Status == "READ";
        public bool IsDismissed => Status == "DISMISSED";
        public bool IsFailed => Status == "FAILED";
        public bool IsHighPriority => Priority == "HIGH" || Priority == "CRITICAL";
        public bool IsCritical => Priority == "CRITICAL";
    }
}
