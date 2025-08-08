using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;

namespace Common.Repositories
{
    public interface INotificationRepository
    {
        Task<Notification> GetByIdAsync(string notificationId, string userId);
        Task<List<Notification>> GetByUserIdAsync(string userId, int limit = 50, string lastEvaluatedKey = null);
        Task<List<Notification>> GetUserVisibleNotificationsAsync(string userId, int limit = 50, string lastEvaluatedKey = null);
        Task<List<Notification>> GetByUserIdAndTypeAsync(string userId, string type, int limit = 50);
        Task<List<Notification>> GetByUserIdAndStatusAsync(string userId, string status, int limit = 50);
        Task<List<Notification>> GetPendingNotificationsAsync(DateTime? scheduledBefore = null, int limit = 100);
        Task<List<Notification>> GetExpiredNotificationsAsync(int limit = 100);
        Task<List<Notification>> GetUnreadNotificationsAsync(string userId, int limit = 50);
        Task<List<Notification>> GetHighPriorityNotificationsAsync(string userId, int limit = 20);
        Task<Notification> CreateAsync(Notification notification);
        Task<Notification> UpdateAsync(Notification notification);
        Task DeleteAsync(string notificationId, string userId);
        Task<int> GetUnreadCountAsync(string userId);
        Task<int> GetTotalCountAsync(string userId);
        Task<List<Notification>> GetNotificationsByDateRangeAsync(string userId, DateTime fromDate, DateTime toDate, int limit = 100);
        Task MarkAsReadAsync(string notificationId, string userId, DateTime readAt);
        Task MarkAsDismissedAsync(string notificationId, string userId, DateTime dismissedAt);
        Task BulkUpdateStatusAsync(List<string> notificationIds, string userId, string status);
        Task<List<Notification>> GetScheduledNotificationsAsync(string userId, DateTime fromDate, DateTime toDate);
        Task DeleteExpiredNotificationsAsync(DateTime expiredBefore);
    }
}
