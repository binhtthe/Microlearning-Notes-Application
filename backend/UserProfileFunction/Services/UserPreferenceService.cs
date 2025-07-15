using System;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;

namespace UserProfileFunction.Services
{
    public class UserPreferenceService : IUserPreferenceService
    {
        private readonly IUserPreferenceRepository _userPreferenceRepository;

        public UserPreferenceService(IUserPreferenceRepository userPreferenceRepository)
        {
            _userPreferenceRepository = userPreferenceRepository;
        }

        public async Task<UserPreferenceResponse> GetUserPreferenceByIdAsync(string userId)
        {
            var preference = await _userPreferenceRepository.GetByIdAsync(userId);

            if (preference == null)
            {
                return null; // Hoặc xử lý lỗi không tìm thấy
            }

            return MapToResponse(preference);
        }

        public async Task<UserPreferenceResponse> CreateUserPreferenceAsync(string userId, CreateUserPreferenceRequest request)
        {
            var existingPreference = await _userPreferenceRepository.GetByIdAsync(userId);
            if (existingPreference != null)
            {
                // Xử lý lỗi: preference đã tồn tại
                throw new Exception("User preference already exists."); // Cần tùy chỉnh Exception
            }

            var preference = new UserPreference
            {
                UserId = userId,
                OptimalStudyTimes = request.OptimalStudyTimes,
                ReviewDifficulty = request.ReviewDifficulty,
                DailyReviewGoal = request.DailyReviewGoal,
                NotificationSettings = request.NotificationSettings,
                LearningStyle = request.LearningStyle,
                ReviewMode = request.ReviewMode,
                AutoExtractAtoms = request.AutoExtractAtoms,
                Theme = request.Theme,
                UpdatedAt = DateTime.UtcNow // Gán thời gian cập nhật
            };

            await _userPreferenceRepository.CreateAsync(preference);

            return MapToResponse(preference);
        }

        public async Task<UserPreferenceResponse> UpdateUserPreferenceAsync(string userId, UpdateUserPreferenceRequest request)
        {
            var preference = await _userPreferenceRepository.GetByIdAsync(userId);

            if (preference == null)
            {
                // Nếu chưa có thì tạo mới luôn
                var createRequest = new CreateUserPreferenceRequest
                {
                    OptimalStudyTimes = request.OptimalStudyTimes,
                    ReviewDifficulty = request.ReviewDifficulty,
                    DailyReviewGoal = request.DailyReviewGoal,
                    NotificationSettings = request.NotificationSettings,
                    LearningStyle = request.LearningStyle,
                    ReviewMode = request.ReviewMode,
                    AutoExtractAtoms = request.AutoExtractAtoms,
                    Theme = request.Theme
                };
                return await CreateUserPreferenceAsync(userId, createRequest);
            }

            // Cập nhật các trường
            preference.OptimalStudyTimes = request.OptimalStudyTimes;
            preference.ReviewDifficulty = request.ReviewDifficulty;
            preference.DailyReviewGoal = request.DailyReviewGoal;
            preference.NotificationSettings = request.NotificationSettings;
            preference.LearningStyle = request.LearningStyle;
            preference.ReviewMode = request.ReviewMode;
            preference.AutoExtractAtoms = request.AutoExtractAtoms;
            preference.Theme = request.Theme;
            preference.UpdatedAt = DateTime.UtcNow; // Cập nhật thời gian

            await _userPreferenceRepository.UpdateAsync(preference);

            return MapToResponse(preference);
        }

        public async Task DeleteUserPreferenceAsync(string userId)
        {
             var preference = await _userPreferenceRepository.GetByIdAsync(userId);

            if (preference == null)
            {
                // Xử lý lỗi: preference không tồn tại, hoặc có thể bỏ qua
                 throw new Exception("User preference not found."); // Cần tùy chỉnh Exception
            }
            await _userPreferenceRepository.DeleteAsync(userId);
        }

        // Helper method to map UserPreference model to Response
        private UserPreferenceResponse MapToResponse(UserPreference preference)
        {
            return new UserPreferenceResponse
            {
                UserId = preference.UserId,
                OptimalStudyTimes = preference.OptimalStudyTimes,
                ReviewDifficulty = preference.ReviewDifficulty,
                DailyReviewGoal = preference.DailyReviewGoal,
                NotificationSettings = preference.NotificationSettings,
                LearningStyle = preference.LearningStyle,
                ReviewMode = preference.ReviewMode,
                AutoExtractAtoms = preference.AutoExtractAtoms,
                Theme = preference.Theme,
                UpdatedAt = preference.UpdatedAt
            };
        }
    }
} 