using Amazon.Lambda.Core;
using Common.Models;
using System.Threading.Tasks;
using System.Collections.Generic;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Interface for Level 3 evaluation service
    /// Uses the same evaluation levels as Level 1 and Level 2 for consistency
    /// </summary>
    public interface ILevel3EvaluationService
    {
        /// <summary>
        /// Evaluate a Level 3 response using AI and rubric-based assessment
        /// </summary>
        Task<Level3EvaluationResult> EvaluateLevel3ResponseAsync(
            Level3QuestionData question,
            string userResponse,
            ILambdaContext context);

        /// <summary>
        /// Calculate Level 3 score based on evaluation criteria
        /// </summary>
        int CalculateLevel3Score(List<CriterionScore> criterionScores);

        /// <summary>
        /// Generate detailed feedback for Level 3 response
        /// </summary>
        string GenerateLevel3Feedback(int score, string evaluationLevel, string questionType);

        /// <summary>
        /// Determine if the response meets Level 3 mastery requirements
        /// </summary>
        bool DetermineLevel3Mastery(Level3EvaluationResult evaluation);
    }

}
