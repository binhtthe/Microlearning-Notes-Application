using System;
using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    [DynamoDBTable("NotificationHistory")]
    public class NotificationHistory
    {
        [DynamoDBHashKey("HistoryId")]
        public string HistoryId { get; set; } = Guid.NewGuid().ToString();

        [DynamoDBRangeKey("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty("NotificationId")]
        public string NotificationId { get; set; }

        [DynamoDBProperty("Type")]
        public string Type { get; set; }

        [DynamoDBProperty("SubType")]
        public string SubType { get; set; }

        [DynamoDBProperty("Priority")]
        public string Priority { get; set; }

        [DynamoDBProperty("Title")]
        public string Title { get; set; }

        [DynamoDBProperty("Body")]
        public string Body { get; set; }

        [DynamoDBProperty("Status")]
        public string Status { get; set; } // SENT, READ, DISMISSED, FAILED

        [DynamoDBProperty("DeliveryChannel")]
        public string DeliveryChannel { get; set; } // IN_APP, EMAIL, PUSH

        [DynamoDBProperty("CreatedAt")]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("SentAt")]
        public DateTime? SentAt { get; set; }

        [DynamoDBProperty("ReadAt")]
        public DateTime? ReadAt { get; set; }

        [DynamoDBProperty("DismissedAt")]
        public DateTime? DismissedAt { get; set; }

        [DynamoDBProperty("ErrorMessage")]
        public string ErrorMessage { get; set; }

        [DynamoDBProperty("RetryCount")]
        public int RetryCount { get; set; } = 0;

        [DynamoDBProperty("DeviceInfo")]
        public string DeviceInfo { get; set; }

        [DynamoDBProperty("UserAgent")]
        public string UserAgent { get; set; }

        [DynamoDBProperty("IpAddress")]
        public string IpAddress { get; set; }

        // Helper properties
        public bool WasDelivered => Status == "SENT" || Status == "READ" || Status == "DISMISSED";
        public bool WasRead => Status == "READ" || Status == "DISMISSED";
        public bool WasDismissed => Status == "DISMISSED";
        public bool Failed => Status == "FAILED";
        public TimeSpan? TimeToRead => ReadAt.HasValue && SentAt.HasValue ? ReadAt.Value - SentAt.Value : null;
        public TimeSpan? TimeToAction => DismissedAt.HasValue && SentAt.HasValue ? DismissedAt.Value - SentAt.Value : null;
    }

    // Model for notification analytics and reporting
    public class NotificationAnalytics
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
        public double ReadRate => TotalSent > 0 ? (double)TotalRead / TotalSent : 0;
        public double DismissalRate => TotalSent > 0 ? (double)TotalDismissed / TotalSent : 0;
        public double FailureRate => TotalSent > 0 ? (double)TotalFailed / TotalSent : 0;
        public double EngagementRate => TotalSent > 0 ? (double)(TotalRead + TotalDismissed) / TotalSent : 0;
        public TimeSpan? AverageTimeToRead { get; set; }
        public TimeSpan? AverageTimeToAction { get; set; }
    }

    // Model for user notification summary
    public class UserNotificationSummary
    {
        public string UserId { get; set; }
        public DateTime Date { get; set; }
        public int TotalReceived { get; set; }
        public int TotalRead { get; set; }
        public int TotalDismissed { get; set; }
        public int UnreadCount { get; set; }
        public DateTime? LastNotificationAt { get; set; }
        public DateTime? LastReadAt { get; set; }
        public string MostFrequentType { get; set; }
        public bool HasCriticalUnread { get; set; }
        public bool HasHighPriorityUnread { get; set; }
    }
}
