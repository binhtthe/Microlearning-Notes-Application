using Common.Models;
using Common.Repositories;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace UserProfileFunction.Services
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;
        private readonly IUserProfileRepository _userProfileRepository;

        public UserService(IUserRepository userRepository, IUserProfileRepository userProfileRepository)
        {
            _userRepository = userRepository;
            _userProfileRepository = userProfileRepository;
        }

        public async Task<User> GetByIdAsync(string userId)
        {
            try
            {
                Console.WriteLine($"[UserService] Getting user with ID: {userId}");
                var user = await _userRepository.GetByIdAsync(userId);
                Console.WriteLine($"[UserService] User lookup result: {(user != null ? "Found" : "Not found")}");

                if (user == null)
                {
                    Console.WriteLine($"[UserService] User not found in database");
                    return null;
                }

                // Load profile if user exists
                Console.WriteLine($"[UserService] Loading profile for user ID: {userId}");
                var profile = await _userProfileRepository.GetByUserIdAsync(userId);
                Console.WriteLine($"[UserService] Profile lookup result: {(profile != null ? "Found" : "Not found")}");
                user.Profile = profile;

                return user;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[UserService] Error getting user: {ex.Message}");
                Console.WriteLine($"[UserService] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task<IEnumerable<User>> GetAllAsync()
        {
            var users = await _userRepository.GetAllAsync();

            // Load profiles for all users
            foreach (var user in users)
            {
                user.Profile = await _userProfileRepository.GetByUserIdAsync(user.UserId);
            }

            return users;
        }

        public async Task<User> CreateAsync(User user)
        {
            // Set default values if not provided
            if (user.CreatedAt == default)
            {
                user.CreatedAt = DateTime.UtcNow;
            }

            if (user.LastLogin == default)
            {
                user.LastLogin = DateTime.UtcNow;
            }

            if (string.IsNullOrEmpty(user.SubscriptionTier))
            {
                user.SubscriptionTier = "free";
            }

            if (user.SubscriptionExpiry == default)
            {
                // Default to a far future date for free tier
                user.SubscriptionExpiry = DateTime.UtcNow.AddYears(100);
            }

            // Create user first
            var createdUser = await _userRepository.CreateAsync(user);

            // Create profile if provided
            if (user.Profile != null)
            {
                user.Profile.UserId = createdUser.UserId;
                user.Profile.UpdatedAt = DateTime.UtcNow;
                createdUser.Profile = await _userProfileRepository.CreateAsync(user.Profile);
            }

            return createdUser;
        }

        public async Task<User> UpdateAsync(User updatedUser, string userId)
        {
            // Get existing user to maintain creation date and other immutable fields
            var existingUser = await _userRepository.GetByIdAsync(userId);
            if (existingUser == null)
            {
                return null;
            }

            //Console.WriteLine($"[DEBUG] Existing user data: Email={existingUser.Email}, FirstName={existingUser.FirstName}, LastName={existingUser.LastName}, IsVerified={existingUser.IsVerified}");

            // Ensure the userId matches
            updatedUser.UserId = userId;

            // Preserve immutable fields
            updatedUser.CreatedAt = existingUser.CreatedAt;

            // Preserve existing values if not provided in update
            if (string.IsNullOrEmpty(updatedUser.Email)) updatedUser.Email = existingUser.Email;
            if (string.IsNullOrEmpty(updatedUser.FirstName)) updatedUser.FirstName = existingUser.FirstName;
            if (string.IsNullOrEmpty(updatedUser.LastName)) updatedUser.LastName = existingUser.LastName;
            if (updatedUser.LastLogin == default) updatedUser.LastLogin = existingUser.LastLogin;
            if (updatedUser.SubscriptionExpiry == default) updatedUser.SubscriptionExpiry = existingUser.SubscriptionExpiry;
            if (string.IsNullOrEmpty(updatedUser.SubscriptionTier)) updatedUser.SubscriptionTier = existingUser.SubscriptionTier;

           // Console.WriteLine($"[DEBUG] Updated user data: Email={updatedUser.Email}, FirstName={updatedUser.FirstName}, LastName={updatedUser.LastName}, IsVerified={updatedUser.IsVerified}");

            // Update user
            var result = await _userRepository.UpdateAsync(updatedUser);

            // Ensure profile data is included in result
            result.Profile = updatedUser.Profile;

            //Console.WriteLine($"[DEBUG] Result user data: Email={result.Email}, FirstName={result.FirstName}, LastName={result.LastName}, IsVerified={result.IsVerified}");

            return result;
        }

        public async Task<bool> DeleteAsync(string userId)
        {
            // Delete profile first if exists
            await _userProfileRepository.DeleteAsync(userId);

            // Then delete user
            return await _userRepository.DeleteAsync(userId);
        }
    }
}