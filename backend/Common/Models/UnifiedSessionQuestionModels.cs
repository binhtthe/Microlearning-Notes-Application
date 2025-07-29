using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Common.Models
{
    /// <summary>
    /// Enhanced model for storing multiple generated questions per atom/level in DynamoDB
    /// Supports Level 1 multiple attempts and Level 3 difficulty swaps
    /// </summary>
    public class UnifiedSessionQuestion
    {
        /// <summary>
        /// Sort key: SessionId#AtomId#Level#QuestionId (e.g., "session123#atom456#1#q789")
        /// Allows multiple questions per atom per level
        /// </summary>
        [JsonPropertyName("questionKey")]
        public string QuestionKey { get; set; }

        /// <summary>
        /// Session ID this question belongs to (Hash Key)
        /// </summary>
        [JsonPropertyName("sessionId")]
        public string SessionId { get; set; }

        /// <summary>
        /// Unique identifier for this specific question
        /// </summary>
        [JsonPropertyName("questionId")]
        public string QuestionId { get; set; }

        /// <summary>
        /// Atom ID this question is for
        /// </summary>
        [JsonPropertyName("atomId")]
        public string AtomId { get; set; }

        /// <summary>
        /// Question level (1, 2, or 3)
        /// </summary>
        [JsonPropertyName("level")]
        public int Level { get; set; }

        /// <summary>
        /// Composite key for backward compatibility: AtomId#Level
        /// </summary>
        [JsonPropertyName("atomId_Level")]
        public string AtomId_Level { get; set; }

        /// <summary>
        /// Type of question (multiple_choice, fill_in_blank, flashcard, expression, application)
        /// </summary>
        [JsonPropertyName("questionType")]
        public string QuestionType { get; set; }

        /// <summary>
        /// Order of generation for this atom/level (1st, 2nd, 3rd question)
        /// </summary>
        [JsonPropertyName("questionSequence")]
        public int QuestionSequence { get; set; }

        /// <summary>
        /// Reason for question generation (initial, retry, difficulty_swap, question_type_change)
        /// </summary>
        [JsonPropertyName("generationReason")]
        public string GenerationReason { get; set; }

        /// <summary>
        /// The actual question text/content
        /// </summary>
        [JsonPropertyName("questionContent")]
        public string QuestionContent { get; set; }

        /// <summary>
        /// The correct answer for validation
        /// </summary>
        [JsonPropertyName("correctAnswer")]
        public string CorrectAnswer { get; set; }

        /// <summary>
        /// Additional question data (options, hints, etc.) as JSON
        /// </summary>
        [JsonPropertyName("questionData")]
        public string QuestionData { get; set; }

        /// <summary>
        /// When the question was generated
        /// </summary>
        [JsonPropertyName("generatedAt")]
        public DateTime GeneratedAt { get; set; }

        /// <summary>
        /// User ID who owns this session
        /// </summary>
        [JsonPropertyName("userId")]
        public string UserId { get; set; }

        /// <summary>
        /// Python Lambda function that generated this question
        /// </summary>
        [JsonPropertyName("generatedBy")]
        public string GeneratedBy { get; set; }

        /// <summary>
        /// TTL for automatic cleanup (24 hours from generation)
        /// </summary>
        [JsonPropertyName("ttl")]
        public long TTL { get; set; }

        /// <summary>
        /// Whether this question has been attempted by a user
        /// TRUE = User has provided any answer (correct, incorrect, or partial)
        /// FALSE = No attempt has been made yet
        /// NOTE: This field indicates attempt status, not answer correctness
        /// </summary>
        [JsonPropertyName("isAnswered")]
        public bool IsAnswered { get; set; }

        /// <summary>
        /// When the question was answered (if answered)
        /// </summary>
        [JsonPropertyName("answeredAt")]
        public DateTime? AnsweredAt { get; set; }

        /// <summary>
        /// Whether this is the currently active question for this atom/level
        /// </summary>
        [JsonPropertyName("isActive")]
        public bool IsActive { get; set; }

        /// <summary>
        /// List of AttemptIds that used this question
        /// </summary>
        [JsonPropertyName("usedInAttempts")]
        public List<string> UsedInAttempts { get; set; } = new List<string>();

        /// <summary>
        /// User's submitted answer (if answered)
        /// </summary>
        [JsonPropertyName("userAnswer")]
        public string UserAnswer { get; set; }

        /// <summary>
        /// Whether the user's answer was correct (if answered)
        /// </summary>
        [JsonPropertyName("wasCorrect")]
        public bool? WasCorrect { get; set; }

        /// <summary>
        /// Score achieved for this question (if answered)
        /// </summary>
        [JsonPropertyName("score")]
        public int? Score { get; set; }

        /// <summary>
        /// Response time in milliseconds (if answered)
        /// </summary>
        [JsonPropertyName("responseTimeMs")]
        public int? ResponseTimeMs { get; set; }

        /// <summary>
        /// Helper method to generate the composite key
        /// </summary>
        public static string GenerateQuestionKey(string sessionId, string atomId, int level)
        {
            return $"{sessionId}#{atomId}#{level}";
        }

        /// <summary>
        /// Helper method to set TTL (24 hours from now)
        /// </summary>
        public void SetTTL()
        {
            TTL = ((DateTimeOffset)DateTime.UtcNow.AddHours(24)).ToUnixTimeSeconds();
        }
    }

    /// <summary>
    /// Request model for storing question answers
    /// </summary>
    public class StoreQuestionAnswerRequest
    {
        public string SessionId { get; set; }
        public string AtomId { get; set; }
        public int Level { get; set; }
        public string UserAnswer { get; set; }
        public bool WasCorrect { get; set; }
        public int Score { get; set; }
        public int ResponseTimeMs { get; set; }
    }

    /// <summary>
    /// Response model for question retrieval
    /// </summary>
    public class QuestionRetrievalResult
    {
        public bool Found { get; set; }
        public UnifiedSessionQuestion Question { get; set; }
        public string ErrorMessage { get; set; }
    }
}
