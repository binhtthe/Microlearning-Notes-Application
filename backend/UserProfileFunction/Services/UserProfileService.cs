using Common.Models;
using Common.Repositories;
using Common.Responses;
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

        public async Task<(UserResponse Profile, string Error)> CreateProfileAsync(string userId)
        {
            
            // Check if profile already exists
            var existingProfile = await _userProfileRepository.GetByUserIdAsync(userId);
            if (existingProfile != null)
            {
                return (null, $"Profile already exists for user {userId}");
            }

            // Create user profile with default values
            var userProfile = new UserProfile
            {
                UserId = userId,
                Avatar = string.Empty,
                Timezone = "UTC",
                Language = "en-US",
                Bio = string.Empty,
                UpdatedAt = DateTime.UtcNow
            };

            var createdProfile = await _userProfileRepository.CreateAsync(userProfile);

            // Map to response
            var response = new UserResponse
            {
                UserId = createdProfile.UserId,
                Avatar = createdProfile.Avatar,
                Timezone = createdProfile.Timezone,
                Language = createdProfile.Language,
                Bio = createdProfile.Bio,
                UpdatedAt = createdProfile.UpdatedAt
            };

            return (response, null);
        }


    }
}