using Common.Models;
using Common.Repositories;
using System.Threading.Tasks;
using System;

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

            // Nếu user là Basic - kiểm tra giới hạn 20 notes
            if (userRole == UserRoles.Basic.ToLowerInvariant())
            {
                // Kiểm tra xem user đã từng tạo đủ 20 notes chưa (từ lần reset cuối)
                if (user.TotalNotesCreated >= 20)
                {
                    return (false, "You have reached the lifetime limit of 20 notes for Basic plan. Please upgrade to Premium to create more notes.");
                }

                // Còn trong giới hạn 20 notes
                var remainingNotes = 20 - user.TotalNotesCreated;
                return (true, $"You can create {remainingNotes} more notes with your Basic plan.");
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
                var r when r == UserRoles.Basic.ToLowerInvariant() => (20, false),
                var r when r == UserRoles.Premium.ToLowerInvariant() => (int.MaxValue, true),
                _ => (0, false)
            };
        }
        /// <summary>
        /// Ghi nhận việc tạo note thành công - chỉ cho Basic users
        /// </summary>
        public async Task<bool> RecordNoteCreationAsync(string userId)
        {
            try
            {
                // Lấy thông tin user để check role
                var user = await _userRepository.GetByIdAsync(userId);
                if (user == null) return false;

                var userRole = user.Role?.ToLowerInvariant();

                // Chỉ tăng counter cho Basic users
                if (userRole == UserRoles.Basic.ToLowerInvariant())
                {
                    var success = await _userRepository.IncrementTotalNotesCreatedAsync(userId);
                    Console.WriteLine($"✅ Incremented TotalNotesCreated for Basic user {userId}");
                    return success;
                }

                // Premium users không cần track
                Console.WriteLine($"ℹ️ Skipped tracking for Premium user {userId}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Error recording note creation for user {userId}: {ex.Message}");
                return false;
            }
        }

    }
}