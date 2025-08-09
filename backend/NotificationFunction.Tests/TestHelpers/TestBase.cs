using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Common.Models;
using Common.Repositories;
using NotificationFunction.Services;
using Xunit.Abstractions;

namespace NotificationFunction.Tests.TestHelpers
{
    public abstract class TestBase : IDisposable
    {
        protected readonly ITestOutputHelper _output;
        protected readonly IAmazonDynamoDB _dynamoDbClient;
        protected readonly DynamoDBContext _dbContext;
        
        // Repositories
        protected readonly INotificationRepository _notificationRepository;
        protected readonly INotificationPreferenceRepository _preferenceRepository;
        protected readonly INotificationTemplateRepository _templateRepository;
        
        // Services
        protected readonly NotificationTemplateService _templateService;
        protected readonly NotificationSchedulingService _schedulingService;
        protected readonly NotificationService _notificationService;
        
        // Test data tracking
        protected readonly List<string> _testNotificationIds;
        protected readonly List<string> _testUserIds;
        protected readonly List<string> _testTemplateIds;

        protected TestBase(ITestOutputHelper output)
        {
            _output = output;
            _testNotificationIds = new List<string>();
            _testUserIds = new List<string>();
            _testTemplateIds = new List<string>();

            // Set AWS region environment variable
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            _output.WriteLine($"AWS Region: {Amazon.RegionEndpoint.APSoutheast1.SystemName}");
            _output.WriteLine($"AWS Profile: {Environment.GetEnvironmentVariable("AWS_PROFILE") ?? "default"}");

            // Initialize DynamoDB client for test environment
            var config = new AmazonDynamoDBConfig
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1
            };

            _dynamoDbClient = new AmazonDynamoDBClient(config);
            var dbConfig = new DynamoDBContextConfig
            {
                TableNamePrefix = ""
            };
            _dbContext = new DynamoDBContext(_dynamoDbClient, dbConfig);

            // Initialize repositories
            _notificationRepository = new NotificationRepository(_dynamoDbClient);
            _preferenceRepository = new NotificationPreferenceRepository(_dynamoDbClient);
            _templateRepository = new NotificationTemplateRepository(_dynamoDbClient);

            // Initialize services
            _templateService = new NotificationTemplateService(_templateRepository);
            _schedulingService = new NotificationSchedulingService(_notificationRepository, _preferenceRepository);
            _notificationService = new NotificationService(
                _notificationRepository,
                _preferenceRepository,
                _templateRepository,
                _templateService,
                _schedulingService
            );
        }

        protected string GenerateTestUserId()
        {
            var userId = $"test-user-{Guid.NewGuid()}";
            _testUserIds.Add(userId);
            return userId;
        }

        protected string GenerateTestNotificationId()
        {
            var notificationId = $"test-notification-{Guid.NewGuid()}";
            _testNotificationIds.Add(notificationId);
            return notificationId;
        }

        protected string GenerateTestTemplateId()
        {
            var templateId = $"test-template-{Guid.NewGuid()}";
            _testTemplateIds.Add(templateId);
            return templateId;
        }

        protected async Task<Notification> CreateTestNotificationAsync(string userId = null, string type = "STUDY_REMINDER", string subType = "daily_reminder")
        {
            userId ??= GenerateTestUserId();

            var notification = new Notification
            {
                NotificationId = GenerateTestNotificationId(),
                UserId = userId,
                Type = type,
                SubType = subType,
                Priority = "MEDIUM",
                Title = "Test Notification",
                Body = "This is a test notification",
                ActionText = "Test Action",
                ActionUrl = "/test",
                Status = "PENDING",
                ScheduledFor = DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow
            };

            return await _notificationRepository.CreateAsync(notification);
        }

