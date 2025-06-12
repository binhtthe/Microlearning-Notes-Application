using System;

namespace Common.Models
{
    /// <summary>
    /// Model for tracking question history to implement anti-repetition (Level1Idea requirement)
    /// </summary>
    public class QuestionHistory
    {
        /// <summary>
        /// Partition key: The atom ID this question was generated for
        /// </summary>
        public string AtomId { get; set; }

        /// <summary>
        /// Sort key: Combination of level and timestamp for ordering
        /// </summary>
        public string HistoryId { get; set; }

        /// <summary>
        /// The level this question was generated for (1, 2, or 3)
        /// </summary>
        public int Level { get; set; }

        /// <summary>
        /// The type of question that was generated (multiple_choice, true_false, etc.)
        /// </summary>
        public string QuestionType { get; set; }

        /// <summary>
        /// The actual question text that was generated
        /// </summary>
        public string QuestionText { get; set; }

        /// <summary>
        /// ISO timestamp when the question was generated
        /// </summary>
        public string Timestamp { get; set; }

        /// <summary>
        /// Date in YYYY-MM-DD format for easier querying
        /// </summary>
        public string SessionDate { get; set; }

        /// <summary>
        /// TTL for automatic cleanup (30 days)
        /// </summary>
        public long TTL { get; set; }
    }

    /// <summary>
    /// Request model for querying question history
    /// </summary>
    public class GetQuestionHistoryRequest
    {
        public string AtomId { get; set; }
        public int Level { get; set; }
        public int Limit { get; set; } = 5;
    }

    /// <summary>
    /// Response model for question history queries
    /// </summary>
    public class GetQuestionHistoryResponse
    {
        public string AtomId { get; set; }
        public int Level { get; set; }
        public List<QuestionHistoryItem> History { get; set; } = new();
    }

    /// <summary>
    /// Individual question history item
    /// </summary>
    public class QuestionHistoryItem
    {
        public string QuestionType { get; set; }
        public string QuestionText { get; set; }
        public string Timestamp { get; set; }
        public string SessionDate { get; set; }
    }
}
