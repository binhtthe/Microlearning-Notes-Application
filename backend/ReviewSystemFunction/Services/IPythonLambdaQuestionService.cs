using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service interface for calling Python Lambda functions for question generation
    /// Handles communication with Level1, Level2, and Level3 question generation functions
    /// </summary>
    public interface IPythonLambdaQuestionService
    {
        /// <summary>
        /// Generate a Level 1 question using the Python Lambda function
        /// </summary>
        /// <param name="request">Level 1 question generation request</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Generated Level 1 question data</returns>
        Task<PythonLambdaQuestionResponse> GenerateLevel1QuestionAsync(Level1QuestionRequest request, ILambdaContext context);

        /// <summary>
        /// Generate a Level 2 question using the Python Lambda function
        /// </summary>
        /// <param name="request">Level 2 question generation request</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Generated Level 2 question data</returns>
        Task<PythonLambdaQuestionResponse> GenerateLevel2QuestionAsync(Level2QuestionRequest request, ILambdaContext context);

        /// <summary>
        /// Generate a Level 3 question using the Python Lambda function
        /// </summary>
        /// <param name="request">Level 3 question generation request</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Generated Level 3 question data</returns>
        Task<PythonLambdaQuestionResponse> GenerateLevel3QuestionAsync(Level3QuestionRequest request, ILambdaContext context);
    }

    /// <summary>
    /// Request model for Level 1 question generation
    /// </summary>
    public class Level1QuestionRequest
    {
        public string AtomId { get; set; }
        public string Content { get; set; }
        public int Level { get; set; } = 1;
        public string[] PreferredQuestionTypes { get; set; }
        public string LastQuestionType { get; set; }
        public bool AvoidRepetition { get; set; } = true;
    }

    /// <summary>
    /// Request model for Level 2 question generation
    /// </summary>
    public class Level2QuestionRequest
    {
        public string AtomId { get; set; }
        public string NoteParagraph { get; set; }
        public string LastQuestionStyle { get; set; }
    }

    /// <summary>
    /// Request model for Level 3 question generation
    /// </summary>
    public class Level3QuestionRequest
    {
        public string AtomContent { get; set; }
        public string Context { get; set; }
        public string QuestionType { get; set; } = "application";
        public string DifficultyLevel { get; set; } = "intermediate";
        public string IndustryFocus { get; set; } = "general";
        public bool IncludeRealWorld { get; set; } = true;
        public bool MultiStep { get; set; } = false;
    }

    /// <summary>
    /// Response model from Python Lambda functions
    /// </summary>
    public class PythonLambdaQuestionResponse
    {
        public bool Success { get; set; }
        public string ErrorMessage { get; set; }
        public object QuestionData { get; set; }
        public string QuestionType { get; set; }
        public string CorrectAnswer { get; set; }
        public string QuestionText { get; set; }
        public string QuestionId { get; set; }
    }
}
