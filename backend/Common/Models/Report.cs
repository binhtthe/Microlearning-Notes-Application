using System;
using Amazon.DynamoDBv2.DataModel;
using Common.Enums;

namespace Common.Models
{
    /// <summary>
    /// Report model for storing user reports about AI question generation and evaluation issues
    /// Stores minimal data by referencing existing tables via IDs
    /// </summary>
    [DynamoDBTable("Reports")]
    public class Report
    {
        /// <summary>
        /// Unique identifier for the report
        /// </summary>
        [DynamoDBHashKey]
        public string ReportId { get; set; } = Guid.NewGuid().ToString();
        
        /// <summary>
        /// ID of the user who submitted the report
        /// </summary>
        [DynamoDBProperty]
        public string UserId { get; set; }
        
        /// <summary>
        /// Title/summary of the report
        /// </summary>
        [DynamoDBProperty]
        public string Title { get; set; }
        
        /// <summary>
        /// Detailed description of the issue
        /// </summary>
        [DynamoDBProperty]
        public string Description { get; set; }
        
        /// <summary>
        /// Report reason enum stored as string
        /// </summary>
        [DynamoDBProperty]
        public string ReasonString { get; set; }
        
        /// <summary>
        /// Helper property to work with ReportReason enum (not stored in DynamoDB)
        /// </summary>
        [DynamoDBIgnore]
        public ReportReason Reason
        {
            get => Enum.TryParse<ReportReason>(ReasonString, out var result) ? result : ReportReason.Other;
            set => ReasonString = value.ToString();
        }
        
        /// <summary>
        /// Type of entity being reported (Question, Session, Attempt)
        /// </summary>
        [DynamoDBProperty]
        public string EntityType { get; set; }
        
        /// <summary>
        /// ID of the entity being reported (QuestionId, SessionId, AttemptId)
        /// </summary>
        [DynamoDBProperty]
        public string EntityId { get; set; }
        
        /// <summary>
        /// ID of the atom related to this report (for context)
        /// </summary>
        [DynamoDBProperty]
        public string AtomId { get; set; }
        
        /// <summary>
        /// ID of the unified review session (for context)
        /// </summary>
        [DynamoDBProperty]
        public string SessionId { get; set; }
        
        /// <summary>
        /// Level of the question/attempt being reported (1, 2, or 3)
        /// </summary>
        [DynamoDBProperty]
        public int Level { get; set; }
        
        /// <summary>
        /// Timestamp when the report was created
        /// </summary>
        [DynamoDBProperty]
        public string Timestamp { get; set; } = DateTime.UtcNow.ToString("O");
        
        /// <summary>
        /// Status of the report (Pending, InReview, Resolved, Dismissed)
        /// </summary>
        [DynamoDBProperty]
        public string Status { get; set; } = "Pending";
        
        /// <summary>
        /// Priority level of the report (Low, Medium, High, Critical)
        /// </summary>
        [DynamoDBProperty]
        public string Priority { get; set; } = "Medium";
        
        /// <summary>
        /// Additional metadata as JSON string
        /// </summary>
        [DynamoDBProperty]
        public string Metadata { get; set; }
        
        /// <summary>
        /// TTL for automatic cleanup (30 days from creation)
        /// </summary>
        [DynamoDBProperty]
        public long TTL { get; set; } = ((DateTimeOffset)DateTime.UtcNow.AddDays(30)).ToUnixTimeSeconds();
        
        /// <summary>
        /// Admin notes for internal use
        /// </summary>
        [DynamoDBProperty]
        public string AdminNotes { get; set; }
        
        /// <summary>
        /// Timestamp when the report was last updated
        /// </summary>
        [DynamoDBProperty]
        public string UpdatedAt { get; set; } = DateTime.UtcNow.ToString("O");
    }
    
    /// <summary>
    /// Enum for report status
    /// </summary>
    public enum ReportStatus
    {
        Pending,
        InReview,
        Resolved,
        Dismissed
    }
    
    /// <summary>
    /// Enum for report priority
    /// </summary>
    public enum ReportPriority
    {
        Low,
        Medium,
        High,
        Critical
    }
    
    /// <summary>
    /// Enum for entity types that can be reported
    /// </summary>
    public enum ReportEntityType
    {
        Question,
        Session,
        Attempt,
        Evaluation
    }
}
