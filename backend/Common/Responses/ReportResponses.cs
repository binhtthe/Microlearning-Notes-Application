using System;
using System.Collections.Generic;
using Common.Enums;
using Newtonsoft.Json;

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
        [JsonProperty("reportId")]
        public string ReportId { get; set; }

        /// <summary>
        /// Timestamp when the report was created
        /// </summary>
        [JsonProperty("createdAt")]
        public DateTime CreatedAt { get; set; }

        /// <summary>
        /// Status of the report
        /// </summary>
        [JsonProperty("status")]
        public string Status { get; set; }

        /// <summary>
        /// Success message
        /// </summary>
        [JsonProperty("message")]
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
        [JsonProperty("reportId")]
        public string ReportId { get; set; }

        /// <summary>
        /// ID of the user who submitted the report
        /// </summary>
        [JsonProperty("userId")]
        public string UserId { get; set; }

        /// <summary>
        /// Title/summary of the report
        /// </summary>
        [JsonProperty("title")]
        public string Title { get; set; }

        /// <summary>
        /// Detailed description of the issue
        /// </summary>
        [JsonProperty("description")]
        public string Description { get; set; }

        /// <summary>
        /// Report reason
        /// </summary>
        [JsonProperty("reason")]
        public ReportReason Reason { get; set; }

        /// <summary>
        /// Display name for the report reason
        /// </summary>
        [JsonProperty("reasonDisplayName")]
        public string ReasonDisplayName { get; set; }

        /// <summary>
        /// Category of the report reason
        /// </summary>
        [JsonProperty("reasonCategory")]
        public string ReasonCategory { get; set; }

        /// <summary>
        /// Type of entity being reported
        /// </summary>
        [JsonProperty("entityType")]
        public string EntityType { get; set; }

        /// <summary>
        /// ID of the entity being reported
        /// </summary>
        [JsonProperty("entityId")]
        public string EntityId { get; set; }

        /// <summary>
        /// ID of the atom related to this report
        /// </summary>
        [JsonProperty("atomId")]
        public string AtomId { get; set; }

        /// <summary>
        /// ID of the unified review session
        /// </summary>
        [JsonProperty("sessionId")]
        public string SessionId { get; set; }

        /// <summary>
        /// Level of the question/attempt being reported
        /// </summary>
        [JsonProperty("level")]
        public int Level { get; set; }

        /// <summary>
        /// Timestamp when the report was created
        /// </summary>
        [JsonProperty("createdAt")]
        public DateTime CreatedAt { get; set; }

        /// <summary>
        /// Status of the report
        /// </summary>
        [JsonProperty("status")]
        public string Status { get; set; }

        /// <summary>
        /// Priority level of the report
        /// </summary>
        [JsonProperty("priority")]
        public string Priority { get; set; }

        /// <summary>
        /// Additional metadata
        /// </summary>
        [JsonProperty("metadata")]
        public Dictionary<string, object> Metadata { get; set; }

        /// <summary>
        /// Admin notes (only visible to admins)
        /// </summary>
        [JsonProperty("adminNotes")]
        public string AdminNotes { get; set; }

        /// <summary>
        /// Timestamp when the report was last updated
        /// </summary>
        [JsonProperty("updatedAt")]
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
        [JsonProperty("reports")]
        public List<ReportResponse> Reports { get; set; } = new List<ReportResponse>();

        /// <summary>
        /// Total count of reports matching the filter criteria
        /// </summary>
        [JsonProperty("totalCount")]
        public int TotalCount { get; set; }

        /// <summary>
        /// Token for getting the next page of results
        /// </summary>
        [JsonProperty("nextToken")]
        public string NextToken { get; set; }

        /// <summary>
        /// Indicates if there are more results available
        /// </summary>
        [JsonProperty("hasMore")]
        public bool HasMore { get; set; }

        /// <summary>
        /// Summary statistics
        /// </summary>
        [JsonProperty("summary")]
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
        [JsonProperty("total")]
        public int Total { get; set; }

        /// <summary>
        /// Number of pending reports
        /// </summary>
        [JsonProperty("pending")]
        public int Pending { get; set; }

        /// <summary>
        /// Number of reports in review
        /// </summary>
        [JsonProperty("inReview")]
        public int InReview { get; set; }

        /// <summary>
        /// Number of resolved reports
        /// </summary>
        [JsonProperty("resolved")]
        public int Resolved { get; set; }

        /// <summary>
        /// Number of dismissed reports
        /// </summary>
        [JsonProperty("dismissed")]
        public int Dismissed { get; set; }

        /// <summary>
        /// Breakdown by report reason
        /// </summary>
        [JsonProperty("reasonBreakdown")]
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
