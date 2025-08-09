using Common.Models;
using Common.Repositories;
using Common.Responses;
using System;
using System.Threading.Tasks;
using System.Linq;
using System.Collections.Generic;

namespace PaymentFunction.Services
{
    public class UserService : IUserService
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

            Console.WriteLine($"🔄 Downgrading user {userId} from role: {user.Role}");
            Console.WriteLine($"   Current tier: {user.SubscriptionTier}");
            Console.WriteLine($"   Expiry: {user.SubscriptionExpiry}");

            // Reset về Basic - chỉ có 2 trạng thái: basic và premium
            user.Role = UserRoles.Basic;  // "basic"
            user.SubscriptionTier = SubscriptionTiers.Free;  // "free"
            user.SubscriptionExpiry = DateTime.UtcNow.AddYears(100);  // Xa xa trong tương lai

            Console.WriteLine($"✅ User downgraded to: role={user.Role}, tier={user.SubscriptionTier}");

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

            var (newTier, newRole) = GetTierAndRoleFromSubscriptionType(subscriptionType);

            Console.WriteLine($"📋 Current role: {user.Role}");
            Console.WriteLine($"➕ Updating to: {newRole}");

            // Tính expiry date - extend từ current expiry nếu chưa hết hạn
            DateTime baseDate = DateTime.UtcNow;
            if (user.SubscriptionExpiry > DateTime.UtcNow)
            {
                baseDate = user.SubscriptionExpiry;
                Console.WriteLine($"📅 Extending from current expiry: {baseDate}");
            }
            else
            {
                Console.WriteLine($"📅 Starting from now: {baseDate}");
            }

            // Cập nhật user - chỉ có basic hoặc premium
            user.Role = newRole;
            user.SubscriptionTier = newTier;
            user.SubscriptionExpiry = billingCycle == 1 ? baseDate.AddMonths(1) : baseDate.AddYears(1);

            Console.WriteLine($"✅ Final role: {user.Role}");
            Console.WriteLine($"✅ Final tier: {user.SubscriptionTier}");
            Console.WriteLine($"✅ New expiry: {user.SubscriptionExpiry}");

            return await _userRepository.UpdateUserSubscriptionAsync(userId, newTier, newRole, billingCycle);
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
                _ => (SubscriptionTiers.Premium, UserRoles.Premium) // Default to premium since Teams is removed
            };
        }

        // Simplified helper methods - no more multiple roles support
        public bool HasRole(string userRole, string targetRole)
        {
            if (string.IsNullOrEmpty(userRole)) return false;
            return userRole.Equals(targetRole, StringComparison.OrdinalIgnoreCase);
        }

        public bool IsBasicUser(string userRole)
        {
            return HasRole(userRole, UserRoles.Basic);
        }

        public bool IsPremiumUser(string userRole)
        {
            return HasRole(userRole, UserRoles.Premium);
        }

        // Simplified role getter - no more comma-separated roles
        public string GetUserRole(string userRole)
        {
            if (string.IsNullOrEmpty(userRole)) return UserRoles.Basic;
            return userRole;
        }
    }
}