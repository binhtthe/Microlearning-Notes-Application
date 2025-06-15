using Amazon.Lambda.Core;
using Common.Responses;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// Service interface for evaluating Level 2 (Essay) responses
    /// Based on Level2Idea: NLP-based evaluation using Python AI
    /// </summary>
    public interface ILevel2EvaluationService
    {
        /// <summary>
        /// Evaluate a Level 2 essay response using NLP analysis
        /// </summary>
        Task<Level2EvaluationResult> EvaluateLevel2ResponseAsync(
            Level2QuestionResponse question,
            string userAnswer,
            ILambdaContext context);

        /// <summary>
        /// Call Python Lambda function for NLP-based evaluation
        /// </summary>
        Task<Level2EvaluationResult> CallLevel2EvaluationApiAsync(
            string userAnswer,
            string noteParagraph,
            List<string> keyConcepts,
            ILambdaContext context);
    }

    /// <summary>
    /// Level 2 evaluation result with NLP analysis
    /// </summary>
    public class Level2EvaluationResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; } // Percentage score (0-100)
        public Level2EvaluationLevel EvaluationLevel { get; set; }
        public string Feedback { get; set; }
        public string Explanation { get; set; }
        public string NextAction { get; set; }
        public bool ShouldRetry { get; set; }
        public bool ShouldProgress { get; set; }
        public bool ShouldUnlockLevel3 { get; set; }

        // NLP analysis
        public double SemanticSimilarity { get; set; } // 0.0-1.0
        public double ConceptCoverage { get; set; } // 0.0-1.0
        public List<string> IdentifiedConcepts { get; set; } = new();
        public List<string> MissingConcepts { get; set; } = new();
        public string DetailedFeedback { get; set; }

        // Scheduling
        public int ReviewIntervalDays { get; set; }
        public string ReviewIntervalDescription { get; set; }
    }
}
