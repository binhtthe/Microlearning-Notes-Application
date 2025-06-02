using Amazon.DynamoDBv2.DataModel;
using System;

namespace Common.Models
{



    [DynamoDBTable("Users")]
    public class User
    {
        [DynamoDBHashKey("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty("email")]
        public string Email { get; set; }

        [DynamoDBProperty("passwordHash")]
        public string PasswordHash { get; set; }

        [DynamoDBProperty("firstName")]
        public string FirstName { get; set; }

        [DynamoDBProperty("lastName")]
        public string LastName { get; set; }

        [DynamoDBProperty("createdAt")]
        public long CreatedAt { get; set; }

        [DynamoDBProperty("lastLogin")]
        public long? LastLogin { get; set; }

        [DynamoDBProperty("isVerified")]
        public bool IsVerified { get; set; } = false;

        [DynamoDBProperty("subscriptionTier")]
        public string SubscriptionTier { get; set; } = "free";

        [DynamoDBProperty("subscriptionExpiry")]
        public long? SubscriptionExpiry { get; set; }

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

    }
}
