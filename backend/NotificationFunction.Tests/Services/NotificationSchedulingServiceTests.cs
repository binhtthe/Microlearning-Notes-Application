using System;
using System.Threading.Tasks;
using Common.Models;
using NotificationFunction.Tests.TestHelpers;
using Xunit;
using Xunit.Abstractions;

namespace NotificationFunction.Tests.Services
{
    public class NotificationSchedulingServiceTests : TestBase
    {
        public NotificationSchedulingServiceTests(ITestOutputHelper output) : base(output)
        {
        }

        [Fact]
        public void AdjustForQuietHours_WithTimeInQuietHours_ShouldAdjustTime()
        {
            // Arrange
            var quietHours = new QuietHoursSettings
            {
                Enabled = true,
                Start = "22:00",
                End = "07:00",
                Timezone = "UTC"
            };

            var scheduledTime = DateTime.UtcNow.Date.AddHours(23); // 11 PM - in quiet hours

            // Act
            var result = _schedulingService.AdjustForQuietHours(scheduledTime, quietHours);

            // Assert
            Assert.True(result > scheduledTime);
            Assert.Equal(7, result.Hour); // Should be moved to 7 AM next day

            _output.WriteLine($"Adjusted time from {scheduledTime} to {result}");
        }

        [Fact]
        public void AdjustForQuietHours_WithTimeOutsideQuietHours_ShouldNotAdjustTime()
        {
            // Arrange
            var quietHours = new QuietHoursSettings
            {
                Enabled = true,
                Start = "22:00",
                End = "07:00",
                Timezone = "UTC"
            };

            var scheduledTime = DateTime.UtcNow.Date.AddHours(10); // 10 AM - outside quiet hours

            // Act
            var result = _schedulingService.AdjustForQuietHours(scheduledTime, quietHours);

            // Assert
            Assert.Equal(scheduledTime, result);

            _output.WriteLine($"Time not adjusted: {scheduledTime}");
        }

        [Fact]
        public void AdjustForQuietHours_WithDisabledQuietHours_ShouldNotAdjustTime()
        {
            // Arrange
            var quietHours = new QuietHoursSettings
            {
                Enabled = false,
                Start = "22:00",
                End = "07:00",
                Timezone = "UTC"
            };

            var scheduledTime = DateTime.UtcNow.Date.AddHours(23); // 11 PM

            // Act
            var result = _schedulingService.AdjustForQuietHours(scheduledTime, quietHours);

            // Assert
            Assert.Equal(scheduledTime, result);

            _output.WriteLine($"Time not adjusted due to disabled quiet hours: {scheduledTime}");
        }

        [Fact]
        public async Task CalculateOptimalStudyReminderTimeAsync_WithValidUser_ShouldReturnCorrectTime()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var preferences = await CreateTestPreferenceAsync(userId);
            preferences.StudyReminders.ReminderTime = "09:00";
            await _preferenceRepository.UpdateAsync(preferences);

            // Act
            var result = await _schedulingService.CalculateOptimalStudyReminderTimeAsync(userId);

            // Assert
            Assert.Equal(9, result.Hour);
            Assert.Equal(0, result.Minute);

            _output.WriteLine($"Calculated optimal study time: {result}");
        }

        [Fact]
        public async Task CalculateOptimalStudyReminderTimeAsync_WithInvalidTime_ShouldReturnDefault()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var preferences = await CreateTestPreferenceAsync(userId);
            preferences.StudyReminders.ReminderTime = "invalid-time";
            await _preferenceRepository.UpdateAsync(preferences);

            // Act
            var result = await _schedulingService.CalculateOptimalStudyReminderTimeAsync(userId);

            // Assert
            Assert.Equal(9, result.Hour); // Default to 9 AM
            Assert.Equal(0, result.Minute);

