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

        [DynamoDBProperty("isVerified")]
        public bool IsVerified { get; set; } = false;

        [DynamoDBProperty("subscriptionTier")]
        public string SubscriptionTier { get; set; } = "free";

        [DynamoDBProperty("subscriptionExpiry")]
        public DateTime SubscriptionExpiry { get; set; }

        [DynamoDBProperty("refreshToken")]
        public string RefreshToken { get; set; }

        [DynamoDBProperty("refreshTokenExpiry")]
        public long RefreshTokenExpiry { get; set; }

        [DynamoDBProperty("verificationCode")]
        public string VerificationCode { get; set; }

        [DynamoDBProperty("verificationExpiry")]
        public long? VerificationExpiry { get; set; }

        [DynamoDBProperty("resetCode")]
        public string? ResetCode { get; set; }

        [DynamoDBProperty("resetCodeExpiry")]
        public long? ResetCodeExpiry { get; set; }

        [DynamoDBProperty("role")]
        public string Role { get; set; } = "basic";
        public UserProfile Profile { get; set; }

    }
}
