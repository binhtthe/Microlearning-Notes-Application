using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Helpers;

[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace StudyReminderFunction
{
    /// <summary>
    /// Lambda function for generating study reminders and progress alerts
    /// Triggered by EventBridge on a schedule (e.g., daily at 9 AM)
    /// </summary>
    public class Function
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly HttpClient _httpClient;
        private readonly string _notificationApiUrl;
        private readonly string _atomsTable;
        private readonly string _usersTable;
        private readonly string _unifiedReviewSessionsTable;

        public Function()
        {
            _dynamoDbClient = new AmazonDynamoDBClient();
            _httpClient = new HttpClient();
            
            _notificationApiUrl = Environment.GetEnvironmentVariable("NOTIFICATION_API_URL") 
                ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notifications";
            
            _atomsTable = Environment.GetEnvironmentVariable("ATOMS_TABLE") ?? "Atoms";
            _usersTable = Environment.GetEnvironmentVariable("USERS_TABLE") ?? "Users";
            _unifiedReviewSessionsTable = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE") ?? "UnifiedReviewSessions";
        }

        /// <summary>
        /// Main Lambda function handler for EventBridge scheduled events
        /// </summary>
        public async Task FunctionHandler(object input, ILambdaContext context)
        {
            context.Logger.LogInformation("[StudyReminder] Starting scheduled study reminder processing");

            try
            {
                // Get all active users
                var activeUsers = await GetActiveUsersAsync(context);
                context.Logger.LogInformation($"[StudyReminder] Found {activeUsers.Count} active users");

                // Process each user
                foreach (var userId in activeUsers)
                {
                    try
                    {
                        await ProcessUserRemindersAsync(userId, context);
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[StudyReminder] Error processing user {userId}: {ex.Message}");
                        // Continue with other users
                    }
                }

                context.Logger.LogInformation("[StudyReminder] Completed study reminder processing");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error in main handler: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Gets list of active users who should receive reminders
        /// </summary>
        private async Task<List<string>> GetActiveUsersAsync(ILambdaContext context)
        {
            try
            {
                var request = new ScanRequest
                {
                    TableName = _usersTable,
                    ProjectionExpression = "UserId",
                    FilterExpression = "attribute_exists(UserId) AND UserId <> :anonymous",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":anonymous", new AttributeValue { S = "anonymous" } }
                    }
                };

                var response = await _dynamoDbClient.ScanAsync(request);
                return response.Items.Select(item => item["UserId"].S).ToList();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error getting active users: {ex.Message}");
                return new List<string>();
            }
        }

        /// <summary>
        /// Processes study reminders for a specific user
        /// </summary>
        private async Task ProcessUserRemindersAsync(string userId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[StudyReminder] Processing reminders for user {userId}");

            // Get atoms due for review
            var atomsDue = await GetAtomsDueForReviewAsync(userId, context);
            var overdueAtoms = await GetOverdueAtomsAsync(userId, context);
            
            context.Logger.LogInformation($"[StudyReminder] User {userId}: {atomsDue} atoms due, {overdueAtoms} overdue");

            // Check for streak risk
            var streakRisk = await CheckStreakRiskAsync(userId, context);

            // Send appropriate notifications
            if (overdueAtoms > 0)
            {
                await CreateOverdueAlertNotificationAsync(userId, overdueAtoms, context);
            }
            else if (atomsDue > 0)
            {
                await CreateDailyReminderNotificationAsync(userId, atomsDue, context);
            }

            if (streakRisk)
            {
                await CreateStreakRiskNotificationAsync(userId, context);
            }

            // Check weekly progress (only on Sundays)
            if (DateTime.UtcNow.DayOfWeek == DayOfWeek.Sunday)
            {
                await CreateWeeklyProgressNotificationAsync(userId, context);
            }
        }

        /// <summary>
        /// Gets count of atoms due for review for a user
        /// </summary>
        private async Task<int> GetAtomsDueForReviewAsync(string userId, ILambdaContext context)
        {
            try
            {
                var now = DateTime.UtcNow;
                var request = new QueryRequest
                {
                    TableName = _atomsTable,
                    IndexName = "UserId-CreatedAt-index",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "attribute_exists(NextReviewDate) AND NextReviewDate <= :now",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":now", new AttributeValue { S = now.ToString("yyyy-MM-ddTHH:mm:ssZ") } }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error getting atoms due: {ex.Message}");
                return 0;
            }
        }

        /// <summary>
        /// Gets count of overdue atoms for a user
        /// </summary>
        private async Task<int> GetOverdueAtomsAsync(string userId, ILambdaContext context)
        {
            try
            {
                var twoDaysAgo = DateTime.UtcNow.AddDays(-2);
                var request = new QueryRequest
                {
                    TableName = _atomsTable,
                    IndexName = "UserId-CreatedAt-index",
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "attribute_exists(NextReviewDate) AND NextReviewDate <= :overdue",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":overdue", new AttributeValue { S = twoDaysAgo.ToString("yyyy-MM-ddTHH:mm:ssZ") } }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error getting overdue atoms: {ex.Message}");
                return 0;
            }
        }

        /// <summary>
        /// Checks if user's study streak is at risk
        /// </summary>
        private async Task<bool> CheckStreakRiskAsync(string userId, ILambdaContext context)
        {
            try
            {
                var yesterday = DateTime.UtcNow.AddDays(-1).Date.ToString("yyyy-MM-dd");
                var request = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTable,
                    IndexName = "UserIdSessionDateIndex",
                    KeyConditionExpression = "UserId = :userId AND begins_with(SessionDate, :yesterday)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":yesterday", new AttributeValue { S = yesterday } }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                
                // If no sessions yesterday, streak is at risk
                return response.Count == 0;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error checking streak risk: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Creates a daily reminder notification
        /// </summary>
        private async Task CreateDailyReminderNotificationAsync(string userId, int atomCount, ILambdaContext context)
        {
            try
            {
                var notificationRequest = new
                {
                    userId = userId,
                    type = "STUDY_REMINDER",
                    subType = "daily_reminder",
                    variables = new Dictionary<string, object>
                    {
                        { "atoms_due", atomCount },
                        { "estimated_time", $"{Math.Max(5, atomCount * 2)} minutes" }
                    }
                };

                await SendNotificationAsync(notificationRequest, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error creating daily reminder: {ex.Message}");
            }
        }

        /// <summary>
        /// Creates an overdue alert notification
        /// </summary>
        private async Task CreateOverdueAlertNotificationAsync(string userId, int overdueCount, ILambdaContext context)
        {
            try
            {
                var notificationRequest = new
                {
                    userId = userId,
                    type = "STUDY_REMINDER",
                    subType = "overdue_alert",
                    variables = new Dictionary<string, object>
                    {
                        { "overdue_count", overdueCount },
                        { "days_overdue", 2 }
                    }
                };

                await SendNotificationAsync(notificationRequest, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error creating overdue alert: {ex.Message}");
            }
        }

        /// <summary>
        /// Creates a streak risk notification
        /// </summary>
        private async Task CreateStreakRiskNotificationAsync(string userId, ILambdaContext context)
        {
            try
            {
                var notificationRequest = new
                {
                    userId = userId,
                    type = "PROGRESS_ALERT",
                    subType = "streak_at_risk",
                    variables = new Dictionary<string, object>
                    {
                        { "current_streak", await GetCurrentStreakAsync(userId, context) },
                        { "hours_remaining", 24 - DateTime.UtcNow.Hour }
                    }
                };

                await SendNotificationAsync(notificationRequest, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error creating streak risk notification: {ex.Message}");
            }
        }

        /// <summary>
        /// Creates a weekly progress notification
        /// </summary>
        private async Task CreateWeeklyProgressNotificationAsync(string userId, ILambdaContext context)
        {
            try
            {
                var weeklyStats = await GetWeeklyStatsAsync(userId, context);
                
                var notificationRequest = new
                {
                    userId = userId,
                    type = "PROGRESS_ALERT",
                    subType = "weekly_report",
                    variables = new Dictionary<string, object>
                    {
                        { "completion_rate", weeklyStats.CompletionRate },
                        { "atoms_reviewed", weeklyStats.AtomsReviewed },
                        { "study_time", weeklyStats.StudyTime },
                        { "week_number", GetWeekNumber() }
                    }
                };

                await SendNotificationAsync(notificationRequest, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error creating weekly progress notification: {ex.Message}");
            }
        }

        /// <summary>
        /// Sends a notification via HTTP API
        /// </summary>
        private async Task SendNotificationAsync(object notificationRequest, ILambdaContext context)
        {
            try
            {
                var json = JsonHelper.Serialize(notificationRequest);
                var content = new StringContent(json, Encoding.UTF8, "application/json");

                var response = await _httpClient.PostAsync($"{_notificationApiUrl}/from-template", content);
                
                if (response.IsSuccessStatusCode)
                {
                    context.Logger.LogInformation($"[StudyReminder] Notification sent successfully");
                }
                else
                {
                    var errorBody = await response.Content.ReadAsStringAsync();
                    context.Logger.LogWarning($"[StudyReminder] Failed to send notification. Status: {response.StatusCode}, Body: {errorBody}");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error sending notification: {ex.Message}");
            }
        }

        /// <summary>
        /// Gets current streak for a user
        /// </summary>
        private async Task<int> GetCurrentStreakAsync(string userId, ILambdaContext context)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTable,
                    IndexName = "UserIdSessionDateIndex",
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } }
                    },
                    ScanIndexForward = false, // Most recent first
                    Limit = 30 // Check last 30 days
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                var sessions = response.Items;

                if (!sessions.Any())
                    return 0;

                // Calculate consecutive days with sessions
                var streak = 0;
                var currentDate = DateTime.UtcNow.Date;
                var sessionDates = sessions
                    .Select(s => DateTime.Parse(s["SessionDate"].S).Date)
                    .Distinct()
                    .OrderByDescending(d => d)
                    .ToList();

                foreach (var sessionDate in sessionDates)
                {
                    if (sessionDate == currentDate.AddDays(-streak))
                    {
                        streak++;
                    }
                    else
                    {
                        break;
                    }
                }

                return streak;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error calculating streak: {ex.Message}");
                return 0;
            }
        }

        /// <summary>
        /// Gets weekly statistics for a user
        /// </summary>
        private async Task<WeeklyStats> GetWeeklyStatsAsync(string userId, ILambdaContext context)
        {
            try
            {
                var weekStart = DateTime.UtcNow.Date.AddDays(-(int)DateTime.UtcNow.DayOfWeek);
                var weekEnd = weekStart.AddDays(7);

                // Get sessions for this week
                var request = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTable,
                    IndexName = "UserIdSessionDateIndex",
                    KeyConditionExpression = "UserId = :userId AND SessionDate BETWEEN :weekStart AND :weekEnd",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":weekStart", new AttributeValue { S = weekStart.ToString("yyyy-MM-dd") } },
                        { ":weekEnd", new AttributeValue { S = weekEnd.ToString("yyyy-MM-dd") } }
                    }
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                var sessions = response.Items;

                var atomsReviewed = sessions.Count;
                var studyDays = sessions.Select(s => DateTime.Parse(s["SessionDate"].S).Date).Distinct().Count();
                var targetDays = 7;
                var completionRate = (int)((double)studyDays / targetDays * 100);
                var estimatedStudyTime = atomsReviewed * 2; // 2 minutes per atom

                return new WeeklyStats
                {
                    CompletionRate = completionRate,
                    AtomsReviewed = atomsReviewed,
                    StudyTime = $"{estimatedStudyTime / 60.0:F1} hours"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[StudyReminder] Error calculating weekly stats: {ex.Message}");
                return new WeeklyStats
                {
                    CompletionRate = 0,
                    AtomsReviewed = 0,
                    StudyTime = "0 hours"
                };
            }
        }

        /// <summary>
        /// Gets current week number
        /// </summary>
        private int GetWeekNumber()
        {
            var culture = System.Globalization.CultureInfo.CurrentCulture;
            var calendar = culture.Calendar;
            return calendar.GetWeekOfYear(DateTime.UtcNow, 
                culture.DateTimeFormat.CalendarWeekRule, 
                culture.DateTimeFormat.FirstDayOfWeek);
        }
    }

    /// <summary>
    /// Weekly statistics data structure
    /// </summary>
    public class WeeklyStats
    {
        public int CompletionRate { get; set; }
        public int AtomsReviewed { get; set; }
        public string StudyTime { get; set; } = string.Empty;
    }
}