            _output.WriteLine($"Used default time due to invalid format: {result}");
        }

        [Theory]
        [InlineData("sunday", "19:00", DayOfWeek.Sunday, 19)]
        [InlineData("monday", "08:00", DayOfWeek.Monday, 8)]
        [InlineData("friday", "17:30", DayOfWeek.Friday, 17)]
        public void CalculateWeeklyReportTime_WithDifferentDays_ShouldReturnCorrectTime(
            string reportDay, string reportTime, DayOfWeek expectedDay, int expectedHour)
        {
            // Act
            var result = _schedulingService.CalculateWeeklyReportTime("test-user", reportDay, reportTime);

            // Assert
            Assert.Equal(expectedDay, result.DayOfWeek);
            Assert.Equal(expectedHour, result.Hour);

            _output.WriteLine($"Weekly report time for {reportDay}: {result}");
        }

        [Fact]
        public void CalculateStreakWarningTime_WithRecentActivity_ShouldReturnFutureTime()
        {
            // Arrange
            var lastActivity = DateTime.UtcNow.AddHours(-10); // 10 hours ago
            var warningHours = 18;

            // Act
            var result = _schedulingService.CalculateStreakWarningTime(lastActivity, warningHours);

            // Assert
            Assert.True(result > DateTime.UtcNow);
            Assert.True(result <= lastActivity.AddHours(warningHours));

            _output.WriteLine($"Streak warning time: {result}");
        }

        [Fact]
        public void CalculateStreakWarningTime_WithOldActivity_ShouldReturnImmediateTime()
        {
            // Arrange
            var lastActivity = DateTime.UtcNow.AddHours(-25); // 25 hours ago (past warning threshold)
            var warningHours = 18;

            // Act
            var result = _schedulingService.CalculateStreakWarningTime(lastActivity, warningHours);

            // Assert
            Assert.True(result > DateTime.UtcNow);
            Assert.True(result <= DateTime.UtcNow.AddMinutes(10)); // Should be scheduled soon

            _output.WriteLine($"Immediate streak warning time: {result}");
        }

        [Fact]
        public async Task CalculateRecurringScheduleAsync_ForDailyReminders_ShouldReturnDailySchedule()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var preferences = await CreateTestPreferenceAsync(userId);
            preferences.StudyReminders.ReminderTime = "09:00";
            await _preferenceRepository.UpdateAsync(preferences);

            var startDate = DateTime.UtcNow.Date;
            var occurrences = 7; // One week

            // Act
            var result = await _schedulingService.CalculateRecurringScheduleAsync(
                userId, "STUDY_REMINDER", "daily_reminder", startDate, occurrences);

            // Assert
            Assert.Equal(occurrences, result.Count);
            Assert.All(result, time => Assert.Equal(9, time.Hour));

            // Verify dates are consecutive
            for (int i = 1; i < result.Count; i++)
            {
                Assert.Equal(1, (result[i] - result[i - 1]).Days);
            }

            _output.WriteLine($"Generated {result.Count} daily reminder times");
        }

        [Fact]
        public async Task CalculateRecurringScheduleAsync_ForWeeklyReports_ShouldReturnWeeklySchedule()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var preferences = await CreateTestPreferenceAsync(userId);
            preferences.ProgressAlerts.ReportDay = "sunday";
            preferences.ProgressAlerts.ReportTime = "19:00";
            await _preferenceRepository.UpdateAsync(preferences);

            var startDate = DateTime.UtcNow.Date;
            var occurrences = 28; // 4 weeks

            // Act
            var result = await _schedulingService.CalculateRecurringScheduleAsync(
                userId, "PROGRESS_ALERT", "weekly_report", startDate, occurrences);

            // Assert
            Assert.Equal(4, result.Count); // Should be 4 weekly reports
            Assert.All(result, time => Assert.Equal(DayOfWeek.Sunday, time.DayOfWeek));
            Assert.All(result, time => Assert.Equal(19, time.Hour));

            _output.WriteLine($"Generated {result.Count} weekly report times");
        }

        [Fact]
        public void CalculateRetryTime_WithDifferentRetryCounts_ShouldUseExponentialBackoff()
        {
            // Arrange
            var originalTime = DateTime.UtcNow;

            // Act & Assert
            var retry0 = _schedulingService.CalculateRetryTime(0, originalTime);
            var retry1 = _schedulingService.CalculateRetryTime(1, originalTime);
            var retry2 = _schedulingService.CalculateRetryTime(2, originalTime);
            var retry3 = _schedulingService.CalculateRetryTime(3, originalTime);

            // Assert exponential backoff
            Assert.Equal(originalTime.AddMinutes(5), retry0);   // 5 minutes
            Assert.Equal(originalTime.AddMinutes(15), retry1);  // 15 minutes
            Assert.Equal(originalTime.AddMinutes(45), retry2);  // 45 minutes
            Assert.Equal(originalTime.AddMinutes(120), retry3); // 2 hours

            _output.WriteLine($"Retry times - 0: {retry0}, 1: {retry1}, 2: {retry2}, 3: {retry3}");
        }

        [Fact]
        public void ShouldThrottleNotification_WithValidParameters_ShouldReturnFalse()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var type = "STUDY_REMINDER";
            var maxPerDay = 5;

            // Act
            var result = _schedulingService.ShouldThrottleNotification(userId, type, maxPerDay);

            // Assert
            Assert.False(result); // Currently always returns false in implementation

            _output.WriteLine($"Throttle check for {userId}: {result}");
        }

        [Fact]
        public async Task CleanupExpiredNotificationsAsync_ShouldCompleteWithoutError()
        {
            // Arrange
            var userId = GenerateTestUserId();
            var expiredNotification = await CreateTestNotificationAsync(userId);
            
            // Set expiration date in the past
            expiredNotification.ExpiresAt = DateTime.UtcNow.AddDays(-1);
            await _notificationRepository.UpdateAsync(expiredNotification);

            // Act & Assert - Should not throw
            await _schedulingService.CleanupExpiredNotificationsAsync();

            _output.WriteLine("Cleanup expired notifications completed successfully");
        }

        [Theory]
        [InlineData("22:00", "07:00", 23, true)]  // 11 PM in quiet hours
        [InlineData("22:00", "07:00", 10, false)] // 10 AM not in quiet hours
        [InlineData("22:00", "07:00", 2, true)]   // 2 AM in quiet hours
        [InlineData("08:00", "18:00", 12, true)]  // Noon in day quiet hours
        [InlineData("08:00", "18:00", 20, false)] // 8 PM not in day quiet hours
        public void AdjustForQuietHours_WithVariousScenarios_ShouldHandleCorrectly(
            string startTime, string endTime, int testHour, bool shouldAdjust)
        {
            // Arrange
            var quietHours = new QuietHoursSettings
            {
                Enabled = true,
                Start = startTime,
                End = endTime,
                Timezone = "UTC"
            };

            var scheduledTime = DateTime.UtcNow.Date.AddHours(testHour);

            // Act
            var result = _schedulingService.AdjustForQuietHours(scheduledTime, quietHours);

            // Assert
            if (shouldAdjust)
            {
                Assert.NotEqual(scheduledTime, result);
                _output.WriteLine($"Time {testHour}:00 was adjusted from {scheduledTime} to {result}");
            }
            else
            {
                Assert.Equal(scheduledTime, result);
                _output.WriteLine($"Time {testHour}:00 was not adjusted: {scheduledTime}");
            }
        }
    }
}
