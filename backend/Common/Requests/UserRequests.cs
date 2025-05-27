using System;

namespace Common.Requests
{
    public class CreateUserRequest
    {
        public string? Email { get; set; }
        public string? Username { get; set; }
        public string? Image { get; set; }
        public bool IsActive { get; set; } = true;
    }

    public class UpdateUserRequest
    {
        public string? Email { get; set; }
        public string? Username { get; set; }
        public string? Image { get; set; }
        public bool IsActive { get; set; } = true;
    }
} 