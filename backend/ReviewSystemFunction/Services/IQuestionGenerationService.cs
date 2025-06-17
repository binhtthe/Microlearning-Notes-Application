using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for generating dynamic questions for different review levels
    /// </summary>
    public interface IQuestionGenerationService
    {
        /// <summary>
        /// Generate a Level 1 (Recognition) question for an atom
        /// </summary>
        /// <param name="atomId">The atom ID</param>
        /// <param name="atomContent">The atom content to generate question from</param>
        /// <param name="lastQuestionType">The last question type used (to ensure variety)</param>
        /// <param name="preferredQuestionTypes">User's preferred question types</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Generated Level 1 question data</returns>
        Task<GeneratedQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredQuestionTypes,
            ILambdaContext context);

        /// <summary>
        /// Generate a Level 2 (Expression) question for an atom
        /// </summary>
        /// <param name="atomId">The atom ID</param>
        /// <param name="atomContent">The atom content</param>
        /// <param name="noteContent">The original note content for richer context</param>
        /// <param name="lastQuestionType">The last question type used</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Generated Level 2 question data</returns>
        Task<GeneratedQuestionData> GenerateLevel2QuestionAsync(
            string atomId, 
            string atomContent, 
            string noteContent, 
            string lastQuestionType,
            ILambdaContext context);

        /// <summary>
        /// Generate a Level 3 (Application) question for an atom
        /// </summary>
        /// <param name="atomId">The atom ID</param>
        /// <param name="atomContent">The atom content</param>
        /// <param name="noteContent">The original note content for scenarios</param>
        /// <param name="lastQuestionType">The last question type used</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Generated Level 3 question data</returns>
        Task<GeneratedQuestionData> GenerateLevel3QuestionAsync(
            string atomId, 
            string atomContent, 
            string noteContent, 
            string lastQuestionType,
            ILambdaContext context);
    }

    /// <summary>
    /// Data structure for generated questions
    /// </summary>
    public class GeneratedQuestionData
    {
        public string AtomId { get; set; }
        public int Level { get; set; }
        public string QuestionType { get; set; }
        public string Text { get; set; }
        public string CorrectAnswer { get; set; }
        public List<string> Options { get; set; } = new();
        public string Hint { get; set; }
        public string Guidance { get; set; }
        public List<QuestionPair> Pairs { get; set; } = new();
        public string Front { get; set; }  // For flashcards
        public string Back { get; set; }   // For flashcards
    }

    /// <summary>
    /// Data structure for matching question pairs
    /// </summary>
    public class QuestionPair
    {
        public string Term { get; set; }
        public string Description { get; set; }
    }

    /// <summary>
    /// Question types supported by the generation service
    /// </summary>
    public static class QuestionTypes
    {
        public const string MultipleChoice = "multiple_choice";
        public const string TrueFalse = "true_false";
        public const string FillInBlank = "fill_in_blank";
        public const string Flashcard = "flashcard";
        public const string Matching = "matching";
        public const string OpenEnded = "open_ended";
        public const string Code = "code";
        public const string Scenario = "scenario";
    }
}
