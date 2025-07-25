using System;
using System.Collections.Generic;
using Common.Models;

namespace Common.Requests
{
    /// <summary>
    /// Request model for starting a unified review session
    /// Supports both daily priority-based sessions and note-specific sessions
    /// </summary>
    public class StartUnifiedSessionRequest
    {
        public string UserId { get; set; } = string.Empty;
        public int? MaxAtoms { get; set; }
        public string SessionType { get; set; } = "unified";
        public int? TimeLimitMinutes { get; set; }
        public bool? ShuffleOrder { get; set; }
        public bool? ShowHints { get; set; }
        public UnifiedSessionSettings? Settings { get; set; }

        /// <summary>
        /// Optional: For note-specific sessions, specify the note ID to review
        /// When provided, creates a session with ALL atoms from this note
        /// When omitted, creates a daily priority-based session
        /// </summary>
        public string? NoteId { get; set; }

        /// <summary>
        /// Optional: For restarting existing sessions, specify the session ID to restart
        /// When provided with NoteId, restarts the note-specific session
        /// </summary>
        public string? RestartSessionId { get; set; }
    }

    /// <summary>
    /// Request model for getting the next question in a unified session
    /// </summary>
    public class GetUnifiedQuestionRequest
    {
        public string SessionId { get; set; } = string.Empty;
        public string AtomId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public int? PreferredLevel { get; set; }
        public bool? AvoidRepetition { get; set; } = true;
    }

    /// <summary>
    /// Request model for submitting unified responses
    /// Note: This extends the UnifiedSubmissionRequest from Services namespace
    /// with additional fields for API requests
    /// </summary>
    public class SubmitUnifiedResponseRequest
    {
        public string SessionId { get; set; } = string.Empty;
        public string AtomId { get; set; } = string.Empty;
        public string UserAnswer { get; set; } = string.Empty;
        public int ReviewLevel { get; set; }
        public string QuestionType { get; set; } = string.Empty;
        public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
        public int ResponseTimeMs { get; set; }
        public bool UsedHint { get; set; }
        public double? ConfidenceLevel { get; set; }
        public string Notes { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request model for ending a unified review session
    /// </summary>
    public class EndUnifiedSessionRequest
    {
        public string SessionId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string EndReason { get; set; } = "completed"; // completed, timeout, user_ended
        public int TotalTimeMs { get; set; }
        public int AtomsCompleted { get; set; }
        public double? OverallSatisfaction { get; set; }
        public string Feedback { get; set; } = string.Empty;
    }

    /// <summary>
    /// Request model for getting unified session progress
    /// </summary>
    public class GetUnifiedSessionProgressRequest
    {
        public string SessionId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public bool IncludeDetailedStats { get; set; } = false;
    }

    /// <summary>
    /// Request model for submitting an answer in a unified session (from UnifiedReviewModels)
    /// </summary>
    public class SubmitUnifiedAnswerRequest
    {
        public string UserId { get; set; }
        public string SessionId { get; set; }
        public string AtomId { get; set; }
        public int Level { get; set; }
        public string UserAnswer { get; set; }
        public int ResponseTimeMs { get; set; }
        public Dictionary<string, object> AdditionalData { get; set; } = new Dictionary<string, object>();
    }



}
