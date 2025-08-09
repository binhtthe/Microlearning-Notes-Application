using System.Threading.Tasks;
using Common.Models;

namespace Common.Repositories
{
    public interface INotificationPreferenceRepository
    {
        Task<NotificationPreference> GetByUserIdAsync(string userId);
        Task<NotificationPreference> CreateAsync(NotificationPreference preference);
        Task<NotificationPreference> UpdateAsync(NotificationPreference preference);
        Task DeleteAsync(string userId);
        Task<bool> ExistsAsync(string userId);
        Task<NotificationPreference> GetOrCreateDefaultAsync(string userId);
    }
}
