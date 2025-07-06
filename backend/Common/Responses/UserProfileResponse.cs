using System;

namespace Common.Responses
{
    public class UserProfileResponse
    {
        public string UserId { get; set; }
        public string Email { get; set; }
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public string Role { get; set; }
        public string SubscriptionTier { get; set; }
        public DateTime SubscriptionExpiry { get; set; }
        public bool IsActive { get; set; }
        public int? DaysUntilExpiry { get; set; }
    }
}