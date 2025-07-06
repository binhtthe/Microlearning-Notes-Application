using Common.Models;
using Common.Repositories;
using Common.Responses;
using System;
using System.Threading.Tasks;

namespace PaymentFunction.Services
{
    public class UserService
    {
        private readonly IUserRepository _userRepository;

        public UserService(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<User> UpgradeUserToPremiumAsync(string userId, string subscriptionType, int billingCycle)
        {
            var (subscriptionTier, role) = GetTierAndRoleFromSubscriptionType(subscriptionType);
            var updatedUser = await _userRepository.UpdateUserSubscriptionAsync(userId, subscriptionTier, role, billingCycle);
            return updatedUser;
        }

        public async Task<User> DowngradeUserToBasicAsync(string userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null)
            {
                throw new InvalidOperationException($"User not found: {userId}");
            }

            user.Role = UserRoles.Basic;
            user.SubscriptionTier = SubscriptionTiers.Free;
            user.SubscriptionExpiry = DateTime.UtcNow.AddYears(100);

            return await _userRepository.UpdateAsync(user);
        }

        public async Task<bool> IsUserSubscriptionExpiredAsync(string userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null || user.SubscriptionTier == SubscriptionTiers.Free)
            {
                return false;
            }

            return user.SubscriptionExpiry < DateTime.UtcNow;
        }

        public async Task<User> RefreshUserSubscriptionAsync(string userId, string subscriptionType, int billingCycle)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null)
            {
                throw new InvalidOperationException($"User not found: {userId}");
            }

            var (subscriptionTier, role) = GetTierAndRoleFromSubscriptionType(subscriptionType);

            DateTime baseDate = DateTime.UtcNow;
            if (user.SubscriptionExpiry > DateTime.UtcNow)
            {
                baseDate = user.SubscriptionExpiry;
            }

            user.Role = role;
            user.SubscriptionTier = subscriptionTier;
            user.SubscriptionExpiry = billingCycle == 1
                ? baseDate.AddMonths(1)
                : baseDate.AddYears(1);

            return await _userRepository.UpdateAsync(user);
        }

        public async Task<UserProfileResponse> GetUserProfileWithSubscriptionStatusAsync(string userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null)
            {
                return null;
            }

            bool isExpired = user.SubscriptionTier != SubscriptionTiers.Free && user.SubscriptionExpiry < DateTime.UtcNow;

            if (isExpired)
            {
                user = await DowngradeUserToBasicAsync(userId);
            }

            return new UserProfileResponse
            {
                UserId = user.UserId,
                Email = user.Email,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Role = user.Role,
                SubscriptionTier = user.SubscriptionTier,
                SubscriptionExpiry = user.SubscriptionExpiry,
                IsActive = user.IsVerified,
                DaysUntilExpiry = user.SubscriptionTier == SubscriptionTiers.Free
                    ? null
                    : Math.Max(0, (int)(user.SubscriptionExpiry - DateTime.UtcNow).TotalDays)
            };
        }

        private (string subscriptionTier, string role) GetTierAndRoleFromSubscriptionType(string subscriptionType)
        {
            return subscriptionType?.ToLower() switch
            {
                "premium" => (SubscriptionTiers.Premium, UserRoles.Premium),
                "teams" => (SubscriptionTiers.Teams, UserRoles.Teams),
                "teams/education" => (SubscriptionTiers.Teams, UserRoles.Teams),
                _ => (SubscriptionTiers.Premium, UserRoles.Premium)
            };
        }
    }
}