using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;

namespace Common.Repositories
{
    public interface INotificationHistoryRepository
    {
        Task<NotificationHistory> GetByIdAsync(string historyId, string userId);
        Task<List<NotificationHistory>> GetByUserIdAsync(string userId, int limit = 50, string lastEvaluatedKey = null);
        Task<List<NotificationHistory>> GetByNotificationIdAsync(string notificationId);
        Task<List<NotificationHistory>> GetByUserIdAndTypeAsync(string userId, string type, int limit = 50);
        Task<List<NotificationHistory>> GetByDateRangeAsync(string userId, DateTime fromDate, DateTime toDate, int limit = 100);
        Task<NotificationHistory> CreateAsync(NotificationHistory history);
        Task<NotificationHistory> UpdateAsync(NotificationHistory history);
        Task DeleteAsync(string historyId, string userId);
        Task<NotificationAnalytics> GetAnalyticsAsync(string userId, string type = null, string subType = null, DateTime? fromDate = null, DateTime? toDate = null);
        Task<UserNotificationSummary> GetUserSummaryAsync(string userId, DateTime date);
        Task<List<NotificationHistory>> GetFailedDeliveriesAsync(int limit = 100);
        Task CleanupOldHistoryAsync(DateTime olderThan);
        Task<Dictionary<string, int>> GetDeliveryStatsAsync(string userId, DateTime fromDate, DateTime toDate);
        Task<List<NotificationHistory>> GetRecentActivityAsync(string userId, int limit = 20);
    }
}
