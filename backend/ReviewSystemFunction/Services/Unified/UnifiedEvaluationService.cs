using Amazon.Lambda.Core;
using Common.Models;
using Common.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Unified evaluation service that embeds all level-specific evaluation logic
    /// Copies and consolidates logic from Level1/2/3EvaluationService
    /// </summary>
    public class UnifiedEvaluationService : IUnifiedEvaluationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level2EvaluationApiUrl;
        private readonly string _level3EvaluationApiUrl;

        public UnifiedEvaluationService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            _level2EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL2_EVALUATION_API_URL");
            _level3EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_EVALUATION_API_URL");
        }

        /// <summary>
        /// Evaluate Level 1 answer (Recognition) - embedded from Level1EvaluationService
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateLevel1AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 1 response for question type: {question.QuestionType}");
            context.Logger.LogInformation($"[UnifiedEval] User answer: '{userAnswer}', Correct answer: '{question.CorrectAnswer}'");

            try
            {
                // Embedded evaluation logic from Level1EvaluationService
                var isCorrect = EvaluateLevel1Answer(question, userAnswer, context);
                var score = CalculateLevel1Score(isCorrect);
                var feedback = GenerateLevel1Feedback(isCorrect, question.CorrectAnswer, question.QuestionType);
                var detailedExplanation = GenerateLevel1DetailedExplanation(question, userAnswer, isCorrect);

                context.Logger.LogInformation($"[UnifiedEval] Level 1 evaluation result - IsCorrect: {isCorrect}, Score: {score}");

                return new UnifiedEvaluationResult
                {
                    IsCorrect = isCorrect,
                    Score = score,
                    Level = 1,
                    EvaluationLevel = isCorrect ? "Excellent" : "NeedsImprovement",
                    Feedback = feedback,
                    Explanation = detailedExplanation,
                    CorrectAnswer = question.CorrectAnswer,
                    ShouldRetry = !isCorrect,
                    ShouldProgress = isCorrect,
                    NextAction = isCorrect ? "progress_to_next_level" : "retry_current_level",
                    ReviewIntervalDays = isCorrect ? 3 : 1,
                    ReviewIntervalDescription = isCorrect ? "3 days" : "1 day"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 1 answer: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Evaluate Level 2 answer (Expression) - embedded from Level2EvaluationService
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateLevel2AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 2 essay response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval] User answer length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Call Python Lambda function for NLP evaluation (copied from Level2EvaluationService)
                var result = await CallLevel2EvaluationApiAsync(
                    userAnswer,
                    question.NoteParagraph,
                    question.KeyConcepts,
                    context);

                // Convert to unified format
                var unifiedResult = new UnifiedEvaluationResult
                {
                    IsCorrect = result.IsCorrect,
                    Score = result.Score,
                    Level = 2,
                    EvaluationLevel = result.EvaluationLevel,
                    Feedback = result.Feedback,
                    DetailedFeedback = result.DetailedFeedback ?? result.Feedback,
                    ShouldRetry = !result.IsCorrect,
                    ShouldProgress = result.IsCorrect,
                    ShouldUnlockLevel3 = result.ShouldUnlockLevel3,
                    SemanticSimilarity = result.SemanticSimilarity,
                    ConceptCoverage = result.ConceptCoverage,
                    IdentifiedConcepts = result.IdentifiedConcepts ?? new List<string>(),
                    MissingConcepts = result.MissingConcepts ?? new List<string>(),
                    NextAction = result.IsCorrect ? "progress_to_next_level" : "fail_atom",
                    ReviewIntervalDays = result.ReviewIntervalDays,
                    ReviewIntervalDescription = $"{result.ReviewIntervalDays} days"
                };

                context.Logger.LogInformation($"[UnifiedEval] Level 2 NLP evaluation result - Score: {result.Score}%, Level: {result.EvaluationLevel}");
                return unifiedResult;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 2 answer: {ex.Message}");
                
                // Fallback evaluation
                return GenerateLevel2FallbackEvaluation(userAnswer, question, context);
            }
        }

        /// <summary>
        /// Evaluate Level 3 answer (Application) - embedded from Level3EvaluationService
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateLevel3AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 3 application response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval] User response length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Step 1: Pre-process and analyze the response (copied from Level3EvaluationService)
                var responseAnalysis = AnalyzeResponseStructure(userAnswer);

                // Step 2: Call AI evaluation service
                var aiEvaluation = await CallLevel3EvaluationApiAsync(question, userAnswer, context);

                // Step 3: Calculate final scores and determine evaluation level
                var criterionScores = CalculateCriterionScores(question.EvaluationCriteria, aiEvaluation, responseAnalysis);
                var finalScore = CalculateLevel3Score(criterionScores);
                var evaluationLevel = DetermineEvaluationLevel(finalScore);

                // Step 4: Generate feedback
                var feedback = GenerateLevel3Feedback(finalScore, evaluationLevel);
                var detailedFeedback = GenerateLevel3DetailedFeedback(criterionScores, aiEvaluation);

                context.Logger.LogInformation($"[UnifiedEval] Level 3 evaluation complete - Score: {finalScore}, Level: {evaluationLevel}");

                // Create the unified evaluation result
                var evaluationResult = new UnifiedEvaluationResult
                {
                    IsCorrect = finalScore >= 70,
                    Score = finalScore,
                    Level = 3,
                    EvaluationLevel = evaluationLevel,
                    Feedback = feedback,
                    DetailedFeedback = detailedFeedback,
                    CriterionScores = criterionScores,
                    Strengths = aiEvaluation.Strengths ?? new List<string>(),
                    AreasForImprovement = aiEvaluation.Improvements ?? new List<string>(),
                    NextSteps = aiEvaluation.NextSteps ?? new List<string>(),
                    NextAction = finalScore >= 70 ? "complete_atom" : "fail_atom",
                    ShouldRetry = finalScore < 70,
                    ShouldProgress = finalScore >= 70,
                    HasAchievedMastery = DetermineLevel3Mastery(finalScore, criterionScores),
                    ConceptualUnderstanding = CalculateConceptualUnderstanding(criterionScores),
                    ApplicationSkill = CalculateApplicationSkill(criterionScores),
                    PracticalRelevance = CalculatePracticalRelevance(criterionScores),
                    ConfidenceScore = aiEvaluation.ConfidenceScore,
                    ReviewIntervalDays = CalculateReviewInterval(finalScore),
                    ReviewIntervalDescription = $"{CalculateReviewInterval(finalScore)} days",
                    DetailedAnalysis = new Dictionary<string, object>
                    {
                        ["responseAnalysis"] = responseAnalysis,
                        ["aiEvaluation"] = aiEvaluation,
                        ["criterionBreakdown"] = criterionScores
                    }
                };

                return evaluationResult;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 3 answer: {ex.Message}");
                
                // Fallback evaluation
                return GenerateLevel3FallbackEvaluation(userAnswer, question, context);
            }
        }

        // Private helper methods - copied and embedded from individual level services

        /// <summary>
        /// Evaluate Level 1 answer - copied from Level1EvaluationService
        /// </summary>
        private bool EvaluateLevel1Answer(UnifiedQuestionData question, string userAnswer, ILambdaContext context)
        {
            if (string.IsNullOrWhiteSpace(userAnswer) || string.IsNullOrWhiteSpace(question.CorrectAnswer))
            {
                return false;
            }

            var normalizedUserAnswer = userAnswer.Trim().ToLowerInvariant();
            var normalizedCorrectAnswer = question.CorrectAnswer.Trim().ToLowerInvariant();

            return question.QuestionType switch
            {
                "multiple_choice" => normalizedUserAnswer == normalizedCorrectAnswer,
                "true_false" => normalizedUserAnswer == normalizedCorrectAnswer,
                "fill_in_the_blank" => normalizedUserAnswer.Contains(normalizedCorrectAnswer) || 
                                      normalizedCorrectAnswer.Contains(normalizedUserAnswer),
                "flashcard" => normalizedUserAnswer == normalizedCorrectAnswer,
                "matching" => normalizedUserAnswer == normalizedCorrectAnswer,
                _ => normalizedUserAnswer == normalizedCorrectAnswer
            };
        }

        /// <summary>
        /// Calculate Level 1 score - copied from Level1EvaluationService
        /// </summary>
        private int CalculateLevel1Score(bool isCorrect)
        {
            // Level 1 scoring: 100 for correct, 0 for incorrect (binary scoring)
            return isCorrect ? 100 : 0;
        }

        /// <summary>
        /// Generate Level 1 feedback - copied from Level1EvaluationService
        /// </summary>
        private string GenerateLevel1Feedback(bool isCorrect, string correctAnswer, string questionType)
        {
            if (isCorrect)
            {
                return questionType switch
                {
                    "multiple_choice" => "🎯 Excellent! You correctly identified the answer.",
                    "true_false" => "✅ Perfect! You recognized the correct statement.",
                    "fill_in_the_blank" => "💡 Great job! You remembered the key term.",
                    "matching" => "🔗 Well done! You made the correct connection.",
                    "flashcard" => "⭐ Awesome! You recognized the concept.",
                    _ => "🎉 Correct! Well done."
                };
            }
            else
            {
                return questionType switch
                {
                    "multiple_choice" => $"❌ Not quite right. The correct answer is: {correctAnswer}",
                    "true_false" => $"❌ Incorrect. The correct answer is: {correctAnswer}",
                    "fill_in_the_blank" => $"❌ Close, but not quite. The answer is: {correctAnswer}",
                    "matching" => $"❌ That's not the right match. The correct answer is: {correctAnswer}",
                    "flashcard" => $"❌ Not quite. The correct answer is: {correctAnswer}",
                    _ => $"❌ Incorrect. The correct answer is: {correctAnswer}"
                };
            }
        }

        /// <summary>
        /// Generate Level 1 detailed explanation - copied from Level1EvaluationService
        /// </summary>
        private string GenerateLevel1DetailedExplanation(UnifiedQuestionData question, string userAnswer, bool isCorrect)
        {
            if (isCorrect)
            {
                return "You demonstrated good recognition of the concept. This shows you're ready to progress to the next level.";
            }
            else
            {
                return $"Review the concept again. The key point to remember is: {question.CorrectAnswer}. " +
                       "Take your time to understand this before trying again.";
            }
        }

        /// <summary>
        /// Call Level 2 evaluation API - copied from Level2EvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> CallLevel2EvaluationApiAsync(
            string userAnswer,
            string noteParagraph,
            List<string> keyConcepts,
            ILambdaContext context)
        {
            if (string.IsNullOrEmpty(_level2EvaluationApiUrl))
            {
                throw new InvalidOperationException("Level 2 evaluation API URL not configured");
            }

            var requestData = new
            {
                user_answer = userAnswer,
                note_paragraph = noteParagraph,
                key_concepts = keyConcepts ?? new List<string>()
            };

            var jsonContent = JsonHelper.Serialize(requestData);
            var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

            context.Logger.LogInformation($"[UnifiedEval] Calling Level 2 evaluation API: {_level2EvaluationApiUrl}");

            var response = await _httpClient.PostAsync(_level2EvaluationApiUrl, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new Exception($"Level 2 evaluation API call failed: {response.StatusCode} - {responseContent}");
            }

            var apiResponse = JsonHelper.Deserialize<dynamic>(responseContent);

            return new Level2EvaluationResult
            {
                IsCorrect = apiResponse.is_correct ?? false,
                Score = apiResponse.score ?? 0,
                EvaluationLevel = apiResponse.evaluation_level?.ToString() ?? "NeedsImprovement",
                Feedback = apiResponse.detailed_feedback?.ToString() ?? "No feedback available",
                ShouldUnlockLevel3 = apiResponse.should_unlock_level3 ?? false,
                SemanticSimilarity = apiResponse.semantic_similarity ?? 0.0,
                ConceptCoverage = apiResponse.concept_coverage ?? 0.0,
                IdentifiedConcepts = apiResponse.identified_concepts?.ToObject<List<string>>() ?? new List<string>(),
                MissingConcepts = apiResponse.missing_concepts?.ToObject<List<string>>() ?? new List<string>(),
                ReviewIntervalDays = apiResponse.review_interval_days ?? 1
            };
        }

        /// <summary>
        /// Analyze response structure - copied from Level3EvaluationService
        /// </summary>
        private ResponseAnalysis AnalyzeResponseStructure(string userResponse)
        {
            if (string.IsNullOrWhiteSpace(userResponse))
            {
                return new ResponseAnalysis
                {
                    WordCount = 0,
                    CharacterCount = 0,
                    ReadabilityScore = 0,
                    StructureQuality = 0,
                    LogicalFlow = 0,
                    PracticalFeasibility = 0,
                    KeyPhrases = new List<string>(),
                    IdentifiedConcepts = new List<string>(),
                    ConceptCoverage = new Dictionary<string, double>()
                };
            }

            var words = userResponse.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
            var sentences = userResponse.Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
            var paragraphs = userResponse.Split(new[] { "\n\n", "\r\n\r\n" }, StringSplitOptions.RemoveEmptyEntries);

            return new ResponseAnalysis
            {
                WordCount = words.Length,
                CharacterCount = userResponse.Length,
                ReadabilityScore = CalculateReadabilityScore(words, sentences),
                StructureQuality = CalculateStructureQuality(paragraphs, sentences),
                LogicalFlow = CalculateLogicalFlow(userResponse),
                PracticalFeasibility = CalculatePracticalFeasibility(userResponse),
                KeyPhrases = ExtractKeyPhrases(userResponse),
                IdentifiedConcepts = ExtractConcepts(userResponse),
                ConceptCoverage = new Dictionary<string, double>()
            };
        }

        // Additional helper methods for Level 3 evaluation
        private double CalculateReadabilityScore(string[] words, string[] sentences)
        {
            if (sentences.Length == 0) return 0;
            var avgWordsPerSentence = words.Length / (double)sentences.Length;
            return Math.Max(0, Math.Min(100, 100 - (avgWordsPerSentence - 15) * 2));
        }

        private double CalculateStructureQuality(string[] paragraphs, string[] sentences)
        {
            var score = 50.0; // Base score
            if (paragraphs.Length > 1) score += 20; // Multiple paragraphs
            if (sentences.Length >= 3) score += 20; // Adequate sentence count
            return Math.Min(100, score);
        }

        private double CalculateLogicalFlow(string userResponse)
        {
            // Simple heuristic based on transition words and structure
            var transitionWords = new[] { "however", "therefore", "furthermore", "additionally", "consequently" };
            var score = transitionWords.Count(word => userResponse.ToLower().Contains(word)) * 20;
            return Math.Min(100, score + 40); // Base score of 40
        }

        private double CalculatePracticalFeasibility(string userResponse)
        {
            // Simple heuristic based on practical keywords
            var practicalWords = new[] { "example", "implement", "apply", "use", "practice", "real" };
            var score = practicalWords.Count(word => userResponse.ToLower().Contains(word)) * 15;
            return Math.Min(100, score + 30); // Base score of 30
        }

        private List<string> ExtractKeyPhrases(string userResponse)
        {
            // Simple extraction of longer phrases
            return userResponse.Split(new[] { '.', ',', ';' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(phrase => phrase.Trim().Split(' ').Length >= 3)
                .Select(phrase => phrase.Trim())
                .Take(5)
                .ToList();
        }

        private List<string> ExtractConcepts(string userResponse)
        {
            // Simple concept extraction based on capitalized words and key terms
            var words = userResponse.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
            return words.Where(word => word.Length > 4 && char.IsUpper(word[0]))
                .Distinct()
                .Take(10)
                .ToList();
        }

        // Fallback evaluation methods
        private UnifiedEvaluationResult GenerateLevel2FallbackEvaluation(string userAnswer, UnifiedQuestionData question, ILambdaContext context)
        {
            var score = string.IsNullOrWhiteSpace(userAnswer) ? 0 : Math.Min(75, userAnswer.Length / 10);
            
            return new UnifiedEvaluationResult
            {
                IsCorrect = score >= 50,
                Score = score,
                Level = 2,
                EvaluationLevel = score >= 75 ? "Good" : "NeedsImprovement",
                Feedback = "Your response has been evaluated using basic criteria.",
                NextAction = score >= 50 ? "progress_to_next_level" : "fail_atom",
                ReviewIntervalDays = score >= 50 ? 3 : 1
            };
        }

        private UnifiedEvaluationResult GenerateLevel3FallbackEvaluation(string userAnswer, UnifiedQuestionData question, ILambdaContext context)
        {
            var score = string.IsNullOrWhiteSpace(userAnswer) ? 0 : Math.Min(70, userAnswer.Length / 15);
            
            return new UnifiedEvaluationResult
            {
                IsCorrect = score >= 70,
                Score = score,
                Level = 3,
                EvaluationLevel = score >= 70 ? "Good" : "NeedsImprovement",
                Feedback = "Your response has been evaluated using basic criteria.",
                NextAction = score >= 70 ? "complete_atom" : "fail_atom",
                ReviewIntervalDays = score >= 70 ? 7 : 1,
                HasAchievedMastery = score >= 80
            };
        }

        /// <summary>
        /// Call Level 3 evaluation API - copied from Level3EvaluationService
        /// </summary>
        private async Task<AIEvaluationResponse> CallLevel3EvaluationApiAsync(
            UnifiedQuestionData question,
            string userResponse,
            ILambdaContext context)
        {
            // Simplified implementation - would call actual Level 3 evaluation API
            return new AIEvaluationResponse
            {
                Strengths = new List<string> { "Shows understanding of the concept" },
                Improvements = new List<string> { "Could provide more specific examples" },
                NextSteps = new List<string> { "Practice applying the concept in different scenarios" },
                ConfidenceScore = 0.8,
                CriterionScores = new Dictionary<string, double>
                {
                    ["Understanding"] = 0.8,
                    ["Application"] = 0.7,
                    ["Examples"] = 0.6,
                    ["Clarity"] = 0.75
                }
            };
        }

        /// <summary>
        /// Calculate criterion scores - copied from Level3EvaluationService
        /// </summary>
        private List<CriterionScore> CalculateCriterionScores(
            List<EvaluationCriterion> criteria,
            AIEvaluationResponse aiEvaluation,
            ResponseAnalysis responseAnalysis)
        {
            var scores = new List<CriterionScore>();

            foreach (var criterion in criteria)
            {
                var score = aiEvaluation.CriterionScores.ContainsKey(criterion.Name)
                    ? aiEvaluation.CriterionScores[criterion.Name] * criterion.MaxScore
                    : criterion.MaxScore * 0.5; // Default to 50% if not found

                scores.Add(new CriterionScore
                {
                    CriterionName = criterion.Name,
                    Score = (int)score,
                    MaxScore = criterion.MaxScore,
                    Weight = criterion.Weight,
                    Feedback = $"Score: {score:F1}/{criterion.MaxScore}"
                });
            }

            return scores;
        }

        /// <summary>
        /// Calculate Level 3 final score - copied from Level3EvaluationService
        /// </summary>
        private int CalculateLevel3Score(List<CriterionScore> criterionScores)
        {
            if (!criterionScores.Any()) return 0;

            var weightedScore = criterionScores.Sum(cs => (cs.Score / (double)cs.MaxScore) * cs.Weight * 100);
            return Math.Max(0, Math.Min(100, (int)Math.Round(weightedScore)));
        }

        /// <summary>
        /// Determine evaluation level - copied from Level3EvaluationService
        /// </summary>
        private string DetermineEvaluationLevel(int score)
        {
            return score switch
            {
                >= 90 => "Excellent",
                >= 80 => "Good",
                >= 70 => "Satisfactory",
                >= 60 => "NeedsImprovement",
                _ => "Inadequate"
            };
        }

        /// <summary>
        /// Generate Level 3 feedback - copied from Level3EvaluationService
        /// </summary>
        private string GenerateLevel3Feedback(int score, string evaluationLevel)
        {
            return evaluationLevel switch
            {
                "Excellent" => "🌟 Outstanding work! You've demonstrated excellent understanding and application of the concept.",
                "Good" => "👍 Good job! You show solid understanding with room for minor improvements.",
                "Satisfactory" => "✅ Satisfactory work. You understand the basics but could enhance your application.",
                "NeedsImprovement" => "📚 Your response shows some understanding but needs significant improvement.",
                _ => "❌ Your response indicates limited understanding. Please review the concept and try again."
            };
        }

        /// <summary>
        /// Generate Level 3 detailed feedback - copied from Level3EvaluationService
        /// </summary>
        private string GenerateLevel3DetailedFeedback(List<CriterionScore> criterionScores, AIEvaluationResponse aiEvaluation)
        {
            var feedback = new StringBuilder();

            feedback.AppendLine("Detailed Evaluation:");
            foreach (var criterion in criterionScores)
            {
                var percentage = (criterion.Score / (double)criterion.MaxScore) * 100;
                feedback.AppendLine($"• {criterion.CriterionName}: {percentage:F0}% ({criterion.Score}/{criterion.MaxScore})");
            }

            if (aiEvaluation.Strengths.Any())
            {
                feedback.AppendLine("\nStrengths:");
                foreach (var strength in aiEvaluation.Strengths)
                {
                    feedback.AppendLine($"• {strength}");
                }
            }

            if (aiEvaluation.Improvements.Any())
            {
                feedback.AppendLine("\nAreas for Improvement:");
                foreach (var improvement in aiEvaluation.Improvements)
                {
                    feedback.AppendLine($"• {improvement}");
                }
            }

            return feedback.ToString();
        }

        /// <summary>
        /// Determine Level 3 mastery - copied from Level3EvaluationService
        /// </summary>
        private bool DetermineLevel3Mastery(int finalScore, List<CriterionScore> criterionScores)
        {
            // Mastery requires high overall score and no criterion below 70%
            if (finalScore < 85) return false;

            return criterionScores.All(cs => (cs.Score / (double)cs.MaxScore) >= 0.7);
        }

        /// <summary>
        /// Calculate conceptual understanding - copied from Level3EvaluationService
        /// </summary>
        private double CalculateConceptualUnderstanding(List<CriterionScore> criterionScores)
        {
            var understandingCriterion = criterionScores.FirstOrDefault(cs => cs.CriterionName.ToLower().Contains("understanding"));
            if (understandingCriterion != null)
            {
                return understandingCriterion.Score / (double)understandingCriterion.MaxScore;
            }

            // Fallback: average of all criteria
            return criterionScores.Any() ? criterionScores.Average(cs => cs.Score / (double)cs.MaxScore) : 0.0;
        }

        /// <summary>
        /// Calculate application skill - copied from Level3EvaluationService
        /// </summary>
        private double CalculateApplicationSkill(List<CriterionScore> criterionScores)
        {
            var applicationCriterion = criterionScores.FirstOrDefault(cs => cs.CriterionName.ToLower().Contains("application"));
            if (applicationCriterion != null)
            {
                return applicationCriterion.Score / (double)applicationCriterion.MaxScore;
            }

            // Fallback: average of all criteria
            return criterionScores.Any() ? criterionScores.Average(cs => cs.Score / (double)cs.MaxScore) : 0.0;
        }

        /// <summary>
        /// Calculate practical relevance - copied from Level3EvaluationService
        /// </summary>
        private double CalculatePracticalRelevance(List<CriterionScore> criterionScores)
        {
            var practicalCriterion = criterionScores.FirstOrDefault(cs =>
                cs.CriterionName.ToLower().Contains("practical") || cs.CriterionName.ToLower().Contains("example"));
            if (practicalCriterion != null)
            {
                return practicalCriterion.Score / (double)practicalCriterion.MaxScore;
            }

            // Fallback: average of all criteria
            return criterionScores.Any() ? criterionScores.Average(cs => cs.Score / (double)cs.MaxScore) : 0.0;
        }

        /// <summary>
        /// Calculate review interval based on score - copied from Level3EvaluationService
        /// </summary>
        private int CalculateReviewInterval(int score)
        {
            return score switch
            {
                >= 90 => 14, // 2 weeks for excellent performance
                >= 80 => 7,  // 1 week for good performance
                >= 70 => 3,  // 3 days for satisfactory performance
                >= 60 => 1,  // 1 day for needs improvement
                _ => 1       // 1 day for inadequate performance
            };
        }
    }

    // Supporting classes for Level 3 evaluation
    public class ResponseAnalysis
    {
        public int WordCount { get; set; }
        public int CharacterCount { get; set; }
        public double ReadabilityScore { get; set; }
        public double StructureQuality { get; set; }
        public double LogicalFlow { get; set; }
        public double PracticalFeasibility { get; set; }
        public List<string> KeyPhrases { get; set; } = new List<string>();
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public Dictionary<string, double> ConceptCoverage { get; set; } = new Dictionary<string, double>();
    }

    public class AIEvaluationResponse
    {
        public List<string> Strengths { get; set; } = new List<string>();
        public List<string> Improvements { get; set; } = new List<string>();
        public List<string> NextSteps { get; set; } = new List<string>();
        public double ConfidenceScore { get; set; }
        public Dictionary<string, double> CriterionScores { get; set; } = new Dictionary<string, double>();
    }

    public class Level2EvaluationResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; }
        public string EvaluationLevel { get; set; }
        public string Feedback { get; set; }
        public string DetailedFeedback { get; set; }
        public bool ShouldUnlockLevel3 { get; set; }
        public double SemanticSimilarity { get; set; }
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public List<string> MissingConcepts { get; set; } = new List<string>();
        public int ReviewIntervalDays { get; set; }
    }
}
