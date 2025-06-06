using System.Threading.Tasks;
using Common.Models;
using Common.Requests;
using Common.Responses;

namespace UserProfileFunction.Services
{
    public interface IUserPreferenceService
    {
        Task<UserPreferenceResponse> GetUserPreferenceByIdAsync(string userId);
        Task<UserPreferenceResponse> CreateUserPreferenceAsync(string userId, CreateUserPreferenceRequest request);
        Task<UserPreferenceResponse> UpdateUserPreferenceAsync(string userId, UpdateUserPreferenceRequest request);
        Task DeleteUserPreferenceAsync(string userId);
    }
} 