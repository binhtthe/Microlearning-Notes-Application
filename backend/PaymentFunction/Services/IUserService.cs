using Common.Models;
using Common.Responses;
using System.Threading.Tasks;

namespace PaymentFunction.Services
{
    public interface IUserService
    {
        Task<User> UpgradeUserToPremiumAsync(string userId, string subscriptionType, int billingCycle);
        Task<User> DowngradeUserToBasicAsync(string userId);
        Task<bool> IsUserSubscriptionExpiredAsync(string userId);
        Task<User> RefreshUserSubscriptionAsync(string userId, string subscriptionType, int billingCycle);
        Task<UserProfileResponse> GetUserProfileWithSubscriptionStatusAsync(string userId);
        bool HasRole(string userRole, string targetRole);
        bool IsBasicUser(string userRole);
        bool IsPremiumUser(string userRole);
        string GetUserRole(string userRole);
    }
}