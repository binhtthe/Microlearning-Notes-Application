using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories
{
    public class NotificationRepository : INotificationRepository
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName = "Notifications";

        public NotificationRepository(IAmazonDynamoDB dynamoDb)
        {
            _dynamoDb = dynamoDb;
        }

        public async Task<Notification> GetByIdAsync(string notificationId, string userId)
        {
            try
            {
                Console.WriteLine($"[NotificationRepository] Getting notification {notificationId} for user {userId}");
                
                var request = new GetItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["NotificationId"] = new AttributeValue { S = notificationId },
                        ["UserId"] = new AttributeValue { S = userId }
                    }
                };

                var response = await _dynamoDb.GetItemAsync(request);
                
                if (!response.IsItemSet)
                {
                    return null;
                }

                return MapFromDynamoDb(response.Item);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting notification: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetByUserIdAsync(string userId, int limit = 50, string lastEvaluatedKey = null)
        {
            try
            {
                Console.WriteLine($"[NotificationRepository] Getting notifications for user {userId}, limit: {limit}");
                
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex", // GSI on UserId
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    },
                    ScanIndexForward = false, // Most recent first
                    Limit = limit
                };

                if (!string.IsNullOrEmpty(lastEvaluatedKey))
                {
                    // Parse lastEvaluatedKey if needed for pagination
                    // Implementation depends on your pagination strategy
                }

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting user notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetByUserIdAndTypeAsync(string userId, string type, int limit = 50)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserTypeIndex", // GSI on UserId and Type
                    KeyConditionExpression = "UserId = :userId AND #type = :type",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#type"] = "Type"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":type"] = new AttributeValue { S = type }
                    },
                    ScanIndexForward = false,
                    Limit = limit
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting notifications by type: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetByUserIdAndStatusAsync(string userId, string status, int limit = 50)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "#status = :status",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":status"] = new AttributeValue { S = status }
                    },
                    ScanIndexForward = false,
                    Limit = limit
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting notifications by status: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetPendingNotificationsAsync(DateTime? scheduledBefore = null, int limit = 100)
        {
            try
            {
                var filterExpression = "#status = :status";
                var expressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":status"] = new AttributeValue { S = "PENDING" }
                };
                var expressionAttributeNames = new Dictionary<string, string>
                {
                    ["#status"] = "Status"
                };

                if (scheduledBefore.HasValue)
                {
                    filterExpression += " AND ScheduledFor <= :scheduledBefore";
                    expressionAttributeValues[":scheduledBefore"] = new AttributeValue { S = scheduledBefore.Value.ToString("o") };
                }

                var request = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = filterExpression,
                    ExpressionAttributeNames = expressionAttributeNames,
                    ExpressionAttributeValues = expressionAttributeValues,
                    Limit = limit
                };

                var response = await _dynamoDb.ScanAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting pending notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetExpiredNotificationsAsync(int limit = 100)
        {
            try
            {
                var request = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = "ExpiresAt <= :now AND attribute_exists(ExpiresAt)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":now"] = new AttributeValue { S = DateTime.UtcNow.ToString("o") }
                    },
                    Limit = limit
                };

                var response = await _dynamoDb.ScanAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting expired notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetUnreadNotificationsAsync(string userId, int limit = 50)
        {
            return await GetByUserIdAndStatusAsync(userId, "SENT", limit);
        }

        public async Task<List<Notification>> GetHighPriorityNotificationsAsync(string userId, int limit = 20)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "Priority IN (:high, :critical)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":high"] = new AttributeValue { S = "HIGH" },
                        [":critical"] = new AttributeValue { S = "CRITICAL" }
                    },
                    ScanIndexForward = false,
                    Limit = limit
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting high priority notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<Notification> CreateAsync(Notification notification)
        {
            try
            {
                if (string.IsNullOrEmpty(notification.NotificationId))
                {
                    notification.NotificationId = Guid.NewGuid().ToString();
                }

                notification.CreatedAt = DateTime.UtcNow;

                var item = MapToDynamoDb(notification);

                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDb.PutItemAsync(request);
                Console.WriteLine($"[NotificationRepository] Created notification {notification.NotificationId} for user {notification.UserId}");
                
                return notification;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error creating notification: {ex.Message}");
                throw;
            }
        }

        public async Task<Notification> UpdateAsync(Notification notification)
        {
            try
            {
                var item = MapToDynamoDb(notification);

                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDb.PutItemAsync(request);
                Console.WriteLine($"[NotificationRepository] Updated notification {notification.NotificationId}");
                
                return notification;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error updating notification: {ex.Message}");
                throw;
            }
        }

        public async Task DeleteAsync(string notificationId, string userId)
        {
            try
            {
                var request = new DeleteItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["NotificationId"] = new AttributeValue { S = notificationId },
                        ["UserId"] = new AttributeValue { S = userId }
                    }
                };

                await _dynamoDb.DeleteItemAsync(request);
                Console.WriteLine($"[NotificationRepository] Deleted notification {notificationId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error deleting notification: {ex.Message}");
                throw;
            }
        }

        public async Task<int> GetUnreadCountAsync(string userId)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "#status = :sent", // Only count SENT notifications as unread for users
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":sent"] = new AttributeValue { S = "SENT" }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting unread count: {ex.Message}");
                throw;
            }
        }

        public async Task<int> GetTotalCountAsync(string userId)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "#status IN (:sent, :read, :readLower, :dismissed)", // Only count user-visible notifications (handle case variations)
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":sent"] = new AttributeValue { S = "SENT" },
                        [":read"] = new AttributeValue { S = "READ" },
                        [":readLower"] = new AttributeValue { S = "read" }, // Handle legacy lowercase
                        [":dismissed"] = new AttributeValue { S = "DISMISSED" }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting total count: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetUserVisibleNotificationsAsync(string userId, int limit = 50, string lastEvaluatedKey = null)
        {
            try
            {
                Console.WriteLine($"[NotificationRepository] Getting user-visible notifications for user {userId}, limit: {limit}");

                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "#status IN (:sent, :read, :readLower, :dismissed)", // Only return user-visible notifications (handle case variations)
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":sent"] = new AttributeValue { S = "SENT" },
                        [":read"] = new AttributeValue { S = "READ" },
                        [":readLower"] = new AttributeValue { S = "read" }, // Handle legacy lowercase
                        [":dismissed"] = new AttributeValue { S = "DISMISSED" }
                    },
                    ScanIndexForward = false, // Most recent first
                    Limit = limit
                };

                if (!string.IsNullOrEmpty(lastEvaluatedKey))
                {
                    // Parse lastEvaluatedKey if needed for pagination
                    // Implementation depends on your pagination strategy
                }

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting user-visible notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetNotificationsByDateRangeAsync(string userId, DateTime fromDate, DateTime toDate, int limit = 100)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId AND CreatedAt BETWEEN :fromDate AND :toDate",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":fromDate"] = new AttributeValue { S = fromDate.ToString("o") },
                        [":toDate"] = new AttributeValue { S = toDate.ToString("o") }
                    },
                    ScanIndexForward = false,
                    Limit = limit
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting notifications by date range: {ex.Message}");
                throw;
            }
        }

        public async Task MarkAsReadAsync(string notificationId, string userId, DateTime readAt)
        {
            try
            {
                var request = new UpdateItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["NotificationId"] = new AttributeValue { S = notificationId },
                        ["UserId"] = new AttributeValue { S = userId }
                    },
                    UpdateExpression = "SET #status = :status, ReadAt = :readAt",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":status"] = new AttributeValue { S = "READ" },
                        [":readAt"] = new AttributeValue { S = readAt.ToString("o") }
                    }
                };

                await _dynamoDb.UpdateItemAsync(request);
                Console.WriteLine($"[NotificationRepository] Marked notification {notificationId} as read");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error marking notification as read: {ex.Message}");
                throw;
            }
        }

        public async Task MarkAsDismissedAsync(string notificationId, string userId, DateTime dismissedAt)
        {
            try
            {
                var request = new UpdateItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["NotificationId"] = new AttributeValue { S = notificationId },
                        ["UserId"] = new AttributeValue { S = userId }
                    },
                    UpdateExpression = "SET #status = :status, ReadAt = :readAt",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":status"] = new AttributeValue { S = "DISMISSED" },
                        [":readAt"] = new AttributeValue { S = dismissedAt.ToString("o") }
                    }
                };

                await _dynamoDb.UpdateItemAsync(request);
                Console.WriteLine($"[NotificationRepository] Marked notification {notificationId} as dismissed");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error marking notification as dismissed: {ex.Message}");
                throw;
            }
        }

        public async Task BulkUpdateStatusAsync(List<string> notificationIds, string userId, string status)
        {
            try
            {
                // DynamoDB doesn't support bulk updates directly, so we'll do them individually
                // In a production system, you might want to use batch operations or parallel processing
                var tasks = notificationIds.Select(async notificationId =>
                {
                    var request = new UpdateItemRequest
                    {
                        TableName = _tableName,
                        Key = new Dictionary<string, AttributeValue>
                        {
                            ["NotificationId"] = new AttributeValue { S = notificationId },
                            ["UserId"] = new AttributeValue { S = userId }
                        },
                        UpdateExpression = "SET #status = :status",
                        ExpressionAttributeNames = new Dictionary<string, string>
                        {
                            ["#status"] = "Status"
                        },
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            [":status"] = new AttributeValue { S = status }
                        }
                    };

                    await _dynamoDb.UpdateItemAsync(request);
                });

                await Task.WhenAll(tasks);
                Console.WriteLine($"[NotificationRepository] Bulk updated {notificationIds.Count} notifications to status {status}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error bulk updating notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Notification>> GetScheduledNotificationsAsync(string userId, DateTime fromDate, DateTime toDate)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotificationsIndex",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "ScheduledFor BETWEEN :fromDate AND :toDate AND #status = :status",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":fromDate"] = new AttributeValue { S = fromDate.ToString("o") },
                        [":toDate"] = new AttributeValue { S = toDate.ToString("o") },
                        [":status"] = new AttributeValue { S = "PENDING" }
                    },
                    ScanIndexForward = true // Earliest first for scheduled notifications
                };

                var response = await _dynamoDb.QueryAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error getting scheduled notifications: {ex.Message}");
                throw;
            }
        }

        public async Task DeleteExpiredNotificationsAsync(DateTime expiredBefore)
        {
            try
            {
                // First, get expired notifications
                var expiredNotifications = await GetExpiredNotificationsAsync(1000);
                var expiredBeforeDate = expiredBefore;

                var toDelete = expiredNotifications.Where(n => n.ExpiresAt.HasValue && n.ExpiresAt.Value < expiredBeforeDate).ToList();

                // Delete them in batches
                var tasks = toDelete.Select(async notification =>
                {
                    await DeleteAsync(notification.NotificationId, notification.UserId);
                });

                await Task.WhenAll(tasks);
                Console.WriteLine($"[NotificationRepository] Deleted {toDelete.Count} expired notifications");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationRepository] Error deleting expired notifications: {ex.Message}");
                throw;
            }
        }

        private Dictionary<string, AttributeValue> MapToDynamoDb(Notification notification)
        {
            var item = new Dictionary<string, AttributeValue>
            {
                ["NotificationId"] = new AttributeValue { S = notification.NotificationId },
                ["UserId"] = new AttributeValue { S = notification.UserId },
                ["Type"] = new AttributeValue { S = notification.Type },
                ["SubType"] = new AttributeValue { S = notification.SubType ?? string.Empty },
                ["Priority"] = new AttributeValue { S = notification.Priority },
                ["Title"] = new AttributeValue { S = notification.Title },
                ["Body"] = new AttributeValue { S = notification.Body },
                ["ActionText"] = new AttributeValue { S = notification.ActionText ?? string.Empty },
                ["ActionUrl"] = new AttributeValue { S = notification.ActionUrl ?? string.Empty },
                ["ScheduledFor"] = new AttributeValue { S = notification.ScheduledFor.ToString("o") },
                ["CreatedAt"] = new AttributeValue { S = notification.CreatedAt.ToString("o") },
                ["Status"] = new AttributeValue { S = notification.Status },
                ["RetryCount"] = new AttributeValue { N = notification.RetryCount.ToString() }
            };

            if (notification.SentAt.HasValue)
                item["SentAt"] = new AttributeValue { S = notification.SentAt.Value.ToString("o") };

            if (notification.ReadAt.HasValue)
                item["ReadAt"] = new AttributeValue { S = notification.ReadAt.Value.ToString("o") };

            if (notification.ExpiresAt.HasValue)
                item["ExpiresAt"] = new AttributeValue { S = notification.ExpiresAt.Value.ToString("o") };

            if (!string.IsNullOrEmpty(notification.TemplateId))
                item["TemplateId"] = new AttributeValue { S = notification.TemplateId };

            if (!string.IsNullOrEmpty(notification.ErrorMessage))
                item["ErrorMessage"] = new AttributeValue { S = notification.ErrorMessage };

            if (notification.LastRetryAt.HasValue)
                item["LastRetryAt"] = new AttributeValue { S = notification.LastRetryAt.Value.ToString("o") };

            // Handle DeliveryChannels as a string set
            if (notification.DeliveryChannels?.Any() == true)
            {
                item["DeliveryChannels"] = new AttributeValue { SS = notification.DeliveryChannels.ToList() };
            }

            return item;
        }

        private Notification MapFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            if (item == null || !item.Any())
                return null;

            var notification = new Notification
            {
                NotificationId = item.ContainsKey("NotificationId") ? item["NotificationId"].S : string.Empty,
                UserId = item.ContainsKey("UserId") ? item["UserId"].S : string.Empty,
                Type = item.ContainsKey("Type") ? item["Type"].S : string.Empty,
                SubType = item.ContainsKey("SubType") ? item["SubType"].S : string.Empty,
                Priority = item.ContainsKey("Priority") ? item["Priority"].S : "MEDIUM",
                Title = item.ContainsKey("Title") ? item["Title"].S : string.Empty,
                Body = item.ContainsKey("Body") ? item["Body"].S : string.Empty,
                ActionText = item.ContainsKey("ActionText") ? item["ActionText"].S : string.Empty,
                ActionUrl = item.ContainsKey("ActionUrl") ? item["ActionUrl"].S : string.Empty,
                Status = item.ContainsKey("Status") ? item["Status"].S : "PENDING",
                TemplateId = item.ContainsKey("TemplateId") ? item["TemplateId"].S : string.Empty,
                ErrorMessage = item.ContainsKey("ErrorMessage") ? item["ErrorMessage"].S : string.Empty
            };

            // Parse DateTime fields
            if (item.ContainsKey("ScheduledFor") && DateTime.TryParse(item["ScheduledFor"].S, out var scheduledFor))
                notification.ScheduledFor = scheduledFor;

            if (item.ContainsKey("CreatedAt") && DateTime.TryParse(item["CreatedAt"].S, out var createdAt))
                notification.CreatedAt = createdAt;

            if (item.ContainsKey("SentAt") && DateTime.TryParse(item["SentAt"].S, out var sentAt))
                notification.SentAt = sentAt;

            if (item.ContainsKey("ReadAt") && DateTime.TryParse(item["ReadAt"].S, out var readAt))
                notification.ReadAt = readAt;

            if (item.ContainsKey("ExpiresAt") && DateTime.TryParse(item["ExpiresAt"].S, out var expiresAt))
                notification.ExpiresAt = expiresAt;

            if (item.ContainsKey("LastRetryAt") && DateTime.TryParse(item["LastRetryAt"].S, out var lastRetryAt))
                notification.LastRetryAt = lastRetryAt;

            // Parse numeric fields
            if (item.ContainsKey("RetryCount") && int.TryParse(item["RetryCount"].N, out var retryCount))
                notification.RetryCount = retryCount;

            // Parse DeliveryChannels
            if (item.ContainsKey("DeliveryChannels") && item["DeliveryChannels"].SS?.Any() == true)
            {
                notification.DeliveryChannels = new HashSet<string>(item["DeliveryChannels"].SS);
            }

            return notification;
        }
    }
}
