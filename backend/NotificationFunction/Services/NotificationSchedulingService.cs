using System;
using System.Collections.Generic;
using System.Globalization;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;

namespace NotificationFunction.Services
{
    public class NotificationSchedulingService
    {
        private readonly INotificationRepository _notificationRepository;
        private readonly INotificationPreferenceRepository _preferenceRepository;

        public NotificationSchedulingService(
            INotificationRepository notificationRepository,
            INotificationPreferenceRepository preferenceRepository)
        {
            _notificationRepository = notificationRepository;
            _preferenceRepository = preferenceRepository;
        }

        public DateTime AdjustForQuietHours(DateTime scheduledTime, QuietHoursSettings quietHours)
        {
            if (!quietHours.Enabled)
                return scheduledTime;

            try
            {
                // Parse quiet hours
                if (!TimeSpan.TryParse(quietHours.Start, out var startTime) ||
                    !TimeSpan.TryParse(quietHours.End, out var endTime))
                {
                    Console.WriteLine("[NotificationSchedulingService] Invalid quiet hours format, using original time");
                    return scheduledTime;
                }

                var timeOfDay = scheduledTime.TimeOfDay;

                // Check if the scheduled time falls within quiet hours
                bool isInQuietHours;
                if (startTime < endTime)
                {
                    // Same day quiet hours (e.g., 22:00 to 07:00 next day)
                    isInQuietHours = timeOfDay >= startTime && timeOfDay <= endTime;
                }
                else
                {
                    // Overnight quiet hours (e.g., 22:00 to 07:00 next day)
                    isInQuietHours = timeOfDay >= startTime || timeOfDay <= endTime;
                }

                if (isInQuietHours)
                {
                    // Move to the end of quiet hours
                    var adjustedTime = scheduledTime.Date.Add(endTime);
                    
                    // If end time is earlier in the day than start time, it's next day
                    if (endTime < startTime)
                    {
                        adjustedTime = adjustedTime.AddDays(1);
                    }

                    // If the adjusted time is in the past, move to next day
                    if (adjustedTime <= DateTime.UtcNow)
                    {
                        adjustedTime = adjustedTime.AddDays(1);
                    }

                    Console.WriteLine($"[NotificationSchedulingService] Adjusted time from {scheduledTime} to {adjustedTime} due to quiet hours");
                    return adjustedTime;
                }

                return scheduledTime;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error adjusting for quiet hours: {ex.Message}");
                return scheduledTime;
            }
        }

        public async Task<DateTime> CalculateOptimalStudyReminderTimeAsync(string userId)
        {
            try
            {
                var preferences = await _preferenceRepository.GetOrCreateDefaultAsync(userId);
                var reminderTime = preferences.StudyReminders.ReminderTime;

                if (TimeSpan.TryParse(reminderTime, out var timeOfDay))
                {
                    var today = DateTime.UtcNow.Date;
                    var scheduledTime = today.Add(timeOfDay);

                    // If the time has already passed today, schedule for tomorrow
                    if (scheduledTime <= DateTime.UtcNow)
                    {
                        scheduledTime = scheduledTime.AddDays(1);
                    }

                    return scheduledTime;
                }

                // Fallback to default 9 AM if parsing fails
                Console.WriteLine($"[NotificationSchedulingService] Failed to parse reminder time '{reminderTime}', using default 9 AM");
                return DateTime.UtcNow.Date.AddHours(9);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error calculating optimal study reminder time: {ex.Message}");
                return DateTime.UtcNow.Date.AddHours(9); // Default to 9 AM
            }
        }

        public DateTime CalculateWeeklyReportTime(string userId, string reportDay = "sunday", string reportTime = "19:00")
        {
            try
            {
                // Parse the report day
                if (!Enum.TryParse<DayOfWeek>(reportDay, true, out var targetDay))
                {
                    targetDay = DayOfWeek.Sunday; // Default to Sunday
                }

                // Parse the report time
                if (!TimeSpan.TryParse(reportTime, out var timeOfDay))
                {
                    timeOfDay = new TimeSpan(19, 0, 0); // Default to 7 PM
                }

                var today = DateTime.UtcNow.Date;
                var daysUntilTarget = ((int)targetDay - (int)today.DayOfWeek + 7) % 7;
                
                // If it's the target day but the time has passed, schedule for next week
                if (daysUntilTarget == 0 && DateTime.UtcNow.TimeOfDay > timeOfDay)
                {
                    daysUntilTarget = 7;
                }

                var scheduledDate = today.AddDays(daysUntilTarget).Add(timeOfDay);
                
                Console.WriteLine($"[NotificationSchedulingService] Weekly report scheduled for {scheduledDate}");
                return scheduledDate;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error calculating weekly report time: {ex.Message}");
                return DateTime.UtcNow.AddDays(7); // Default to next week
            }
        }

        public DateTime CalculateStreakWarningTime(DateTime lastActivity, int warningHours = 18)
        {
            try
            {
                var warningTime = lastActivity.AddHours(warningHours);
                
                // Don't schedule warnings in the past
                if (warningTime <= DateTime.UtcNow)
                {
                    warningTime = DateTime.UtcNow.AddMinutes(5); // Schedule for 5 minutes from now
                }

                Console.WriteLine($"[NotificationSchedulingService] Streak warning scheduled for {warningTime}");
                return warningTime;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error calculating streak warning time: {ex.Message}");
                return DateTime.UtcNow.AddHours(18);
            }
        }

