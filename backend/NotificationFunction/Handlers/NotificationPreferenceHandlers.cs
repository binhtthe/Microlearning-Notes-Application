using System;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Repositories;
using Common.Requests;

namespace NotificationFunction.Handlers
{
    public class GetNotificationPreferencesHandler : BaseHandler
    {
        private readonly INotificationPreferenceRepository _preferenceRepository;

        public GetNotificationPreferencesHandler(INotificationPreferenceRepository preferenceRepository)
        {
            _preferenceRepository = preferenceRepository;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[GetNotificationPreferencesHandler] Processing get preferences request");

                var userId = request.QueryStringParameters?.ContainsKey("userId") == true ? request.QueryStringParameters["userId"] : null;
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "Bad Request", "userId query parameter is required");
                }

                var preferences = await _preferenceRepository.GetOrCreateDefaultAsync(userId);
                
                Console.WriteLine($"[GetNotificationPreferencesHandler] Successfully retrieved preferences for user {userId}");
                return CreateSuccessResponse(preferences, "Notification preferences retrieved successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GetNotificationPreferencesHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }
    }

    public class UpdateNotificationPreferencesHandler : BaseHandler
    {
        private readonly INotificationPreferenceRepository _preferenceRepository;

        public UpdateNotificationPreferencesHandler(INotificationPreferenceRepository preferenceRepository)
        {
            _preferenceRepository = preferenceRepository;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                Console.WriteLine("[UpdateNotificationPreferencesHandler] Processing update preferences request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Bad Request", "Request body is required");
                }

                var updateRequest = JsonHelper.Deserialize<UpdateNotificationPreferenceRequest>(request.Body);
                if (updateRequest == null)
                {
                    return CreateErrorResponse(400, "Bad Request", "Invalid request format");
                }

                var userId = request.QueryStringParameters?.ContainsKey("userId") == true ? request.QueryStringParameters["userId"] : null;
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(400, "Bad Request", "userId query parameter is required");
                }

                // Get existing preferences or create default
                var existingPreferences = await _preferenceRepository.GetOrCreateDefaultAsync(userId);

                // Update only the provided fields
                if (updateRequest.GlobalSettings != null)
                {
                    UpdateGlobalSettings(existingPreferences.GlobalSettings, updateRequest.GlobalSettings);
                }

                if (updateRequest.StudyReminders != null)
                {
                    UpdateStudyReminderSettings(existingPreferences.StudyReminders, updateRequest.StudyReminders);
                }

                if (updateRequest.Achievements != null)
                {
                    UpdateAchievementSettings(existingPreferences.Achievements, updateRequest.Achievements);
                }

                if (updateRequest.ContentUpdates != null)
                {
                    UpdateContentUpdateSettings(existingPreferences.ContentUpdates, updateRequest.ContentUpdates);
                }

                if (updateRequest.ProgressAlerts != null)
                {
                    UpdateProgressAlertSettings(existingPreferences.ProgressAlerts, updateRequest.ProgressAlerts);
                }

                if (updateRequest.SystemNotifications != null)
                {
                    UpdateSystemNotificationSettings(existingPreferences.SystemNotifications, updateRequest.SystemNotifications);
                }

                var updatedPreferences = await _preferenceRepository.UpdateAsync(existingPreferences);

