using System.Threading.Tasks;
using Common.Models;

public interface IUserPreferenceRepository
{
    Task<UserPreference> GetByIdAsync(string userId);
    Task CreateAsync(UserPreference preference);
    Task UpdateAsync(UserPreference preference);
    Task DeleteAsync(string userId);
} 