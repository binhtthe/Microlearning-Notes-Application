using Common.Models;
using Common.Repositories;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace UserProfileFunction.Services
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;
        private readonly IUserProfileRepository _userProfileRepository;
        private readonly IUserPreferenceRepository _userPreferenceRepository;
        private readonly INoteRepository _noteRepository;
        private readonly IAtomRepository _atomRepository;

        public UserService(
            IUserRepository userRepository,
            IUserProfileRepository userProfileRepository,
            IUserPreferenceRepository userPreferenceRepository = null,
            INoteRepository noteRepository = null,
            IAtomRepository atomRepository = null)
        {
            _userRepository = userRepository;
            _userProfileRepository = userProfileRepository;
            _userPreferenceRepository = userPreferenceRepository;
            _noteRepository = noteRepository;
            _atomRepository = atomRepository;
        }

        public async Task<User> GetByIdAsync(string userId)
        {
            try
            {
                
                var user = await _userRepository.GetByIdAsync(userId);
              

                if (user == null)
                {
                    
                    return null;
                }

                // Load profile if user exists
                
                var profile = await _userProfileRepository.GetByUserIdAsync(userId);
                
                user.Profile = profile;

                return user;
            }
            catch (Exception ex)
            {
               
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
            updatedUser.IsVerified = existingUser.IsVerified;



            // Update user
            var result = await _userRepository.UpdateAsync(updatedUser);

            // Ensure profile data is included in result
            result.Profile = updatedUser.Profile;



            return result;
        }

        public async Task<bool> DeleteAsync(string userId)
        {
            // Delete profile first if exists
            await _userProfileRepository.DeleteAsync(userId);

            // Then delete user
            return await _userRepository.DeleteAsync(userId);
        }

        public async Task<bool> DeleteUserPreferencesAsync(string userId)
        {
            try
            {
                if (_userPreferenceRepository == null)
                {
                    Console.WriteLine($"[WARNING] UserPreferenceRepository not available for cascade deletion of user {userId}");
                    return true; // Consider it successful if repository is not available
                }

                await _userPreferenceRepository.DeleteAsync(userId);
                Console.WriteLine($"[INFO] Successfully deleted user preferences for user {userId}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to delete user preferences for user {userId}: {ex.Message}");
                return false;
            }
        }

        public async Task<bool> DeleteUserNotesAsync(string userId)
        {
            try
            {
                if (_noteRepository == null)
                {
                    Console.WriteLine($"[WARNING] NoteRepository not available for cascade deletion of user {userId}");
                    return true; // Consider it successful if repository is not available
                }

                // Get all notes for the user
                var userNotes = await _noteRepository.GetByUserIdAsync(userId, includeArchived: true, includeDeleted: true);

                if (userNotes == null || !userNotes.Any())
                {
                    Console.WriteLine($"[INFO] No notes found for user {userId}");
                    return true;
                }

                // Delete each note
                var deletedCount = 0;
                foreach (var note in userNotes)
                {
                    var deleted = await _noteRepository.DeleteAsync(note.NoteId);
                    if (deleted) deletedCount++;
                }

                Console.WriteLine($"[INFO] Successfully deleted {deletedCount} notes for user {userId}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to delete notes for user {userId}: {ex.Message}");
                return false;
            }
        }

        public async Task<bool> DeleteUserAtomsAsync(string userId)
        {
            try
            {
                if (_atomRepository == null)
                {
                    Console.WriteLine($"[WARNING] AtomRepository not available for cascade deletion of user {userId}");
                    return true; // Consider it successful if repository is not available
                }

                // Get all atoms for the user
                var userAtoms = await _atomRepository.GetByUserIdAsync(userId);

                if (userAtoms == null || !userAtoms.Any())
                {
                    Console.WriteLine($"[INFO] No atoms found for user {userId}");
                    return true;
                }

                // Delete each atom
                var deletedCount = 0;
                foreach (var atom in userAtoms)
                {
                    var deleted = await _atomRepository.DeleteAsync(atom.AtomId);
                    if (deleted) deletedCount++;
                }

                Console.WriteLine($"[INFO] Successfully deleted {deletedCount} atoms for user {userId}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to delete atoms for user {userId}: {ex.Message}");
                return false;
            }
        }

        public async Task<bool> DeleteUserContentAsync(string userId)
        {
            try
            {
                Console.WriteLine($"[INFO] Starting cascade deletion of all content for user {userId}");

                var notesDeleted = await DeleteUserNotesAsync(userId);
                var atomsDeleted = await DeleteUserAtomsAsync(userId);

                var success = notesDeleted && atomsDeleted;

                if (success)
                {
                    Console.WriteLine($"[INFO] Successfully completed cascade deletion of all content for user {userId}");
                }
                else
                {
                    Console.WriteLine($"[WARNING] Cascade deletion completed with some failures for user {userId}");
                }

                return success;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to delete user content for user {userId}: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Updates only the IsVerified field for a user
        /// This method should be used when explicitly updating verification status
        /// </summary>
        public async Task<User> UpdateVerificationStatusAsync(string userId, bool isVerified)
        {
            try
            {
                var existingUser = await _userRepository.GetByIdAsync(userId);
                if (existingUser == null)
                {
                    return null;
                }

                existingUser.IsVerified = isVerified;
                var result = await _userRepository.UpdateAsync(existingUser);
                
                Console.WriteLine($"[INFO] Updated verification status for user {userId} to {isVerified}");
                return result;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to update verification status for user {userId}: {ex.Message}");
                throw;
            }
        }
    }
}