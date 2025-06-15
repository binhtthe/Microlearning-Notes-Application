using Amazon.Lambda.Core;
using Common.Responses;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// Implementation of Level 2 (Essay) evaluation service
    /// Based on Level2Idea: NLP-based evaluation using Python AI
    /// </summary>
    public class Level2EvaluationService : ILevel2EvaluationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level2EvaluationApiUrl;

        public Level2EvaluationService()
        {
            _httpClient = new HttpClient();
            _httpClient.Timeout = TimeSpan.FromSeconds(30);

            // Get the Python Lambda HTTP API URL from environment variable
            _level2EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL2_EVALUATION_API_URL")
                ?? "https://your-level2-evaluation-api-url.execute-api.region.amazonaws.com/evaluate-level2-response";
        }

        public async Task<Level2EvaluationResult> EvaluateLevel2ResponseAsync(
            Level2QuestionResponse question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Evaluating essay response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[Level2] User answer length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Call Python Lambda function for NLP evaluation
                var result = await CallLevel2EvaluationApiAsync(
                    userAnswer,
                    question.NoteParagraph,
                    question.KeyConcepts,
                    context);

                context.Logger.LogInformation($"[Level2] NLP evaluation result - Score: {result.Score}%, Level: {result.EvaluationLevel}");
                return result;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error evaluating response: {ex.Message}");

                // Return safe fallback evaluation
                return new Level2EvaluationResult
                {
                    IsCorrect = false,
                    Score = 0,
                    EvaluationLevel = Level2EvaluationLevel.Inadequate,
                    Feedback = "Unable to evaluate response. Please try again.",
                    DetailedFeedback = "Technical error occurred during evaluation. Please retry your submission.",
                    NextAction = "retry",
                    ShouldRetry = true,
                    ReviewIntervalDays = 1,
                    ReviewIntervalDescription = "1 day"
                };
            }
        }

        public async Task<Level2EvaluationResult> CallLevel2EvaluationApiAsync(
            string userAnswer,
            string noteParagraph,
            List<string> keyConcepts,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Calling Python Lambda for NLP evaluation");

                // Prepare request payload
                var requestPayload = new
                {
                    user_answer = userAnswer,
                    note_paragraph = noteParagraph,
                    key_concepts = keyConcepts
                };

                var jsonPayload = JsonConvert.SerializeObject(requestPayload);
                var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                // Call Python Lambda function
                var response = await _httpClient.PostAsync(_level2EvaluationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[Level2] Python API error: {response.StatusCode} - {responseContent}");
                    return CreateFallbackEvaluation();
                }

                // Parse response
                var pythonResult = JsonConvert.DeserializeObject<dynamic>(responseContent);

                return new Level2EvaluationResult
                {
                    IsCorrect = pythonResult.is_correct,
                    Score = pythonResult.score,
                    EvaluationLevel = ParseEvaluationLevel(pythonResult.evaluation_level?.ToString()),
                    Feedback = pythonResult.detailed_feedback,
                    NextAction = pythonResult.next_action,
                    ShouldRetry = !pythonResult.is_correct,
                    ShouldProgress = pythonResult.is_correct,
                    ShouldUnlockLevel3 = pythonResult.should_unlock_level3,
                    SemanticSimilarity = pythonResult.semantic_similarity,
                    ConceptCoverage = pythonResult.concept_coverage,
                    IdentifiedConcepts = pythonResult.identified_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    MissingConcepts = pythonResult.missing_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    DetailedFeedback = pythonResult.detailed_feedback,
                    ReviewIntervalDays = pythonResult.review_interval_days,
                    ReviewIntervalDescription = GetReviewIntervalDescription(pythonResult.review_interval_days)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error calling Python API: {ex.Message}");
                return CreateFallbackEvaluation();
            }
        }

        // Helper methods
        private Level2EvaluationResult CreateFallbackEvaluation()
        {
            return new Level2EvaluationResult
            {
                IsCorrect = false,
                Score = 0,
                EvaluationLevel = Level2EvaluationLevel.Inadequate,
                Feedback = "Unable to evaluate response using AI. Please try again.",
                DetailedFeedback = "Technical error occurred during NLP evaluation. Please retry your submission.",
                NextAction = "retry",
                ShouldRetry = true,
                ShouldProgress = false,
                ShouldUnlockLevel3 = false,
                SemanticSimilarity = 0.0,
                ConceptCoverage = 0.0,
                IdentifiedConcepts = new List<string>(),
                MissingConcepts = new List<string>(),
                ReviewIntervalDays = 1,
                ReviewIntervalDescription = "1 day"
            };
        }

        private Level2EvaluationLevel ParseEvaluationLevel(string level)
        {
            return level?.ToLower() switch
            {
                "excellent" => Level2EvaluationLevel.Excellent,
                "good" => Level2EvaluationLevel.Good,
                "needsimprovement" => Level2EvaluationLevel.NeedsImprovement,
                "inadequate" => Level2EvaluationLevel.Inadequate,
                _ => Level2EvaluationLevel.Inadequate
            };
        }

        private string GetReviewIntervalDescription(int days)
        {
            return days switch
            {
                0 => "12 hours",
                1 => "1 day",
                2 => "2 days",
                >= 3 and <= 7 => $"{days} days",
                _ => "1 week"
            };
        }
    }
}
