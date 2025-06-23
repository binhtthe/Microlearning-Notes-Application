using System;
using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    /// <summary>
    /// Represents an attempt made by a user on an atom during a review session
    /// Used for Strategy 3 implementation to track attempts per atom
    /// </summary>
    [DynamoDBTable("AtomAttempts")]
    public class AtomAttempt
    {
        //test
        [DynamoDBHashKey("AttemptId")]
        public string AttemptId { get; set; }

        [DynamoDBProperty("SessionId")]
        public string SessionId { get; set; }

        [DynamoDBProperty("AtomId")]
        public string AtomId { get; set; }

        [DynamoDBProperty("UserId")]
        public string UserId { get; set; }

        [DynamoDBProperty("Level")]
        public int Level { get; set; }

        [DynamoDBProperty("AttemptNumber")]
        public int AttemptNumber { get; set; }

        [DynamoDBProperty("UserAnswer")]
        public string UserAnswer { get; set; }

        [DynamoDBProperty("QuestionType")]
        public string QuestionType { get; set; }

        [DynamoDBProperty("IsCorrect")]
        public bool IsCorrect { get; set; }

        [DynamoDBProperty("ResponseTimeMs")]
        public int ResponseTimeMs { get; set; }

        [DynamoDBProperty("RequestedHint")]
        public bool RequestedHint { get; set; }

        [DynamoDBProperty("Timestamp")]
        public DateTime Timestamp { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty("SessionDate")]
        public string SessionDate { get; set; }

        [DynamoDBProperty("Notes")]
        public string Notes { get; set; }

        // TTL for automatic cleanup (30 days)
        [DynamoDBProperty("TTL")]
        public long TTL { get; set; }

        // Constructor to set TTL properly
        public AtomAttempt()
        {
            TTL = ((DateTimeOffset)DateTime.UtcNow.AddDays(30)).ToUnixTimeSeconds();
        }
    }
}