        public async Task<List<DateTime>> CalculateRecurringScheduleAsync(string userId, string type, string subType, DateTime startDate, int occurrences = 30)
        {
            try
            {
                var schedule = new List<DateTime>();
                var preferences = await _preferenceRepository.GetOrCreateDefaultAsync(userId);

                switch (type)
                {
                    case "STUDY_REMINDER" when subType == "daily_reminder":
                        // Daily reminders at user's preferred time
                        var reminderTime = TimeSpan.TryParse(preferences.StudyReminders.ReminderTime, out var time) ? time : new TimeSpan(9, 0, 0);
                        for (int i = 0; i < occurrences; i++)
                        {
                            var scheduledTime = startDate.Date.AddDays(i).Add(reminderTime);
                            scheduledTime = AdjustForQuietHours(scheduledTime, preferences.GlobalSettings.QuietHours);
                            schedule.Add(scheduledTime);
                        }
                        break;

                    case "STUDY_REMINDER" when subType == "weekly_summary":
                        // Weekly summaries
                        var reportDay = preferences.ProgressAlerts.ReportDay;
                        var reportTime = preferences.ProgressAlerts.ReportTime;
                        var weeklyTime = CalculateWeeklyReportTime(userId, reportDay, reportTime);
                        
                        for (int i = 0; i < occurrences / 7; i++)
                        {
                            schedule.Add(weeklyTime.AddDays(i * 7));
                        }
                        break;

                    case "PROGRESS_ALERT" when subType == "weekly_report":
                        // Same as weekly summary
                        var weeklyReportTime = CalculateWeeklyReportTime(userId, preferences.ProgressAlerts.ReportDay, preferences.ProgressAlerts.ReportTime);
                        for (int i = 0; i < occurrences / 7; i++)
                        {
                            schedule.Add(weeklyReportTime.AddDays(i * 7));
                        }
                        break;

                    case "PROGRESS_ALERT" when subType == "monthly_analytics":
                        // Monthly reports on the first Sunday of each month
                        var monthlyTime = CalculateMonthlyReportTime(startDate);
                        for (int i = 0; i < occurrences / 30; i++)
                        {
                            schedule.Add(monthlyTime.AddMonths(i));
                        }
                        break;

                    default:
                        Console.WriteLine($"[NotificationSchedulingService] No recurring schedule defined for {type}:{subType}");
                        break;
                }

                Console.WriteLine($"[NotificationSchedulingService] Generated {schedule.Count} scheduled times for {type}:{subType}");
                return schedule;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error calculating recurring schedule: {ex.Message}");
                return new List<DateTime>();
            }
        }

        public bool ShouldThrottleNotification(string userId, string type, int maxPerDay = 5)
        {
            try
            {
                // This would typically check against a cache or database
                // For now, we'll implement a simple check
                // In a real implementation, you'd track notification counts per user per day
                
                Console.WriteLine($"[NotificationSchedulingService] Checking throttle for user {userId}, type {type}");
                
                // TODO: Implement actual throttling logic with Redis or DynamoDB
                // For now, always allow notifications
                return false;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error checking throttle: {ex.Message}");
                return false; // Allow notification if check fails
            }
        }

        public DateTime CalculateRetryTime(int retryCount, DateTime originalTime)
        {
            try
            {
                // Exponential backoff: 5 minutes, 15 minutes, 45 minutes, 2 hours, 6 hours
                var delayMinutes = retryCount switch
                {
                    0 => 5,
                    1 => 15,
                    2 => 45,
                    3 => 120,
                    4 => 360,
                    _ => 1440 // 24 hours for subsequent retries
                };

                var retryTime = originalTime.AddMinutes(delayMinutes);
                Console.WriteLine($"[NotificationSchedulingService] Retry {retryCount} scheduled for {retryTime}");
                return retryTime;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error calculating retry time: {ex.Message}");
                return originalTime.AddHours(1); // Default to 1 hour
            }
        }

        private DateTime CalculateMonthlyReportTime(DateTime baseDate)
        {
            try
            {
                var firstDayOfMonth = new DateTime(baseDate.Year, baseDate.Month, 1);
                var firstSunday = firstDayOfMonth;
                
                // Find the first Sunday of the month
                while (firstSunday.DayOfWeek != DayOfWeek.Sunday)
                {
                    firstSunday = firstSunday.AddDays(1);
                }

                // Set time to 7 PM
                return firstSunday.Add(new TimeSpan(19, 0, 0));
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error calculating monthly report time: {ex.Message}");
                return baseDate.AddDays(30); // Fallback to 30 days later
            }
        }

        public async Task CleanupExpiredNotificationsAsync()
        {
            try
            {
                Console.WriteLine("[NotificationSchedulingService] Cleaning up expired notifications");
                var expiredBefore = DateTime.UtcNow.AddDays(-30); // Remove notifications older than 30 days
                await _notificationRepository.DeleteExpiredNotificationsAsync(expiredBefore);
                Console.WriteLine("[NotificationSchedulingService] Expired notifications cleanup completed");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationSchedulingService] Error cleaning up expired notifications: {ex.Message}");
                throw;
            }
        }
    }
}
