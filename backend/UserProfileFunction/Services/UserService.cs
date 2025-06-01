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
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null)
                return null;
                
            // Load profile if user exists
            var profile = await _userProfileRepository.GetByUserIdAsync(userId);
            user.Profile = profile;
            
            return user;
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

            // Ensure the userId matches
            updatedUser.UserId = userId;
            
            // Preserve immutable fields
            updatedUser.CreatedAt = existingUser.CreatedAt;
            
            // Update user
            var result = await _userRepository.UpdateAsync(updatedUser);
            
            // Update profile if provided
            if (updatedUser.Profile != null)
            {
                updatedUser.Profile.UserId = userId;
                updatedUser.Profile.UpdatedAt = DateTime.UtcNow;
                
                // Get existing profile
                var existingProfile = await _userProfileRepository.GetByUserIdAsync(userId);
                
                if (existingProfile == null)
                {
                    // Create new profile if it doesn't exist
                    result.Profile = await _userProfileRepository.CreateAsync(updatedUser.Profile);
                }
                else
                {
                    // Update existing profile
                    result.Profile = await _userProfileRepository.UpdateAsync(updatedUser.Profile);
                }
            }
            else
            {
                // Load existing profile if available
                result.Profile = await _userProfileRepository.GetByUserIdAsync(userId);
            }
            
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