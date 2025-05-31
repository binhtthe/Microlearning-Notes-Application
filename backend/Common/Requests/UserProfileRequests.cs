using System.ComponentModel.DataAnnotations;

namespace Common.Requests
{
    public class UpdateUserProfileRequest
    {
        public string Avatar { get; set; }
        
        public string Timezone { get; set; }
        
        public string Language { get; set; }
        
        [StringLength(500)]
        public string Bio { get; set; }
    }

    public class CreateUserProfileRequest
    {
        public string Avatar { get; set; } = string.Empty;
        
        public string Timezone { get; set; } = "UTC";
        
        public string Language { get; set; } = "en-US";
        
        [StringLength(500)]
        public string Bio { get; set; } = string.Empty;
    }
} 