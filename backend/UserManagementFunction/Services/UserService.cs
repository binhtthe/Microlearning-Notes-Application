using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;

namespace UserManagementFunction.Services
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;

        public UserService(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<User> GetUserByIdAsync(string userId)
        {
            return await _userRepository.GetByIdAsync(userId);
        }

        public async Task<List<User>> GetAllUsersAsync()
        {
            return await _userRepository.GetAllAsync();
        }

        public async Task<User> CreateUserAsync(User user)
        {
            return await _userRepository.CreateAsync(user);
        }

        public async Task<User> UpdateUserAsync(User user)
        {
            // Get the existing user to preserve CreatedAt
            var existingUser = await _userRepository.GetByIdAsync(user.UserId);
            if (existingUser != null)
            {
                // Preserve creation date
                user.CreatedAt = existingUser.CreatedAt;
            }
            
            return await _userRepository.UpdateAsync(user);
        }

        public async Task<bool> DeleteUserAsync(string userId)
        {
            return await _userRepository.DeleteAsync(userId);
        }
    }
} 