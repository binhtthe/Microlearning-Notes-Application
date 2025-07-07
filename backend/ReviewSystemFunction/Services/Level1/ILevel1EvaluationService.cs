using Amazon.Lambda.Core;
using Common.Responses;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    //tesst
    /// <summary>
    /// Service interface for evaluating Level 1 (Basic Recognition) responses
    /// Based on Level1Idea: Simple evaluation for recognition questions
    /// </summary>
    public interface ILevel1EvaluationService
    {
        /// <summary>
        /// Evaluate a Level 1 response
        /// </summary>
        Task<Level1EvaluationResult> EvaluateLevel1ResponseAsync(
            LevelQuestionData question,
            string userAnswer,
            ILambdaContext context);

        /// <summary>
        /// Calculate Level 1 score based on correctness
        /// </summary>
        int CalculateLevel1Score(bool isCorrect);

        /// <summary>
        /// Generate feedback for Level 1 response
        /// </summary>
        string GenerateLevel1Feedback(
            bool isCorrect,
            string correctAnswer,
            string questionType);

        /// <summary>
        /// Determine next action for Level 1 review
        /// </summary>
        string DetermineLevel1NextAction(
            bool isCorrect,
            int attemptCount,
            int correctCount);
    }

    /// <summary>
    /// Level 1 evaluation result
    /// </summary>
    public class Level1EvaluationResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; }
        public string Feedback { get; set; }
        public string Explanation { get; set; }
        public string CorrectAnswer { get; set; }
        public string NextAction { get; set; }
        public bool ShouldRetry { get; set; }
        public bool ShouldProgress { get; set; }
    }
}
