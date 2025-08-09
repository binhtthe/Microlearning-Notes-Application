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

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for tracking user achievements and creating achievement notifications
    /// </summary>
    public class AchievementTrackingService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly HttpClient _httpClient;
        private readonly string _notificationApiUrl;
        private readonly string _unifiedReviewSessionsTable;
        private readonly string _unifiedAttemptsTable;
        private readonly ILambdaLogger _logger;

        public AchievementTrackingService(
            IAmazonDynamoDB dynamoDbClient, 
            HttpClient httpClient, 
            ILambdaLogger logger)
        {
            _dynamoDbClient = dynamoDbClient ?? throw new ArgumentNullException(nameof(dynamoDbClient));
            _httpClient = httpClient ?? throw new ArgumentNullException(nameof(httpClient));
            _logger = logger ?? throw new ArgumentNullException(nameof(logger));
            
            _notificationApiUrl = Environment.GetEnvironmentVariable("NOTIFICATION_API_URL") 
                ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notifications";
            
            _unifiedReviewSessionsTable = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _unifiedAttemptsTable = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
        }

        /// <summary>
        /// Checks and creates achievement notifications after a review session
        /// </summary>
        public async Task CheckAndCreateAchievementNotificationsAsync(string userId, string sessionId)
        {
            try
            {
                if (string.IsNullOrEmpty(userId) || userId == "anonymous")
                {
                    _logger.LogInformation("[AchievementTracking] Skipping achievement check for anonymous user");
                    return;
                }

                _logger.LogInformation($"[AchievementTracking] Checking achievements for user {userId} after session {sessionId}");

                // Check various achievement types
                await CheckStudyStreakAchievements(userId);
                await CheckReviewMilestoneAchievements(userId);
                await CheckDailyGoalAchievements(userId);
                await CheckAccuracyAchievements(userId);
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error checking achievements: {ex.Message}");
            }
        }

        /// <summary>
        /// Checks for study streak achievements
        /// </summary>
        private async Task CheckStudyStreakAchievements(string userId)
        {
            try
            {
                var currentStreak = await CalculateCurrentStreak(userId);
                _logger.LogInformation($"[AchievementTracking] Current streak for user {userId}: {currentStreak} days");

                // Check for streak milestones
                var streakMilestones = new[] { 3, 7, 14, 30, 60, 100 };
                
                foreach (var milestone in streakMilestones)
                {
                    if (currentStreak == milestone)
                    {
                        await CreateAchievementNotification(userId, "study_streak", new Dictionary<string, object>
                        {
                            { "streakDays", milestone },
                            { "achievementType", "streak_milestone" }
                        });
                        break; // Only send one streak notification per session
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error checking study streak: {ex.Message}");
            }
        }

        /// <summary>
        /// Checks for review milestone achievements
        /// </summary>
        private async Task CheckReviewMilestoneAchievements(string userId)
        {
            try
            {
                var totalReviews = await GetTotalReviewCount(userId);
                _logger.LogInformation($"[AchievementTracking] Total reviews for user {userId}: {totalReviews}");

                // Check for review milestones
                var reviewMilestones = new[] { 10, 25, 50, 100, 250, 500, 1000 };
                
                foreach (var milestone in reviewMilestones)
                {
                    if (totalReviews == milestone)
                    {
                        await CreateAchievementNotification(userId, "review_milestone", new Dictionary<string, object>
                        {
                            { "totalReviews", milestone },
                            { "milestone", milestone }
                        });
                        break;
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error checking review milestones: {ex.Message}");
            }
        }

        /// <summary>
        /// Checks for daily goal achievements
        /// </summary>
        private async Task CheckDailyGoalAchievements(string userId)
        {
            try
            {
                var todayReviews = await GetTodayReviewCount(userId);
                var dailyGoal = 15; // Default daily goal, could be made configurable
                
                _logger.LogInformation($"[AchievementTracking] Today's reviews for user {userId}: {todayReviews}/{dailyGoal}");

                if (todayReviews >= dailyGoal)
                {
                    await CreateAchievementNotification(userId, "daily_goal", new Dictionary<string, object>
                    {
                        { "goalCompleted", dailyGoal },
                        { "actualReviews", todayReviews },
                        { "bonusPoints", 50 }
                    });
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error checking daily goals: {ex.Message}");
            }
        }

        /// <summary>
        /// Checks for accuracy-based achievements
        /// </summary>
        private async Task CheckAccuracyAchievements(string userId)
        {
            try
            {
                var recentAccuracy = await GetRecentAccuracy(userId);
                _logger.LogInformation($"[AchievementTracking] Recent accuracy for user {userId}: {recentAccuracy:P}");

                if (recentAccuracy >= 0.95 && await GetRecentReviewCount(userId) >= 20)
                {
                    await CreateAchievementNotification(userId, "mastery_achievement", new Dictionary<string, object>
                    {
                        { "subject", "General Knowledge" },
                        { "accuracy", (int)(recentAccuracy * 100) },
                        { "atomsMastered", await GetRecentReviewCount(userId) }
                    });
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error checking accuracy achievements: {ex.Message}");
            }
        }

        /// <summary>
        /// Creates an achievement notification
        /// </summary>
        private async Task CreateAchievementNotification(string userId, string subType, Dictionary<string, object> variables)
        {
            try
            {
                _logger.LogInformation($"[AchievementTracking] Creating {subType} achievement notification for user {userId}");

                var notificationRequest = new
                {
                    userId = userId,
                    type = "ACHIEVEMENT",
                    subType = subType,
                    variables = variables
                };

                var json = JsonHelper.Serialize(notificationRequest);
                var content = new StringContent(json, Encoding.UTF8, "application/json");

                var response = await _httpClient.PostAsync($"{_notificationApiUrl}/from-template", content);
                
                if (response.IsSuccessStatusCode)
                {
                    var responseBody = await response.Content.ReadAsStringAsync();
                    _logger.LogInformation($"[AchievementTracking] Achievement notification sent successfully: {responseBody}");
                }
                else
                {
                    var errorBody = await response.Content.ReadAsStringAsync();
                    _logger.LogWarning($"[AchievementTracking] Failed to send achievement notification. Status: {response.StatusCode}, Body: {errorBody}");
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error creating achievement notification: {ex.Message}");
            }
        }

        /// <summary>
        /// Calculates the current study streak for a user
        /// </summary>
        private async Task<int> CalculateCurrentStreak(string userId)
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
                    Limit = 100 // Check last 100 sessions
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
                _logger.LogError($"[AchievementTracking] Error calculating streak: {ex.Message}");
                return 0;
            }
        }

        /// <summary>
        /// Gets the total review count for a user
        /// </summary>
        private async Task<int> GetTotalReviewCount(string userId)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTable,
                    IndexName = "UserIdIndex",
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error getting total review count: {ex.Message}");
                return 0;
            }
        }

        /// <summary>
        /// Gets today's review count for a user
        /// </summary>
        private async Task<int> GetTodayReviewCount(string userId)
        {
            try
            {
                var today = DateTime.UtcNow.Date.ToString("yyyy-MM-dd");
                
                var request = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTable,
                    IndexName = "UserIdSessionDateIndex",
                    KeyConditionExpression = "UserId = :userId AND begins_with(SessionDate, :today)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } },
                        { ":today", new AttributeValue { S = today } }
                    },
                    Select = Select.COUNT
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error getting today's review count: {ex.Message}");
                return 0;
            }
        }

        /// <summary>
        /// Gets recent accuracy for a user (last 20 attempts)
        /// </summary>
        private async Task<double> GetRecentAccuracy(string userId)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _unifiedAttemptsTable,
                    IndexName = "UserIdIndex", // Assuming this index exists
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } }
                    },
                    ScanIndexForward = false,
                    Limit = 20
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                var attempts = response.Items;

                if (!attempts.Any())
                    return 0.0;

                var correctAttempts = attempts.Count(a => 
                    a.ContainsKey("IsCorrect") && 
                    a["IsCorrect"].BOOL == true);

                return (double)correctAttempts / attempts.Count;
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error getting recent accuracy: {ex.Message}");
                return 0.0;
            }
        }

        /// <summary>
        /// Gets recent review count for accuracy calculations
        /// </summary>
        private async Task<int> GetRecentReviewCount(string userId)
        {
            try
            {
                var request = new QueryRequest
                {
                    TableName = _unifiedAttemptsTable,
                    IndexName = "UserIdIndex",
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":userId", new AttributeValue { S = userId } }
                    },
                    ScanIndexForward = false,
                    Limit = 20,
                    Select = Select.COUNT
                };

                var response = await _dynamoDbClient.QueryAsync(request);
                return response.Count ?? 0;
            }
            catch (Exception ex)
            {
                _logger.LogError($"[AchievementTracking] Error getting recent review count: {ex.Message}");
                return 0;
            }
        }
    }
}
