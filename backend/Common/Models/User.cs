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
        public long CreatedAt { get; set; }

        [DynamoDBProperty("LastLogin")]
        public long? LastLogin { get; set; }

        [DynamoDBProperty("IsVerified")]
        public bool IsVerified { get; set; } = false;

        [DynamoDBProperty("SubscriptionTier")]
        public string SubscriptionTier { get; set; } = "free";

        [DynamoDBProperty("SubscriptionExpiry")]
        public long? SubscriptionExpiry { get; set; }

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

        [DynamoDBProperty("Role")]
        public string Role { get; set; } = "Basic";

    }
}
