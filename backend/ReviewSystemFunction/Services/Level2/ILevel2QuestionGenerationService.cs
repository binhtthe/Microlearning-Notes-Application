using Amazon.Lambda.Core;
using Common.Responses;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// Service interface for generating Level 2 (Essay) questions
    /// Based on Level2Idea: Essay questions generated from note paragraphs using Python AI
    /// </summary>
    public interface ILevel2QuestionGenerationService
    {
        /// <summary>
        /// Generate a Level 2 essay question from note paragraph
        /// </summary>
        Task<Level2QuestionResponse> GenerateLevel2QuestionAsync(
            string atomId,
            string noteParagraph,
            Level2QuestionPreferences preferences,
            ILambdaContext context);

        /// <summary>
        /// Get note paragraph content for an atom (from the source note)
        /// </summary>
        Task<string> GetNoteParagraphForAtomAsync(string atomId, ILambdaContext context);

        /// <summary>
        /// Call Python Lambda function for Level 2 question generation
        /// </summary>
        Task<Level2QuestionResponse> CallLevel2QuestionGenerationApiAsync(
            string atomId,
            string noteParagraph,
            string lastQuestionStyle,
            ILambdaContext context);
    }

    /// <summary>
    /// Level 2 question preferences
    /// </summary>
    public class Level2QuestionPreferences
    {
        public bool ShowHints { get; set; } = true;
        public string LastQuestionStyle { get; set; } // To avoid repetition
        public bool AvoidRepetition { get; set; } = true;
        public int MaxCharacters { get; set; } = 1000;
        public int MinWords { get; set; } = 50;
    }
}
