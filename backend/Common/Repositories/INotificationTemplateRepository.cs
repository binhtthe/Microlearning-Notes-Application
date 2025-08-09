using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;

namespace Common.Repositories
{
    public interface INotificationTemplateRepository
    {
        Task<NotificationTemplate> GetByIdAsync(string templateId);
        Task<NotificationTemplate> GetByTypeAndSubTypeAsync(string type, string subType, string language = "en-US");
        Task<List<NotificationTemplate>> GetByTypeAsync(string type, string language = "en-US");
        Task<List<NotificationTemplate>> GetAllActiveAsync(string language = "en-US");
        Task<NotificationTemplate> CreateAsync(NotificationTemplate template);
        Task<NotificationTemplate> UpdateAsync(NotificationTemplate template);
        Task DeleteAsync(string templateId);
        Task<bool> ExistsAsync(string type, string subType, string language = "en-US");
        Task InitializeDefaultTemplatesAsync();
        Task<List<NotificationTemplate>> GetAllAsync();
    }
}
