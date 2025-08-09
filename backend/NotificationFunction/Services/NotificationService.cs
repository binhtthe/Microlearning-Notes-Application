using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;

namespace NotificationFunction.Services
{
    public class NotificationService
    {
        private readonly INotificationRepository _notificationRepository;
        private readonly INotificationPreferenceRepository _preferenceRepository;
        private readonly INotificationTemplateRepository _templateRepository;
        private readonly NotificationTemplateService _templateService;
        private readonly NotificationSchedulingService _schedulingService;

        public NotificationService(
            INotificationRepository notificationRepository,
            INotificationPreferenceRepository preferenceRepository,
            INotificationTemplateRepository templateRepository,
            NotificationTemplateService templateService,
            NotificationSchedulingService schedulingService)
        {
            _notificationRepository = notificationRepository;
            _preferenceRepository = preferenceRepository;
            _templateRepository = templateRepository;
            _templateService = templateService;
            _schedulingService = schedulingService;
        }

        public async Task<NotificationResponse> CreateNotificationAsync(CreateNotificationRequest request)
        {
            try
            {
                Console.WriteLine($"[NotificationService] Creating notification for user {request.UserId}");

                // Check user preferences to see if this notification type is enabled
                var preferences = await _preferenceRepository.GetOrCreateDefaultAsync(request.UserId);
                if (!IsNotificationEnabled(preferences, request.Type, request.SubType))
                {
                    Console.WriteLine($"[NotificationService] Notification type {request.Type}:{request.SubType} is disabled for user {request.UserId}");
                    return null; // Don't create disabled notifications
                }

                // Apply quiet hours if applicable
                var scheduledFor = request.ScheduledFor ?? DateTime.UtcNow;
                if (ShouldRespectQuietHours(request.Priority, preferences))
                {
                    scheduledFor = _schedulingService.AdjustForQuietHours(scheduledFor, preferences.GlobalSettings.QuietHours);
                }

                var notification = new Notification
                {
                    UserId = request.UserId,
                    Type = request.Type,
                    SubType = request.SubType,
                    Priority = request.Priority,
                    Title = request.Title,
                    Body = request.Body,
                    ActionText = request.ActionText,
                    ActionUrl = request.ActionUrl,
                    Data = request.Data,
                    ScheduledFor = scheduledFor,
                    DeliveryChannels = request.DeliveryChannels,
                    ExpiresAt = request.ExpiresAt,
                    TemplateId = request.TemplateId,
                    TemplateVariables = request.TemplateVariables,
                    SentAt = DateTime.UtcNow // Set SentAt since default status is now SENT
                };

                var createdNotification = await _notificationRepository.CreateAsync(notification);
                return MapToResponse(createdNotification);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error creating notification: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationResponse> CreateFromTemplateAsync(string userId, string type, string subType, Dictionary<string, object> variables, DateTime? scheduledFor = null, bool sendImmediately = false)
        {
            try
            {
                Console.WriteLine($"[NotificationService] Creating notification from template {type}:{subType} for user {userId}, sendImmediately: {sendImmediately}");

                // Get the template
                var template = await _templateRepository.GetByTypeAndSubTypeAsync(type, subType);
                if (template == null)
                {
                    throw new InvalidOperationException($"Template not found for {type}:{subType}");
                }

                // Process the template
                var processedTemplate = await _templateService.ProcessTemplateAsync(template, variables);

                var request = new CreateNotificationRequest
                {
                    UserId = userId,
                    Type = type,
                    SubType = subType,
                    Priority = template.Priority,
                    Title = processedTemplate.Title,
                    Body = processedTemplate.Body,
                    ActionText = processedTemplate.ActionText,
                    ActionUrl = processedTemplate.ActionUrl,
                    ScheduledFor = scheduledFor,
                    TemplateId = template.TemplateId,
                    TemplateVariables = variables
                };

                return await CreateNotificationAsync(request, sendImmediately);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error creating notification from template: {ex.Message}");
                throw;
            }
        }

        public async Task<GetNotificationsResponse> GetUserNotificationsAsync(GetNotificationsRequest request)
        {
            try
            {
                Console.WriteLine($"[NotificationService] Getting notifications for user {request.UserId}");

                List<Notification> notifications;

                if (!string.IsNullOrEmpty(request.Type))
                {
                    // Get by type, then filter to only user-visible notifications
                    var allNotifications = await _notificationRepository.GetByUserIdAndTypeAsync(request.UserId, request.Type, request.Limit);
                    notifications = allNotifications.Where(n => IsUserVisibleStatus(n.Status)).ToList();
                }
                else if (!string.IsNullOrEmpty(request.Status))
                {
                    // Only allow querying for user-visible statuses
                    if (IsUserVisibleStatus(request.Status))
                    {
                        notifications = await _notificationRepository.GetByUserIdAndStatusAsync(request.UserId, request.Status, request.Limit);
                    }
                    else
                    {
                        Console.WriteLine($"[NotificationService] Requested status '{request.Status}' is not user-visible, returning empty result");
                        notifications = new List<Notification>();
                    }
                }
                else if (request.FromDate.HasValue && request.ToDate.HasValue)
                {
                    // Get by date range, then filter to only user-visible notifications
                    var allNotifications = await _notificationRepository.GetNotificationsByDateRangeAsync(request.UserId, request.FromDate.Value, request.ToDate.Value, request.Limit);
                    notifications = allNotifications.Where(n => IsUserVisibleStatus(n.Status)).ToList();
                }
                else
                {
                    // Use the new method that only returns user-visible notifications
                    notifications = await _notificationRepository.GetUserVisibleNotificationsAsync(request.UserId, request.Limit, request.LastEvaluatedKey);
                }

                // Apply additional filters
                if (!request.IncludeRead)
                {
                    notifications = notifications.Where(n => n.Status != "READ" && n.Status != "read").ToList();
                }

                if (!request.IncludeDismissed)
                {
                    notifications = notifications.Where(n => n.Status != "DISMISSED").ToList();
                }

                var unreadCount = await _notificationRepository.GetUnreadCountAsync(request.UserId);
                var totalCount = await _notificationRepository.GetTotalCountAsync(request.UserId);

                return new GetNotificationsResponse
                {
                    Notifications = notifications.Select(MapToResponse).ToList(),
                    TotalCount = totalCount,
                    UnreadCount = unreadCount,
                    HighPriorityCount = notifications.Count(n => n.IsHighPriority),
                    CriticalCount = notifications.Count(n => n.IsCritical),
                    LastNotificationAt = notifications.FirstOrDefault()?.CreatedAt,
                    HasMore = notifications.Count == request.Limit
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error getting user notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationResponse> GetNotificationByIdAsync(string notificationId, string userId)
        {
            try
            {
                var notification = await _notificationRepository.GetByIdAsync(notificationId, userId);
                return notification != null ? MapToResponse(notification) : null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error getting notification by ID: {ex.Message}");
                throw;
            }
        }

        public async Task<bool> MarkAsReadAsync(string notificationId, string userId)
        {
            try
            {
                await _notificationRepository.MarkAsReadAsync(notificationId, userId, DateTime.UtcNow);
                Console.WriteLine($"[NotificationService] Marked notification {notificationId} as read");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error marking notification as read: {ex.Message}");
                return false;
            }
        }

        public async Task<bool> DismissNotificationAsync(string notificationId, string userId)
        {
            try
            {
                await _notificationRepository.MarkAsDismissedAsync(notificationId, userId, DateTime.UtcNow);
                Console.WriteLine($"[NotificationService] Dismissed notification {notificationId}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error dismissing notification: {ex.Message}");
                return false;
            }
        }

        public async Task<int> BulkMarkAsReadAsync(List<string> notificationIds, string userId)
        {
            try
            {
                await _notificationRepository.BulkUpdateStatusAsync(notificationIds, userId, "READ");
                Console.WriteLine($"[NotificationService] Bulk marked {notificationIds.Count} notifications as read");
                return notificationIds.Count;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error bulk marking as read: {ex.Message}");
                return 0;
            }
        }

        public async Task<bool> MarkAsSentAsync(string notificationId, string userId)
        {
            try
            {
                await _notificationRepository.BulkUpdateStatusAsync(new List<string> { notificationId }, userId, "SENT");
                Console.WriteLine($"[NotificationService] Marked notification {notificationId} as sent");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error marking notification as sent: {ex.Message}");
                return false;
            }
        }

        public async Task<int> BulkMarkAsSentAsync(List<string> notificationIds, string userId)
        {
            try
            {
                await _notificationRepository.BulkUpdateStatusAsync(notificationIds, userId, "SENT");
                Console.WriteLine($"[NotificationService] Bulk marked {notificationIds.Count} notifications as sent");
                return notificationIds.Count;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error bulk marking as sent: {ex.Message}");
                return 0;
            }
        }

        public async Task<List<NotificationResponse>> GetPendingNotificationsAsync(DateTime? scheduledBefore = null)
        {
            try
            {
                var notifications = await _notificationRepository.GetPendingNotificationsAsync(scheduledBefore ?? DateTime.UtcNow);
                return notifications.Select(MapToResponse).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error getting pending notifications: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationSummaryResponse> GetUserSummaryAsync(string userId)
        {
            try
            {
                var totalCount = await _notificationRepository.GetTotalCountAsync(userId);
                var unreadCount = await _notificationRepository.GetUnreadCountAsync(userId);
                var highPriorityNotifications = await _notificationRepository.GetHighPriorityNotificationsAsync(userId, 10);
                var recentNotifications = await _notificationRepository.GetByUserIdAsync(userId, 5);

                var today = DateTime.UtcNow.Date;
                var thisWeek = DateTime.UtcNow.AddDays(-7);
                
                var todayNotifications = await _notificationRepository.GetNotificationsByDateRangeAsync(userId, today, today.AddDays(1), 100);
                var weekNotifications = await _notificationRepository.GetNotificationsByDateRangeAsync(userId, thisWeek, DateTime.UtcNow, 100);

                return new NotificationSummaryResponse
                {
                    UserId = userId,
                    TotalNotifications = totalCount,
                    UnreadCount = unreadCount,
                    TodayCount = todayNotifications.Count,
                    ThisWeekCount = weekNotifications.Count,
                    HighPriorityUnread = highPriorityNotifications.Count(n => n.Status == "SENT"),
                    CriticalUnread = highPriorityNotifications.Count(n => n.IsCritical && n.Status == "SENT"),
                    LastNotificationAt = recentNotifications.FirstOrDefault()?.CreatedAt,
                    RecentNotifications = recentNotifications.Select(MapToResponse).ToList()
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationService] Error getting user summary: {ex.Message}");
                throw;
            }
        }

        private bool IsNotificationEnabled(NotificationPreference preferences, string type, string subType)
        {
            if (!preferences.GlobalSettings.Enabled)
                return false;

            return type switch
            {
                "STUDY_REMINDER" => preferences.StudyReminders.Enabled && GetStudyReminderSetting(preferences.StudyReminders, subType),
                "ACHIEVEMENT" => preferences.Achievements.Enabled && GetAchievementSetting(preferences.Achievements, subType),
                "CONTENT_UPDATE" => preferences.ContentUpdates.Enabled && GetContentUpdateSetting(preferences.ContentUpdates, subType),
                "PROGRESS_ALERT" => preferences.ProgressAlerts.Enabled && GetProgressAlertSetting(preferences.ProgressAlerts, subType),
                "SYSTEM" => preferences.SystemNotifications.Enabled && GetSystemNotificationSetting(preferences.SystemNotifications, subType),
                _ => true
            };
        }

        private bool GetStudyReminderSetting(StudyReminderSettings settings, string subType) => subType switch
        {
            "daily_reminder" => settings.DailyReminder,
            "overdue_alert" => settings.OverdueAlerts,
            "weekly_summary" => settings.WeeklySummary,
            "goal_reminder" => settings.GoalReminders,
            _ => true
        };

        private bool GetAchievementSetting(AchievementSettings settings, string subType) => subType switch
        {
            "study_streak" => settings.StreakNotifications,
            "review_milestone" or "note_milestone" => settings.MilestoneNotifications,
            "mastery_achievement" => settings.MasteryNotifications,
            "daily_goal" => settings.DailyGoalNotifications,
            _ => true
        };

        private bool GetContentUpdateSetting(ContentUpdateSettings settings, string subType) => subType switch
        {
            "note_created" => settings.NoteCreated,
            "atoms_extracted" => settings.AtomsExtracted,
            "note_updated" => settings.NoteUpdated,
            "import_completed" => settings.ImportCompleted,
            "mindmap_updated" => settings.MindmapUpdated,
            _ => true
        };

        private bool GetProgressAlertSetting(ProgressAlertSettings settings, string subType) => subType switch
        {
            "behind_goals" => settings.GoalAlerts,
            "streak_at_risk" => settings.StreakWarnings,
            "weekly_report" => settings.WeeklyReports,
            "monthly_analytics" => settings.MonthlyAnalytics,
            "difficulty_spike" => settings.DifficultyAlerts,
            "learning_plateau" => settings.PlateauSuggestions,
            _ => true
        };

        private bool GetSystemNotificationSetting(SystemNotificationSettings settings, string subType) => subType switch
        {
            "maintenance_notice" => settings.Maintenance,
            "feature_update" => settings.FeatureUpdates,
            "security_alert" => settings.SecurityAlerts, // Always true - cannot be disabled
            "service_disruption" => settings.ServiceStatus,
            "backup_completed" => settings.BackupConfirmations,
            "subscription_expiring" => settings.SubscriptionAlerts,
            "terms_update" => settings.TermsUpdates,
            _ => !settings.CriticalOnly
        };

        private bool ShouldRespectQuietHours(string priority, NotificationPreference preferences)
        {
            if (!preferences.GlobalSettings.QuietHours.Enabled)
                return false;

            // Critical and High priority notifications bypass quiet hours
            return priority != "CRITICAL" && priority != "HIGH";
        }

        /// <summary>
        /// Determines if a notification status is visible to users.
        /// Users should only see notifications that have been successfully sent to them.
        /// </summary>
        private bool IsUserVisibleStatus(string status)
        {
            return status switch
            {
                "SENT" => true,      // Successfully delivered to user
                "READ" => true,      // User has read the notification (uppercase)
                "read" => true,      // User has read the notification (lowercase - legacy)
                "DISMISSED" => true, // User has dismissed the notification
                "PENDING" => false,  // System-level: not yet delivered
                "FAILED" => false,   // System-level: delivery failed
                _ => false           // Unknown status, default to not visible
            };
        }

        private NotificationResponse MapToResponse(Notification notification)
        {
            return new NotificationResponse
            {
                NotificationId = notification.NotificationId,
                UserId = notification.UserId,
                Type = notification.Type,
                SubType = notification.SubType,
                Priority = notification.Priority,
                Title = notification.Title,
                Body = notification.Body,
                ActionText = notification.ActionText,
                ActionUrl = notification.ActionUrl,
                Data = notification.Data,
                ScheduledFor = notification.ScheduledFor,
                CreatedAt = notification.CreatedAt,
                SentAt = notification.SentAt,
                ReadAt = notification.ReadAt,
                Status = notification.Status,
                DeliveryChannels = notification.DeliveryChannels,
                ExpiresAt = notification.ExpiresAt,
                IsExpired = notification.IsExpired,
                IsHighPriority = notification.IsHighPriority,
                IsCritical = notification.IsCritical
            };
        }
    }
}
