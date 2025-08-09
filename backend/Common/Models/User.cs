using Amazon.DynamoDBv2.DataModel;
using System;

namespace Common.Models
{

    [DynamoDBTable("Users")]
    public class User
    {
        [DynamoDBHashKey("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty("Email")]
        
        public string Email { get; set; }

        [DynamoDBProperty("PasswordHash")]
       
        public string PasswordHash { get; set; }

        [DynamoDBProperty("FirstName")]
        
        public string FirstName { get; set; }

        [DynamoDBProperty("LastName")]
       
        public string LastName { get; set; }

        [DynamoDBProperty("CreatedAt")]
        public DateTime CreatedAt { get; set; }

        [DynamoDBProperty("LastLogin")]
        public DateTime LastLogin { get; set; }

        [DynamoDBProperty("IsVerified")]
        public bool IsVerified { get; set; } = false;

        [DynamoDBProperty("SubscriptionTier")]
        public string SubscriptionTier { get; set; } = "free";

        [DynamoDBProperty("subscriptionExpiry")]
        public DateTime SubscriptionExpiry { get; set; }

        [DynamoDBProperty("RefreshToken")]
        public string RefreshToken { get; set; }

        [DynamoDBProperty("RefreshTokenExpiry")]
        public long RefreshTokenExpiry { get; set; }

        [DynamoDBProperty("VerificationCode")]
        public string VerificationCode { get; set; }

        [DynamoDBProperty("VerificationExpiry")]
        public long? VerificationExpiry { get; set; }

        [DynamoDBProperty("ResetCode")]
        public string? ResetCode { get; set; }

        [DynamoDBProperty("ResetCodeExpiry")]
        public long? ResetCodeExpiry { get; set; }

        [DynamoDBProperty("role")]
        public string Role { get; set; } = "basic";

        [DynamoDBProperty("TotalNotesCreated")]
        public int TotalNotesCreated { get; set; } = 0;

        [DynamoDBProperty("QuotaResetAt")]
        public DateTime? QuotaResetAt { get; set; } = null;

        public UserProfile Profile { get; set; }


    }
}