        protected async Task<Notification> CreateTestSentNotificationAsync(string userId = null, string type = "STUDY_REMINDER", string subType = "daily_reminder")
        {
            userId ??= GenerateTestUserId();

            var notification = new Notification
            {
                NotificationId = GenerateTestNotificationId(),
                UserId = userId,
                Type = type,
                SubType = subType,
                Priority = "MEDIUM",
                Title = "Test Notification",
                Body = "This is a test notification",
                ActionText = "Test Action",
                ActionUrl = "/test",
                Status = "SENT", // User-visible status
                ScheduledFor = DateTime.UtcNow,
                CreatedAt = DateTime.UtcNow,
                SentAt = DateTime.UtcNow
            };

            return await _notificationRepository.CreateAsync(notification);
        }

        protected async Task<NotificationPreference> CreateTestPreferenceAsync(string userId = null)
        {
            userId ??= GenerateTestUserId();
            
            var preference = new NotificationPreference
            {
                UserId = userId,
                GlobalSettings = new GlobalNotificationSettings
                {
                    Enabled = true,
                    MaxDailyNotifications = 10,
                    QuietHours = new QuietHoursSettings
                    {
                        Enabled = true,
                        Start = "22:00",
                        End = "07:00",
                        Timezone = "UTC"
                    }
                },
                StudyReminders = new StudyReminderSettings
                {
                    Enabled = true,
                    DailyReminder = true,
                    ReminderTime = "09:00"
                },
                Achievements = new AchievementSettings
                {
                    Enabled = true,
                    StreakNotifications = true
                },
                ContentUpdates = new ContentUpdateSettings
                {
                    Enabled = true,
                    NoteCreated = true
                },
                ProgressAlerts = new ProgressAlertSettings
                {
                    Enabled = true,
                    GoalAlerts = true
                },
                SystemNotifications = new SystemNotificationSettings
                {
                    Enabled = true,
                    SecurityAlerts = true
                }
            };

            return await _preferenceRepository.CreateAsync(preference);
        }

        protected async Task<NotificationTemplate> CreateTestTemplateAsync(string type = "STUDY_REMINDER", string subType = "daily_reminder")
        {
            var template = new NotificationTemplate
            {
                TemplateId = GenerateTestTemplateId(),
                Type = type,
                SubType = subType,
                Language = "en-US",
                TitleTemplate = "Test {title}",
                BodyTemplate = "Test body with {count} items",
                ActionTextTemplate = "Test Action",
                ActionUrlTemplate = "/test/{id}",
                Variables = new List<string> { "title", "count", "id" },
                Priority = "MEDIUM",
                IsActive = true
            };

            return await _templateRepository.CreateAsync(template);
        }

        protected virtual async Task CleanupTestDataAsync()
        {
            try
            {
                // Cleanup notifications
                foreach (var notificationId in _testNotificationIds)
                {
                    foreach (var userId in _testUserIds)
                    {
                        try
                        {
                            await _notificationRepository.DeleteAsync(notificationId, userId);
                        }
                        catch (Exception ex)
                        {
                            _output.WriteLine($"Failed to cleanup notification {notificationId}: {ex.Message}");
                        }
                    }
                }

                // Cleanup preferences
                foreach (var userId in _testUserIds)
                {
                    try
                    {
                        await _preferenceRepository.DeleteAsync(userId);
                    }
                    catch (Exception ex)
                    {
                        _output.WriteLine($"Failed to cleanup preferences for user {userId}: {ex.Message}");
                    }
                }

                // Cleanup templates
                foreach (var templateId in _testTemplateIds)
                {
                    try
                    {
                        await _templateRepository.DeleteAsync(templateId);
                    }
                    catch (Exception ex)
                    {
                        _output.WriteLine($"Failed to cleanup template {templateId}: {ex.Message}");
                    }
                }
            }
            catch (Exception ex)
            {
                _output.WriteLine($"Error during cleanup: {ex.Message}");
            }
        }

        public virtual void Dispose()
        {
            try
            {
                CleanupTestDataAsync().Wait();
            }
            catch (Exception ex)
            {
                _output.WriteLine($"Error during disposal: {ex.Message}");
            }

            _dbContext?.Dispose();
            _dynamoDbClient?.Dispose();
        }
    }
}
