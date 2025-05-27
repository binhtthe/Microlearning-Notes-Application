using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;

namespace UserManagementFunction.Services
{
    public interface IUserService
    {
        Task<User> GetUserByIdAsync(string userId);
        Task<List<User>> GetAllUsersAsync();
        Task<User> CreateUserAsync(User user);
        Task<User> UpdateUserAsync(User user);
        Task<bool> DeleteUserAsync(string userId);
    }
} 