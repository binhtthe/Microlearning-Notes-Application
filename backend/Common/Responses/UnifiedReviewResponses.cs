using System.Collections.Generic;
using Common.Models;

namespace Common.Responses
{
    /// <summary>
    /// Response model for unified session operations (from UnifiedReviewModels)
    /// Enhanced to include complete atom progression data for segmented progress bar
    /// </summary>
    public class UnifiedSessionResponse
    {
        public string SessionId { get; set; }
        public string Status { get; set; }
        public UnifiedAtomProgress CurrentAtom { get; set; }
        public UnifiedQuestionData CurrentQuestion { get; set; }
        public UnifiedSessionMetrics Metrics { get; set; }
        public bool IsSessionComplete { get; set; }
        public string NextAction { get; set; } // next_question, next_atom, session_complete
        public List<string> Messages { get; set; } = new List<string>();

        /// <summary>
        /// Complete list of all atoms in the session with their progression status
        /// Enables accurate segmented progress bar display
        /// </summary>
        public List<UnifiedAtomProgress> AllAtoms { get; set; } = new List<UnifiedAtomProgress>();

        /// <summary>
        /// Current atom index in the AllAtoms list (zero-based)
        /// </summary>
        public int CurrentAtomIndex { get; set; } = 0;

        /// <summary>
        /// Type of review session: "daily" for priority-based daily reviews, "note-specific" for single-note reviews
        /// </summary>
        public string SessionType { get; set; } = "daily";

        /// <summary>
        /// For note-specific sessions, the ID of the note being reviewed
        /// </summary>
        public string NoteId { get; set; }
    }

    /// <summary>
    /// Response for atom selection preview operations
    /// </summary>
    public class UnifiedAtomSelectionResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public UnifiedAtomSelectionPreview Preview { get; set; }
        public UnifiedAtomSelectionStats Stats { get; set; }
    }

    /// <summary>
    /// Response for priority calculation operations
    /// </summary>
    public class UnifiedPriorityResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public Dictionary<string, double> AtomPriorities { get; set; } = new Dictionary<string, double>();
        public UnifiedPrioritySettings Settings { get; set; }
    }

    /// <summary>
    /// Response for unified question generation
    /// </summary>
    public class UnifiedQuestionResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public UnifiedQuestionData Question { get; set; }
        public string QuestionType { get; set; }
        public int Level { get; set; }
    }

    /// <summary>
    /// Response for unified answer evaluation
    /// </summary>
    public class UnifiedEvaluationResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public UnifiedEvaluationResult Evaluation { get; set; }
        public string NextAction { get; set; } // continue, retry, next_level, complete
    }
}
