using System.ComponentModel.DataAnnotations;
using Common.Enums;

namespace Common.Requests
{
    /// <summary>
    /// Request model for submitting a new report
    /// </summary>
    public class SubmitReportRequest
    {
        /// <summary>
        /// User ID submitting the report (required)
        /// </summary>
        [Required(ErrorMessage = "User ID is required")]
        public string UserId { get; set; }
        
        /// <summary>
        /// Title/summary of the report (required)
        /// </summary>
        [Required(ErrorMessage = "Report title is required")]
        [StringLength(200, MinimumLength = 5, ErrorMessage = "Title must be between 5 and 200 characters")]
        public string Title { get; set; }
        
        /// <summary>
        /// Detailed description of the issue (required)
        /// </summary>
        [Required(ErrorMessage = "Report description is required")]
        [StringLength(2000, MinimumLength = 10, ErrorMessage = "Description must be between 10 and 2000 characters")]
        public string Description { get; set; }
        
        /// <summary>
        /// Reason for the report (required)
        /// </summary>
        [Required(ErrorMessage = "Report reason is required")]
        public ReportReason Reason { get; set; }
        
        /// <summary>
        /// Type of entity being reported (required)
        /// </summary>
        [Required(ErrorMessage = "Entity type is required")]
        public string EntityType { get; set; }
        
        /// <summary>
        /// ID of the entity being reported (required)
        /// </summary>
        [Required(ErrorMessage = "Entity ID is required")]
        public string EntityId { get; set; }
        
        /// <summary>
        /// ID of the atom related to this report (optional, for context)
        /// </summary>
        public string AtomId { get; set; }
        
        /// <summary>
        /// ID of the unified review session (optional, for context)
        /// </summary>
        public string SessionId { get; set; }
        
        /// <summary>
        /// Level of the question/attempt being reported (1, 2, or 3)
        /// </summary>
        [Range(1, 3, ErrorMessage = "Level must be between 1 and 3")]
        public int Level { get; set; } = 1;
        
        /// <summary>
        /// Additional metadata as key-value pairs (optional)
        /// </summary>
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }
    
    /// <summary>
    /// Request model for querying reports
    /// </summary>
    public class GetReportsRequest
    {
        /// <summary>
        /// User ID to filter reports by (optional, defaults to current user)
        /// </summary>
        public string UserId { get; set; }
        
        /// <summary>
        /// Report status to filter by (optional)
        /// </summary>
        public string Status { get; set; }
        
        /// <summary>
        /// Report reason to filter by (optional)
        /// </summary>
        public ReportReason? Reason { get; set; }
        
        /// <summary>
        /// Entity type to filter by (optional)
        /// </summary>
        public string EntityType { get; set; }
        
        /// <summary>
        /// Start date for filtering reports (optional)
        /// </summary>
        public DateTime? StartDate { get; set; }
        
        /// <summary>
        /// End date for filtering reports (optional)
        /// </summary>
        public DateTime? EndDate { get; set; }
        
        /// <summary>
        /// Maximum number of reports to return (default: 50, max: 100)
        /// </summary>
        [Range(1, 100, ErrorMessage = "Limit must be between 1 and 100")]
        public int Limit { get; set; } = 50;
        
        /// <summary>
        /// Pagination token for getting next page of results (optional)
        /// </summary>
        public string NextToken { get; set; }
    }
    
    /// <summary>
    /// Request model for updating a report (admin use)
    /// </summary>
    public class UpdateReportRequest
    {
        /// <summary>
        /// Report ID to update (required)
        /// </summary>
        [Required(ErrorMessage = "Report ID is required")]
        public string ReportId { get; set; }
        
        /// <summary>
        /// New status for the report (optional)
        /// </summary>
        public string Status { get; set; }
        
        /// <summary>
        /// New priority for the report (optional)
        /// </summary>
        public string Priority { get; set; }
        
        /// <summary>
        /// Admin notes (optional)
        /// </summary>
        [StringLength(1000, ErrorMessage = "Admin notes cannot exceed 1000 characters")]
        public string AdminNotes { get; set; }
    }
}
