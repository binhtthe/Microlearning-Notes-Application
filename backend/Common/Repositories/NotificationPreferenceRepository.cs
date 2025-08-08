using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;
using System.Text.Json;

namespace Common.Repositories
{
    public class NotificationPreferenceRepository : INotificationPreferenceRepository
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName = "NotificationPreferences";

        public NotificationPreferenceRepository(IAmazonDynamoDB dynamoDb)
        {
            _dynamoDb = dynamoDb;
        }

        public async Task<NotificationPreference> GetByUserIdAsync(string userId)
        {
            try
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Getting preferences for user {userId}");
                
                var request = new GetItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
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
                Console.WriteLine($"[NotificationPreferenceRepository] Error getting preferences: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationPreference> CreateAsync(NotificationPreference preference)
        {
            try
            {
                preference.CreatedAt = DateTime.UtcNow;
                preference.UpdatedAt = DateTime.UtcNow;

                var item = MapToDynamoDb(preference);

                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDb.PutItemAsync(request);
                Console.WriteLine($"[NotificationPreferenceRepository] Created preferences for user {preference.UserId}");
                
                return preference;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Error creating preferences: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationPreference> UpdateAsync(NotificationPreference preference)
        {
            try
            {
                preference.UpdatedAt = DateTime.UtcNow;

                var item = MapToDynamoDb(preference);

                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDb.PutItemAsync(request);
                Console.WriteLine($"[NotificationPreferenceRepository] Updated preferences for user {preference.UserId}");
                
                return preference;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Error updating preferences: {ex.Message}");
                throw;
            }
        }

        public async Task DeleteAsync(string userId)
        {
            try
            {
                var request = new DeleteItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["UserId"] = new AttributeValue { S = userId }
                    }
                };

                await _dynamoDb.DeleteItemAsync(request);
                Console.WriteLine($"[NotificationPreferenceRepository] Deleted preferences for user {userId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Error deleting preferences: {ex.Message}");
                throw;
            }
        }

        public async Task<bool> ExistsAsync(string userId)
        {
            try
            {
                var preference = await GetByUserIdAsync(userId);
                return preference != null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Error checking if preferences exist: {ex.Message}");
                return false;
            }
        }

        public async Task<NotificationPreference> GetOrCreateDefaultAsync(string userId)
        {
            try
            {
                var existing = await GetByUserIdAsync(userId);
                if (existing != null)
                {
                    return existing;
                }

                // Create default preferences
                var defaultPreference = new NotificationPreference
                {
                    UserId = userId,
                    GlobalSettings = new GlobalNotificationSettings(),
                    StudyReminders = new StudyReminderSettings(),
                    Achievements = new AchievementSettings(),
                    ContentUpdates = new ContentUpdateSettings(),
                    ProgressAlerts = new ProgressAlertSettings(),
                    SystemNotifications = new SystemNotificationSettings()
                };

                return await CreateAsync(defaultPreference);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Error getting or creating default preferences: {ex.Message}");
                throw;
            }
        }

        private Dictionary<string, AttributeValue> MapToDynamoDb(NotificationPreference preference)
        {
            var item = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = preference.UserId },
                ["CreatedAt"] = new AttributeValue { S = preference.CreatedAt.ToString("o") },
                ["UpdatedAt"] = new AttributeValue { S = preference.UpdatedAt.ToString("o") }
            };

            // Serialize complex objects as JSON strings
            if (preference.GlobalSettings != null)
                item["GlobalSettings"] = new AttributeValue { S = JsonSerializer.Serialize(preference.GlobalSettings) };

            if (preference.StudyReminders != null)
                item["StudyReminders"] = new AttributeValue { S = JsonSerializer.Serialize(preference.StudyReminders) };

            if (preference.Achievements != null)
                item["Achievements"] = new AttributeValue { S = JsonSerializer.Serialize(preference.Achievements) };

            if (preference.ContentUpdates != null)
                item["ContentUpdates"] = new AttributeValue { S = JsonSerializer.Serialize(preference.ContentUpdates) };

            if (preference.ProgressAlerts != null)
                item["ProgressAlerts"] = new AttributeValue { S = JsonSerializer.Serialize(preference.ProgressAlerts) };

            if (preference.SystemNotifications != null)
                item["SystemNotifications"] = new AttributeValue { S = JsonSerializer.Serialize(preference.SystemNotifications) };

            return item;
        }

        private NotificationPreference MapFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            if (item == null || !item.ContainsKey("UserId"))
                return null;

            var preference = new NotificationPreference
            {
                UserId = item["UserId"].S
            };

            // Parse DateTime fields
            if (item.ContainsKey("CreatedAt") && DateTime.TryParse(item["CreatedAt"].S, out var createdAt))
                preference.CreatedAt = createdAt;

            if (item.ContainsKey("UpdatedAt") && DateTime.TryParse(item["UpdatedAt"].S, out var updatedAt))
                preference.UpdatedAt = updatedAt;

            // Deserialize complex objects from JSON
            try
            {
                if (item.ContainsKey("GlobalSettings"))
                    preference.GlobalSettings = JsonSerializer.Deserialize<GlobalNotificationSettings>(item["GlobalSettings"].S) ?? new GlobalNotificationSettings();

                if (item.ContainsKey("StudyReminders"))
                    preference.StudyReminders = JsonSerializer.Deserialize<StudyReminderSettings>(item["StudyReminders"].S) ?? new StudyReminderSettings();

                if (item.ContainsKey("Achievements"))
                    preference.Achievements = JsonSerializer.Deserialize<AchievementSettings>(item["Achievements"].S) ?? new AchievementSettings();

                if (item.ContainsKey("ContentUpdates"))
                    preference.ContentUpdates = JsonSerializer.Deserialize<ContentUpdateSettings>(item["ContentUpdates"].S) ?? new ContentUpdateSettings();

                if (item.ContainsKey("ProgressAlerts"))
                    preference.ProgressAlerts = JsonSerializer.Deserialize<ProgressAlertSettings>(item["ProgressAlerts"].S) ?? new ProgressAlertSettings();

                if (item.ContainsKey("SystemNotifications"))
                    preference.SystemNotifications = JsonSerializer.Deserialize<SystemNotificationSettings>(item["SystemNotifications"].S) ?? new SystemNotificationSettings();
            }
            catch (JsonException ex)
            {
                Console.WriteLine($"[NotificationPreferenceRepository] Error deserializing JSON: {ex.Message}");
                // Fall back to default settings if deserialization fails
                preference.GlobalSettings ??= new GlobalNotificationSettings();
                preference.StudyReminders ??= new StudyReminderSettings();
                preference.Achievements ??= new AchievementSettings();
                preference.ContentUpdates ??= new ContentUpdateSettings();
                preference.ProgressAlerts ??= new ProgressAlertSettings();
                preference.SystemNotifications ??= new SystemNotificationSettings();
            }

            return preference;
        }
    }
}
