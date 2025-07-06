using Common.Models;
using Common.Repositories;
using Common.Responses;
using System;
using System.Threading.Tasks;
using System.Linq;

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

            Console.WriteLine($"🔄 Downgrading user {userId} from roles: {user.Role}");
            Console.WriteLine($"   Current tier: {user.SubscriptionTier}");
            Console.WriteLine($"   Expiry: {user.SubscriptionExpiry}");

            // 🆕 XỬ LÝ MULTIPLE ROLES KHI HẾT HẠN - RESET VỀ BASIC
            user.Role = UserRoles.Basic;  // Reset về "basic" (xóa tất cả premium roles)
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

            var (_, newRole) = GetTierAndRoleFromSubscriptionType(subscriptionType);

            // 🆕 XỬ LÝ MULTIPLE ROLES
            var currentRoles = string.IsNullOrEmpty(user.Role) ? new List<string> { "basic" }
                              : user.Role.Split(',').Select(r => r.Trim()).ToList();

            Console.WriteLine($"📋 Current roles: [{string.Join(", ", currentRoles)}]");
            Console.WriteLine($"➕ Adding new role: {newRole}");

            // Thêm role mới nếu chưa có
            if (!currentRoles.Contains(newRole))
            {
                currentRoles.Add(newRole);
            }

            // Xóa "basic" nếu có premium/teams
            if (currentRoles.Any(r => r == "premium" || r == "teams"))
            {
                currentRoles.Remove("basic");
            }

            // Tính expiry date
            DateTime baseDate = DateTime.UtcNow;
            if (user.SubscriptionExpiry > DateTime.UtcNow)
            {
                baseDate = user.SubscriptionExpiry;
            }

            // Cập nhật user
            user.Role = string.Join(",", currentRoles.Distinct().OrderBy(r => r));
            user.SubscriptionTier = GetHighestTier(currentRoles);
            user.SubscriptionExpiry = billingCycle == 1 ? baseDate.AddMonths(1) : baseDate.AddYears(1);

            Console.WriteLine($"✅ Final roles: {user.Role}");
            Console.WriteLine($"✅ Final tier: {user.SubscriptionTier}");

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
        // 🆕 THÊM METHOD MỚI
        private string GetHighestTier(List<string> roles)
        {
            if (roles.Contains("teams")) return SubscriptionTiers.Teams;
            if (roles.Contains("premium")) return SubscriptionTiers.Premium;
            return SubscriptionTiers.Free;
        }

        // 🆕 THÊM PUBLIC HELPER METHODS
        public bool HasRole(string userRoles, string targetRole)
        {
            if (string.IsNullOrEmpty(userRoles)) return false;
            return userRoles.Split(',').Select(r => r.Trim()).Contains(targetRole);
        }

        public List<string> GetUserRoles(string userRoles)
        {
            if (string.IsNullOrEmpty(userRoles)) return new List<string> { "basic" };
            return userRoles.Split(',').Select(r => r.Trim()).ToList();
        }
    }
}