                Console.WriteLine($"[UpdateNotificationPreferencesHandler] Successfully updated preferences for user {userId}");
                return CreateSuccessResponse(updatedPreferences, "Notification preferences updated successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[UpdateNotificationPreferencesHandler] Error: {ex.Message}");
                return CreateErrorResponse(500, "Internal Server Error", ex.Message);
            }
        }

        private void UpdateGlobalSettings(Common.Models.GlobalNotificationSettings existing, GlobalNotificationSettingsRequest update)
        {
            if (update.Enabled.HasValue) existing.Enabled = update.Enabled.Value;
            if (update.MaxDailyNotifications.HasValue) existing.MaxDailyNotifications = update.MaxDailyNotifications.Value;
            if (update.DeliveryChannels != null) existing.DeliveryChannels = update.DeliveryChannels;
            
            if (update.QuietHours != null)
            {
                if (update.QuietHours.Enabled.HasValue) existing.QuietHours.Enabled = update.QuietHours.Enabled.Value;
                if (!string.IsNullOrEmpty(update.QuietHours.Start)) existing.QuietHours.Start = update.QuietHours.Start;
                if (!string.IsNullOrEmpty(update.QuietHours.End)) existing.QuietHours.End = update.QuietHours.End;
                if (!string.IsNullOrEmpty(update.QuietHours.Timezone)) existing.QuietHours.Timezone = update.QuietHours.Timezone;
            }
        }

        private void UpdateStudyReminderSettings(Common.Models.StudyReminderSettings existing, StudyReminderSettingsRequest update)
        {
            if (update.Enabled.HasValue) existing.Enabled = update.Enabled.Value;
            if (update.DailyReminder.HasValue) existing.DailyReminder = update.DailyReminder.Value;
            if (update.OverdueAlerts.HasValue) existing.OverdueAlerts = update.OverdueAlerts.Value;
            if (update.WeeklySummary.HasValue) existing.WeeklySummary = update.WeeklySummary.Value;
            if (update.GoalReminders.HasValue) existing.GoalReminders = update.GoalReminders.Value;
            if (!string.IsNullOrEmpty(update.ReminderTime)) existing.ReminderTime = update.ReminderTime;
            if (update.MaxDailyReminders.HasValue) existing.MaxDailyReminders = update.MaxDailyReminders.Value;
            if (update.SnoozeOptions != null) existing.SnoozeOptions = update.SnoozeOptions;
        }

        private void UpdateAchievementSettings(Common.Models.AchievementSettings existing, AchievementSettingsRequest update)
        {
            if (update.Enabled.HasValue) existing.Enabled = update.Enabled.Value;
            if (update.StreakNotifications.HasValue) existing.StreakNotifications = update.StreakNotifications.Value;
            if (update.MilestoneNotifications.HasValue) existing.MilestoneNotifications = update.MilestoneNotifications.Value;
            if (update.MasteryNotifications.HasValue) existing.MasteryNotifications = update.MasteryNotifications.Value;
            if (update.DailyGoalNotifications.HasValue) existing.DailyGoalNotifications = update.DailyGoalNotifications.Value;
            if (!string.IsNullOrEmpty(update.CelebrationLevel)) existing.CelebrationLevel = update.CelebrationLevel;
            if (update.ShareAchievements.HasValue) existing.ShareAchievements = update.ShareAchievements.Value;
        }

        private void UpdateContentUpdateSettings(Common.Models.ContentUpdateSettings existing, ContentUpdateSettingsRequest update)
        {
            if (update.Enabled.HasValue) existing.Enabled = update.Enabled.Value;
            if (update.NoteCreated.HasValue) existing.NoteCreated = update.NoteCreated.Value;
            if (update.AtomsExtracted.HasValue) existing.AtomsExtracted = update.AtomsExtracted.Value;
            if (update.NoteUpdated.HasValue) existing.NoteUpdated = update.NoteUpdated.Value;
            if (update.ImportCompleted.HasValue) existing.ImportCompleted = update.ImportCompleted.Value;
            if (update.MindmapUpdated.HasValue) existing.MindmapUpdated = update.MindmapUpdated.Value;
            if (!string.IsNullOrEmpty(update.DeliveryMode)) existing.DeliveryMode = update.DeliveryMode;
            if (!string.IsNullOrEmpty(update.DigestTime)) existing.DigestTime = update.DigestTime;
        }

        private void UpdateProgressAlertSettings(Common.Models.ProgressAlertSettings existing, ProgressAlertSettingsRequest update)
        {
            if (update.Enabled.HasValue) existing.Enabled = update.Enabled.Value;
            if (update.GoalAlerts.HasValue) existing.GoalAlerts = update.GoalAlerts.Value;
            if (update.StreakWarnings.HasValue) existing.StreakWarnings = update.StreakWarnings.Value;
            if (update.WeeklyReports.HasValue) existing.WeeklyReports = update.WeeklyReports.Value;
            if (update.MonthlyAnalytics.HasValue) existing.MonthlyAnalytics = update.MonthlyAnalytics.Value;
            if (update.DifficultyAlerts.HasValue) existing.DifficultyAlerts = update.DifficultyAlerts.Value;
            if (update.PlateauSuggestions.HasValue) existing.PlateauSuggestions = update.PlateauSuggestions.Value;
            if (update.AlertThreshold.HasValue) existing.AlertThreshold = update.AlertThreshold.Value;
            if (update.StreakWarningHours.HasValue) existing.StreakWarningHours = update.StreakWarningHours.Value;
            if (!string.IsNullOrEmpty(update.ReportDay)) existing.ReportDay = update.ReportDay;
            if (!string.IsNullOrEmpty(update.ReportTime)) existing.ReportTime = update.ReportTime;
        }

        private void UpdateSystemNotificationSettings(Common.Models.SystemNotificationSettings existing, SystemNotificationSettingsRequest update)
        {
            if (update.Enabled.HasValue) existing.Enabled = update.Enabled.Value;
            if (update.Maintenance.HasValue) existing.Maintenance = update.Maintenance.Value;
            if (update.FeatureUpdates.HasValue) existing.FeatureUpdates = update.FeatureUpdates.Value;
            // SecurityAlerts cannot be disabled
            if (update.ServiceStatus.HasValue) existing.ServiceStatus = update.ServiceStatus.Value;
            if (update.BackupConfirmations.HasValue) existing.BackupConfirmations = update.BackupConfirmations.Value;
            if (update.SubscriptionAlerts.HasValue) existing.SubscriptionAlerts = update.SubscriptionAlerts.Value;
            if (update.TermsUpdates.HasValue) existing.TermsUpdates = update.TermsUpdates.Value;
            if (update.CriticalOnly.HasValue) existing.CriticalOnly = update.CriticalOnly.Value;
        }
    }
}
