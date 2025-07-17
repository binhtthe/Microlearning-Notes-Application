using System;
using System.Collections.Generic;
using Common.Enums;

namespace Common.Responses
{
    /// <summary>
    /// Response model for report submission
    /// </summary>
    public class SubmitReportResponse
    {
        /// <summary>
        /// ID of the created report
        /// </summary>
        public string ReportId { get; set; }
        
        /// <summary>
        /// Timestamp when the report was created
        /// </summary>
        public DateTime CreatedAt { get; set; }
        
        /// <summary>
        /// Status of the report
        /// </summary>
        public string Status { get; set; }
        
        /// <summary>
        /// Success message
        /// </summary>
        public string Message { get; set; }
    }
    
    /// <summary>
    /// Response model for individual report data
    /// </summary>
    public class ReportResponse
    {
        /// <summary>
        /// Unique identifier for the report
        /// </summary>
        public string ReportId { get; set; }
        
        /// <summary>
        /// ID of the user who submitted the report
        /// </summary>
        public string UserId { get; set; }
        
        /// <summary>
        /// Title/summary of the report
        /// </summary>
        public string Title { get; set; }
        
        /// <summary>
        /// Detailed description of the issue
        /// </summary>
        public string Description { get; set; }
        
        /// <summary>
        /// Report reason
        /// </summary>
        public ReportReason Reason { get; set; }
        
        /// <summary>
        /// Display name for the report reason
        /// </summary>
        public string ReasonDisplayName { get; set; }
        
        /// <summary>
        /// Category of the report reason
        /// </summary>
        public string ReasonCategory { get; set; }
        
        /// <summary>
        /// Type of entity being reported
        /// </summary>
        public string EntityType { get; set; }
        
        /// <summary>
        /// ID of the entity being reported
        /// </summary>
        public string EntityId { get; set; }
        
        /// <summary>
        /// ID of the atom related to this report
        /// </summary>
        public string AtomId { get; set; }
        
        /// <summary>
        /// ID of the unified review session
        /// </summary>
        public string SessionId { get; set; }
        
        /// <summary>
        /// Level of the question/attempt being reported
        /// </summary>
        public int Level { get; set; }
        
        /// <summary>
        /// Timestamp when the report was created
        /// </summary>
        public DateTime CreatedAt { get; set; }
        
        /// <summary>
        /// Status of the report
        /// </summary>
        public string Status { get; set; }
        
        /// <summary>
        /// Priority level of the report
        /// </summary>
        public string Priority { get; set; }
        
        /// <summary>
        /// Additional metadata
        /// </summary>
        public Dictionary<string, object> Metadata { get; set; }
        
        /// <summary>
        /// Admin notes (only visible to admins)
        /// </summary>
        public string AdminNotes { get; set; }
        
        /// <summary>
        /// Timestamp when the report was last updated
        /// </summary>
        public DateTime UpdatedAt { get; set; }
    }
    
    /// <summary>
    /// Response model for paginated list of reports
    /// </summary>
    public class GetReportsResponse
    {
        /// <summary>
        /// List of reports
        /// </summary>
        public List<ReportResponse> Reports { get; set; } = new List<ReportResponse>();
        
        /// <summary>
        /// Total count of reports matching the filter criteria
        /// </summary>
        public int TotalCount { get; set; }
        
        /// <summary>
        /// Token for getting the next page of results
        /// </summary>
        public string NextToken { get; set; }
        
        /// <summary>
        /// Indicates if there are more results available
        /// </summary>
        public bool HasMore { get; set; }
        
        /// <summary>
        /// Summary statistics
        /// </summary>
        public ReportSummary Summary { get; set; }
    }
    
    /// <summary>
    /// Summary statistics for reports
    /// </summary>
    public class ReportSummary
    {
        /// <summary>
        /// Total number of reports
        /// </summary>
        public int Total { get; set; }
        
        /// <summary>
        /// Number of pending reports
        /// </summary>
        public int Pending { get; set; }
        
        /// <summary>
        /// Number of reports in review
        /// </summary>
        public int InReview { get; set; }
        
        /// <summary>
        /// Number of resolved reports
        /// </summary>
        public int Resolved { get; set; }
        
        /// <summary>
        /// Number of dismissed reports
        /// </summary>
        public int Dismissed { get; set; }
        
        /// <summary>
        /// Breakdown by report reason
        /// </summary>
        public Dictionary<string, int> ReasonBreakdown { get; set; } = new Dictionary<string, int>();
        
        /// <summary>
        /// Breakdown by entity type
        /// </summary>
        public Dictionary<string, int> EntityTypeBreakdown { get; set; } = new Dictionary<string, int>();
    }
    
    /// <summary>
    /// Response model for report update operations
    /// </summary>
    public class UpdateReportResponse
    {
        /// <summary>
        /// ID of the updated report
        /// </summary>
        public string ReportId { get; set; }
        
        /// <summary>
        /// Updated report data
        /// </summary>
        public ReportResponse Report { get; set; }
        
        /// <summary>
        /// Success message
        /// </summary>
        public string Message { get; set; }
        
        /// <summary>
        /// Timestamp when the update was performed
        /// </summary>
        public DateTime UpdatedAt { get; set; }
    }
}
