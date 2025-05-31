using Common.Models;
using Common.Repositories;
using System;
using System.Threading.Tasks;

namespace UserProfileFunction.Services
{
    public class UserProfileService : IUserProfileService
    {
        private readonly IUserProfileRepository _userProfileRepository;

        public UserProfileService(IUserProfileRepository userProfileRepository)
        {
            _userProfileRepository = userProfileRepository;
        }

        public async Task<UserProfile> GetByUserIdAsync(string userId)
        {
            return await _userProfileRepository.GetByUserIdAsync(userId);
        }

        public async Task<UserProfile> CreateAsync(UserProfile userProfile)
        {
            // Set default values if not provided
            if (string.IsNullOrEmpty(userProfile.Timezone))
            {
                userProfile.Timezone = "UTC";
            }
            
            if (string.IsNullOrEmpty(userProfile.Language))
            {
                userProfile.Language = "en-US";
            }

            userProfile.UpdatedAt = DateTime.UtcNow;

            return await _userProfileRepository.CreateAsync(userProfile);
        }

        public async Task<UserProfile> UpdateAsync(UserProfile updatedUserProfile, string userId)
        {
            // Get existing user profile to maintain data
            var existingProfile = await _userProfileRepository.GetByUserIdAsync(userId);
            
            // Create a new profile if one doesn't exist
            if (existingProfile == null)
            {
                updatedUserProfile.UserId = userId;
                return await CreateAsync(updatedUserProfile);
            }

            // Ensure the userId matches
            updatedUserProfile.UserId = userId;
            
            // Update the timestamp
            updatedUserProfile.UpdatedAt = DateTime.UtcNow;
            
            return await _userProfileRepository.UpdateAsync(updatedUserProfile);
        }

        public async Task<bool> DeleteAsync(string userId)
        {
            return await _userProfileRepository.DeleteAsync(userId);
        }
    }
} 