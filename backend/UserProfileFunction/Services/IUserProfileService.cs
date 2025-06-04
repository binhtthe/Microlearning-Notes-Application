using Common.Models;
using Common.Responses;
using System.Threading.Tasks;

namespace UserProfileFunction.Services
{
    public interface IUserProfileService
    {
        Task<UserProfile> GetByUserIdAsync(string userId);
        Task<UserProfile> CreateAsync(UserProfile userProfile);
        Task<UserProfile> UpdateAsync(UserProfile userProfile, string userId);
        Task<bool> DeleteAsync(string userId);
        Task<(UserResponse Profile, string Error)> CreateProfileAsync(string userId);
    }
}