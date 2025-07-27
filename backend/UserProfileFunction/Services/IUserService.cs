using Common.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace UserProfileFunction.Services
{
    public interface IUserService
    {
        Task<User> GetByIdAsync(string userId);
        Task<IEnumerable<User>> GetAllAsync();
        Task<User> CreateAsync(User user);
        Task<User> UpdateAsync(User user, string userId);
        Task<bool> DeleteAsync(string userId);

        // Cascade deletion methods
        Task<bool> DeleteUserPreferencesAsync(string userId);
        Task<bool> DeleteUserNotesAsync(string userId);
        Task<bool> DeleteUserAtomsAsync(string userId);
        Task<bool> DeleteUserContentAsync(string userId); // Deletes both notes and atoms

        // Verification status update
        Task<User> UpdateVerificationStatusAsync(string userId, bool isVerified);
    }
}