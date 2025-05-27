using System;
using Common.Models;

namespace Common.Responses
{
    public class UserResponse
    {
        public string UserId { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Username { get; set; } = string.Empty;
        public string CreatedAt { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public string? Image { get; set; }

        public static UserResponse FromUser(User user)
        {
            return new UserResponse
            {
                UserId = user.UserId,
                Email = user.Email,
                Username = user.Username,
                CreatedAt = user.CreatedAt.ToString("yyyy-MM-dd"),
                IsActive = user.IsActive,
                Image = user.Image
            };
        }
    }

    public class UserListResponse
    {
        public List<UserResponse> Users { get; set; } = new List<UserResponse>();
        public int TotalCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }

        public static UserListResponse FromUsers(List<User> users, int page = 1, int pageSize = 10)
        {
            return new UserListResponse
            {
                Users = users.Select(UserResponse.FromUser).ToList(),
                TotalCount = users.Count,
                Page = page,
                PageSize = pageSize
            };
        }
    }
} 