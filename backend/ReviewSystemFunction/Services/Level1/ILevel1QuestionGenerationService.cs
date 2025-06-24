using Amazon.Lambda.Core;
using Common.Responses;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    /// <summary>
    /// Service interface for generating Level 1 (Basic Recognition) questions
    /// Based on Level1Idea: Generate from atom content, 5 question types, avoid repetition
    /// </summary>
    public interface ILevel1QuestionGenerationService
    {
        /// <summary>
        /// Generate a Level 1 question from atom content
        /// </summary>
        Task<LevelQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            Level1QuestionPreferences preferences,
            ILambdaContext context);

        /// <summary>
        /// Get available Level 1 question types
        /// </summary>
        List<string> GetAvailableLevel1QuestionTypes();

        /// <summary>
        /// Select question type avoiding repetition
        /// </summary>
        string SelectLevel1QuestionType(
            List<string> availableTypes,
            string lastQuestionType,
            List<string> preferredTypes,
            List<string> disabledTypes);

        /// <summary>
        /// Extract keywords from atom content for question generation
        /// </summary>
        List<string> ExtractKeywordsFromAtom(string atomContent);

        /// <summary>
        /// Generate distractors for multiple choice questions
        /// </summary>
        List<string> GenerateDistractors(
            string correctAnswer,
            string atomContent,
            int count);
    }



    /// <summary>
    /// Level 1 question preferences
    /// </summary>
    public class Level1QuestionPreferences
    {
        public List<string> PreferredQuestionTypes { get; set; } = new List<string>();
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public string LastQuestionType { get; set; }
        public List<string> PreviousQuestionTypes { get; set; } = new List<string>(); // For session-specific repetition avoidance
        public bool ShowHints { get; set; } = true;
        public bool AvoidRepetition { get; set; } = true;
        public int MaxOptionsForMultipleChoice { get; set; } = 4;
    }
}
