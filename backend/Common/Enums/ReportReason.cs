namespace Common.Enums
{
    /// <summary>
    /// Enum representing different reasons for reporting issues in the unified review system
    /// Focused on AI question creation and AI evaluation issues
    /// </summary>
    public enum ReportReason
    {
        /// <summary>
        /// AI generated question is unclear, ambiguous, or poorly worded
        /// </summary>
        QuestionUnclear = 1,
        
        /// <summary>
        /// AI generated question has incorrect or misleading information
        /// </summary>
        QuestionIncorrect = 2,
        
        /// <summary>
        /// AI generated question is too difficult for the atom content level
        /// </summary>
        QuestionTooHard = 3,
        
        /// <summary>
        /// AI generated question is too easy for the atom content level
        /// </summary>
        QuestionTooEasy = 4,
        
        /// <summary>
        /// AI generated question doesn't match the atom content or is irrelevant
        /// </summary>
        QuestionIrrelevant = 5,
        
        /// <summary>
        /// AI evaluation of user answer is incorrect or unfair
        /// </summary>
        EvaluationIncorrect = 6,
        
        /// <summary>
        /// AI evaluation feedback is unhelpful or confusing
        /// </summary>
        EvaluationUnhelpful = 7,
        
        /// <summary>
        /// AI evaluation is too strict or harsh
        /// </summary>
        EvaluationTooStrict = 8,
        
        /// <summary>
        /// AI evaluation is too lenient or accepting
        /// </summary>
        EvaluationTooLenient = 9,
        
        /// <summary>
        /// Technical issue with question generation or display
        /// </summary>
        TechnicalIssue = 10,
        
        /// <summary>
        /// Content contains inappropriate or offensive material
        /// </summary>
        InappropriateContent = 11,
        
        /// <summary>
        /// Other issue not covered by the above categories
        /// </summary>
        Other = 12
    }
    
    /// <summary>
    /// Extension methods for ReportReason enum
    /// </summary>
    public static class ReportReasonExtensions
    {
        /// <summary>
        /// Get user-friendly display name for the report reason
        /// </summary>
        public static string GetDisplayName(this ReportReason reason)
        {
            return reason switch
            {
                ReportReason.QuestionUnclear => "Question is unclear or ambiguous",
                ReportReason.QuestionIncorrect => "Question contains incorrect information",
                ReportReason.QuestionTooHard => "Question is too difficult",
                ReportReason.QuestionTooEasy => "Question is too easy",
                ReportReason.QuestionIrrelevant => "Question doesn't match the content",
                ReportReason.EvaluationIncorrect => "AI evaluation is incorrect",
                ReportReason.EvaluationUnhelpful => "AI feedback is unhelpful",
                ReportReason.EvaluationTooStrict => "AI evaluation is too strict",
                ReportReason.EvaluationTooLenient => "AI evaluation is too lenient",
                ReportReason.TechnicalIssue => "Technical issue",
                ReportReason.InappropriateContent => "Inappropriate content",
                ReportReason.Other => "Other issue",
                _ => reason.ToString()
            };
        }
        
        /// <summary>
        /// Get category for the report reason (Question or Evaluation)
        /// </summary>
        public static string GetCategory(this ReportReason reason)
        {
            return reason switch
            {
                ReportReason.QuestionUnclear or 
                ReportReason.QuestionIncorrect or 
                ReportReason.QuestionTooHard or 
                ReportReason.QuestionTooEasy or 
                ReportReason.QuestionIrrelevant => "Question Issue",
                
                ReportReason.EvaluationIncorrect or 
                ReportReason.EvaluationUnhelpful or 
                ReportReason.EvaluationTooStrict or 
                ReportReason.EvaluationTooLenient => "Evaluation Issue",
                
                ReportReason.TechnicalIssue => "Technical Issue",
                ReportReason.InappropriateContent => "Content Issue",
                ReportReason.Other => "Other",
                _ => "Unknown"
            };
        }
    }
}
