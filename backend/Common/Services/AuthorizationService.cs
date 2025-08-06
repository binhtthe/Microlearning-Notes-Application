using Common.Models;
using Common.Repositories;
using System.Threading.Tasks;

namespace Common.Services
{
    public class AuthorizationService
    {
        private readonly IUserRepository _userRepository;
        private readonly INoteRepository _noteRepository;

        public AuthorizationService(IUserRepository userRepository, INoteRepository noteRepository)
        {
            _userRepository = userRepository;
            _noteRepository = noteRepository;
        }

        /// <summary>
        /// Kiểm tra xem user có thể tạo note mới không
        /// </summary>
        /// <param name="userId">ID của user</param>
        /// <returns>Tuple: (CanCreate: có thể tạo không, Message: lý do nếu không thể tạo)</returns>
        public async Task<(bool CanCreate, string Message)> CanCreateNoteAsync(string userId)
        {
            if (string.IsNullOrEmpty(userId))
                return (false, "User ID is required");

            // Lấy thông tin user
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null)
                return (false, "User not found");

            // Nếu user là Premium - unlimited notes
            // So sánh role không phân biệt hoa thường
            var userRole = user.Role?.ToLowerInvariant();

            // Nếu user là Premium - unlimited notes  
            if (userRole == UserRoles.Premium.ToLowerInvariant())
                return (true, "");

            // Nếu user là Basic - kiểm tra giới hạn 5 notes
            if (userRole == UserRoles.Basic.ToLowerInvariant())
            {
                // Đếm số notes hiện tại (không bao gồm deleted notes)
                var currentNoteCount = await _noteRepository.GetCountAsync(userId, includeArchived: true);

                if (currentNoteCount >= 5)
                    return (false, "You have reached the maximum limit of 5 notes for Basic plan. Please upgrade to Premium to create more notes.");

                return (true, "");
            }

            return (false, "Invalid user role");
        }

        /// <summary>
        /// Kiểm tra xem user có quyền truy cập note không
        /// </summary>
        /// <param name="userId">ID của user</param>
        /// <param name="noteId">ID của note</param>
        /// <returns>True nếu có quyền, False nếu không</returns>
        public async Task<bool> CanAccessNoteAsync(string userId, string noteId)
        {
            if (string.IsNullOrEmpty(userId) || string.IsNullOrEmpty(noteId))
                return false;

            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            return note != null && note.UserId == userId;
        }

        /// <summary>
        /// Lấy thông tin giới hạn của user dựa trên role
        /// </summary>
        /// <param name="role">Role của user</param>
        /// <returns>Thông tin giới hạn</returns>
        public static (int MaxNotes, bool IsUnlimited) GetUserLimits(string role)
        {
            var normalizedRole = role?.ToLowerInvariant();
            return normalizedRole switch
            {
                var r when r == UserRoles.Basic.ToLowerInvariant() => (5, false),
                var r when r == UserRoles.Premium.ToLowerInvariant() => (int.MaxValue, true),
                _ => (0, false)
            };
        }
    }
}