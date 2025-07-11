using Amazon.Lambda.Core;
using Common.Models;
using Common.Helpers;
using Common.Responses;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Unified evaluation service that embeds all level-specific evaluation logic
    /// Integrates Level2 evaluation services directly for better performance and reliability
    /// </summary>
    public class UnifiedEvaluationService : IUnifiedEvaluationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level2EvaluationApiUrl;
        private readonly string _level3EvaluationApiUrl;

        // Level 2 OpenAI evaluation settings
        private readonly string _openAIApiKey;
        private readonly string _embeddingModel = "text-embedding-3-small";
        private readonly string _chatModel = "gpt-4";
        private readonly double _embeddingThreshold = 0.3;

        public UnifiedEvaluationService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            _level2EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL2_EVALUATION_API_URL");
            _level3EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_EVALUATION_API_URL");
            _openAIApiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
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
        /// Evaluate Level 2 answer (Expression) - Integrated Level2 evaluation logic
        /// Uses hybrid approach: OpenAI with embedding pre-screening + Python Lambda fallback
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
                // Try OpenAI hybrid approach first (more sophisticated)
                if (!string.IsNullOrEmpty(_openAIApiKey))
                {
                    context.Logger.LogInformation($"[UnifiedEval] Using OpenAI hybrid evaluation for Level 2");
                    var openAIResult = await EvaluateLevel2WithOpenAIAsync(question, userAnswer, context);
                    return ConvertLevel2ResultToUnified(openAIResult, context);
                }

                // Fallback to Python Lambda API if OpenAI not available
                if (!string.IsNullOrEmpty(_level2EvaluationApiUrl))
                {
                    context.Logger.LogInformation($"[UnifiedEval] Using Python Lambda API for Level 2 evaluation");
                    var pythonResult = await EvaluateLevel2WithPythonAPIAsync(question, userAnswer, context);
                    return ConvertLevel2ResultToUnified(pythonResult, context);
                }

                // Final fallback to basic evaluation
                context.Logger.LogWarning($"[UnifiedEval] No Level 2 evaluation method available, using basic fallback");
                return GenerateLevel2FallbackEvaluation(userAnswer, question, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 2 answer: {ex.Message}");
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

        #region Level 2 Evaluation Methods - Integrated from Original Level2 Services

        /// <summary>
        /// Evaluate Level 2 with OpenAI hybrid approach - integrated from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> EvaluateLevel2WithOpenAIAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval-OpenAI] Evaluating Level 2 response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval-OpenAI] User answer length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Step 1: For Level 2, use the atom content as reference (not NoteParagraph which is Level 3 only)
                // Get atom content from the question's atom data
                var referenceText = question.AtomContent;

                if (string.IsNullOrWhiteSpace(referenceText))
                {
                    context.Logger.LogWarning($"[UnifiedEval-OpenAI] No atom content available for Level 2 evaluation");
                    return new Level2EvaluationResult
                    {
                        IsCorrect = false,
                        Score = 20, // Basic score for effort
                        EvaluationLevel = Level2EvaluationLevel.Inadequate,
                        Feedback = "Unable to evaluate response due to missing atom content.",
                        DetailedFeedback = "The system could not find the atom content to compare your answer against. Please try again.",
                        NextAction = "retry"
                    };
                }

                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Using atom content as reference text for Level 2 evaluation (length: {referenceText.Length} chars)");

                // Step 2: Get embedding similarity (fast pre-screening)
                var embeddingScore = await GetEmbeddingSimilarityAsync(referenceText, userAnswer, context);
                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Embedding similarity: {embeddingScore:F3}");

                // Step 2: Decision logic based on embedding score
                if (embeddingScore < _embeddingThreshold)
                {
                    // Too different semantically, no need to call OpenAI
                    context.Logger.LogInformation($"[UnifiedEval-OpenAI] Low semantic similarity ({embeddingScore:F3}), skipping OpenAI evaluation");
                    return new Level2EvaluationResult
                    {
                        IsCorrect = false,
                        Score = (int)(embeddingScore * 30), // Max 30% if too different
                        EvaluationLevel = Level2EvaluationLevel.Inadequate,
                        Feedback = "Your response shows low semantic similarity to the original content.",
                        DetailedFeedback = "The response appears to be significantly different from the expected content. Please review the material and try to explain the concepts more accurately.",
                        NextAction = "retry",
                        ShouldRetry = true,
                        ShouldProgress = false,
                        ShouldUnlockLevel3 = false,
                        SemanticSimilarity = embeddingScore,
                        ConceptCoverage = embeddingScore * 0.5, // Lower concept coverage for low similarity
                        IdentifiedConcepts = new List<string>(),
                        MissingConcepts = question.KeyConcepts ?? new List<string>(),
                        ReviewIntervalDays = 1,
                        ReviewIntervalDescription = "1 day"
                    };
                }

                // Step 3: OpenAI detailed evaluation
                var openAIResult = await EvaluateWithOpenAIAsync(referenceText, userAnswer, question.KeyConcepts, embeddingScore, context);

                // Step 4: Combine scores intelligently
                var finalScore = CombineScores(embeddingScore, (int)Math.Round(openAIResult.OverallScore));
                var evaluationLevel = DetermineLevel2EvaluationLevel(finalScore);

                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Final evaluation - Score: {finalScore}%, Level: {evaluationLevel}");

                return new Level2EvaluationResult
                {
                    IsCorrect = finalScore >= 75,
                    Score = finalScore,
                    EvaluationLevel = evaluationLevel,
                    Feedback = openAIResult.Feedback,
                    DetailedFeedback = openAIResult.DetailedFeedback,
                    NextAction = "", // NextAction now determined by session service based on atom progression
                    ShouldRetry = finalScore < 75,
                    ShouldProgress = finalScore >= 75,
                    ShouldUnlockLevel3 = finalScore >= 75,
                    SemanticSimilarity = embeddingScore,
                    ConceptCoverage = openAIResult.ConceptCoverage,
                    IdentifiedConcepts = openAIResult.IdentifiedConcepts,
                    MissingConcepts = openAIResult.MissingConcepts,
                    ReviewIntervalDays = DetermineReviewInterval(finalScore),
                    ReviewIntervalDescription = GetReviewIntervalDescription(DetermineReviewInterval(finalScore))
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval-OpenAI] Error evaluating response: {ex.Message}");
                return CreateLevel2FallbackEvaluation();
            }
        }

        /// <summary>
        /// Evaluate Level 2 with Python Lambda API - integrated from Level2EvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> EvaluateLevel2WithPythonAPIAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval-Python] Evaluating essay response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval-Python] User answer length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Call Python Lambda function for NLP evaluation
                var result = await CallLevel2PythonAPIAsync(
                    userAnswer,
                    question.NoteParagraph,
                    question.KeyConcepts,
                    context);

                context.Logger.LogInformation($"[UnifiedEval-Python] NLP evaluation result - Score: {result.Score}%, Level: {result.EvaluationLevel}");
                return result;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval-Python] Error evaluating response: {ex.Message}");
                return CreateLevel2FallbackEvaluation();
            }
        }

        /// <summary>
        /// Call Python Lambda API for Level 2 evaluation - integrated from Level2EvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> CallLevel2PythonAPIAsync(
            string userAnswer,
            string noteParagraph,
            List<string> keyConcepts,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedEval-Python] Calling Python Lambda for NLP evaluation");

                // Prepare request payload
                var requestPayload = new
                {
                    user_answer = userAnswer,
                    note_paragraph = noteParagraph,
                    key_concepts = keyConcepts
                };

                var jsonPayload = JsonHelper.Serialize(requestPayload);
                var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                // Call Python Lambda function
                var response = await _httpClient.PostAsync(_level2EvaluationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[UnifiedEval-Python] Python API error: {response.StatusCode} - {responseContent}");
                    return CreateLevel2FallbackEvaluation();
                }

                // Parse response
                var pythonResult = JsonHelper.Deserialize<dynamic>(responseContent);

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
                context.Logger.LogError($"[UnifiedEval-Python] Error calling Python API: {ex.Message}");
                return CreateLevel2FallbackEvaluation();
            }
        }

        #endregion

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

        #region Level 2 Helper Methods - Integrated from Original Level2 Services

        /// <summary>
        /// Convert Level2EvaluationResult to UnifiedEvaluationResult
        /// </summary>
        private UnifiedEvaluationResult ConvertLevel2ResultToUnified(Level2EvaluationResult result, ILambdaContext context)
        {
            return new UnifiedEvaluationResult
            {
                IsCorrect = result.IsCorrect,
                Score = result.Score,
                Level = 2,
                EvaluationLevel = result.EvaluationLevel.ToString(),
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
                ReviewIntervalDescription = result.ReviewIntervalDescription ?? $"{result.ReviewIntervalDays} days"
            };
        }

        /// <summary>
        /// Get embedding similarity between two texts - from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<double> GetEmbeddingSimilarityAsync(string text1, string text2, ILambdaContext context)
        {
            try
            {
                // Handle null or empty inputs
                if (string.IsNullOrWhiteSpace(text1) || string.IsNullOrWhiteSpace(text2))
                {
                    context.Logger.LogWarning($"[UnifiedEval] One or both texts are null/empty for similarity calculation");
                    return 0.0;
                }

                var embedding1 = await GetEmbeddingAsync(text1, context);
                var embedding2 = await GetEmbeddingAsync(text2, context);

                return CalculateCosineSimilarity(embedding1, embedding2);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error calculating embedding similarity: {ex.Message}");
                return 0.0; // Return 0 similarity on error
            }
        }

        /// <summary>
        /// Get embedding for text using OpenAI - from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<float[]> GetEmbeddingAsync(string text, ILambdaContext context)
        {
            // Validate input
            if (string.IsNullOrWhiteSpace(text))
            {
                context.Logger.LogWarning($"[UnifiedEval] Empty or null text provided for embedding");
                return new float[1536]; // Return zero vector for text-embedding-3-small
            }

            // Trim and limit text length for API
            text = text.Trim();
            if (text.Length > 8000) // OpenAI embedding limit
            {
                text = text.Substring(0, 8000);
                context.Logger.LogWarning($"[UnifiedEval] Text truncated to 8000 characters for embedding");
            }

            var requestBody = new
            {
                input = text,
                model = _embeddingModel
            };

            var json = JsonConvert.SerializeObject(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            _httpClient.DefaultRequestHeaders.Clear();
            _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

            var response = await _httpClient.PostAsync("https://api.openai.com/v1/embeddings", content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                context.Logger.LogError($"[UnifiedEval] OpenAI embedding API error: {response.StatusCode} - {responseContent}");
                throw new Exception($"OpenAI API error: {response.StatusCode} - {responseContent}");
            }

            var result = JsonConvert.DeserializeObject<dynamic>(responseContent);
            var embeddingArray = result.data[0].embedding.ToObject<float[]>();

            return embeddingArray;
        }

        /// <summary>
        /// Calculate cosine similarity between two embeddings - from Level2OpenAIEvaluationService
        /// </summary>
        private double CalculateCosineSimilarity(float[] embedding1, float[] embedding2)
        {
            if (embedding1.Length != embedding2.Length)
                throw new ArgumentException("Embeddings must have the same length");

            double dotProduct = 0;
            double magnitude1 = 0;
            double magnitude2 = 0;

            for (int i = 0; i < embedding1.Length; i++)
            {
                dotProduct += embedding1[i] * embedding2[i];
                magnitude1 += embedding1[i] * embedding1[i];
                magnitude2 += embedding2[i] * embedding2[i];
            }

            magnitude1 = Math.Sqrt(magnitude1);
            magnitude2 = Math.Sqrt(magnitude2);

            if (magnitude1 == 0 || magnitude2 == 0)
                return 0;

            return dotProduct / (magnitude1 * magnitude2);
        }

        /// <summary>
        /// Evaluate with OpenAI detailed analysis - from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<OpenAIEvaluationResult> EvaluateWithOpenAIAsync(
            string noteParagraph,
            string userAnswer,
            List<string> keyConcepts,
            double embeddingScore,
            ILambdaContext context)
        {
            try
            {
                var prompt = $@"
You are an expert educational evaluator. Please evaluate this student's essay response.

Original Content: {noteParagraph}

Student's Response: {userAnswer}

Key Concepts to Look For: {string.Join(", ", keyConcepts ?? new List<string>())}

Embedding Similarity Score: {embeddingScore:F3}

Please provide:
1. Overall Score (0-100)
2. Concept Coverage (0.0-1.0)
3. Identified Concepts (list)
4. Missing Concepts (list)
5. Feedback (brief)
6. Detailed Feedback (comprehensive)

Respond in JSON format:
{{
    ""overall_score"": 85,
    ""concept_coverage"": 0.8,
    ""identified_concepts"": [""concept1"", ""concept2""],
    ""missing_concepts"": [""concept3""],
    ""feedback"": ""Good understanding shown"",
    ""detailed_feedback"": ""Detailed analysis...""
}}";

                var requestBody = new
                {
                    model = _chatModel,
                    messages = new[]
                    {
                        new { role = "user", content = prompt }
                    },
                    temperature = 0.3,
                    max_tokens = 1000
                };

                var json = JsonConvert.SerializeObject(requestBody);
                var content = new StringContent(json, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

                var response = await _httpClient.PostAsync("https://api.openai.com/v1/chat/completions", content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    throw new Exception($"OpenAI API error: {response.StatusCode} - {responseContent}");
                }

                var result = JsonConvert.DeserializeObject<dynamic>(responseContent);
                var aiResponse = result.choices[0].message.content.ToString();

                // Parse JSON response
                var evaluation = JsonConvert.DeserializeObject<dynamic>(aiResponse);

                return new OpenAIEvaluationResult
                {
                    OverallScore = evaluation.overall_score ?? (int)(embeddingScore * 60),
                    ConceptCoverage = evaluation.concept_coverage ?? embeddingScore * 0.7,
                    IdentifiedConcepts = evaluation.identified_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    MissingConcepts = evaluation.missing_concepts?.ToObject<List<string>>() ?? (keyConcepts ?? new List<string>()),
                    Feedback = evaluation.feedback?.ToString() ?? "Evaluation completed",
                    DetailedFeedback = evaluation.detailed_feedback?.ToString() ?? "Detailed evaluation completed"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error in OpenAI evaluation: {ex.Message}");

                // Return fallback evaluation
                return new OpenAIEvaluationResult
                {
                    OverallScore = (int)(embeddingScore * 60), // Use embedding score as fallback
                    Feedback = "Unable to complete detailed evaluation. Score based on semantic similarity.",
                    DetailedFeedback = "Technical error occurred during detailed evaluation. Please try again.",
                    ConceptCoverage = embeddingScore * 0.7,
                    IdentifiedConcepts = new List<string>(),
                    MissingConcepts = keyConcepts ?? new List<string>()
                };
            }
        }

        /// <summary>
        /// Combine embedding and OpenAI scores - from Level2OpenAIEvaluationService
        /// </summary>
        private int CombineScores(double embeddingScore, int openAIScore)
        {
            // Weighted combination: 40% embedding, 60% OpenAI
            var combinedScore = (embeddingScore * 40) + (openAIScore * 0.6);
            return Math.Max(0, Math.Min(100, (int)Math.Round(combinedScore)));
        }

        /// <summary>
        /// Determine Level 2 evaluation level from score - from Level2OpenAIEvaluationService
        /// </summary>
        private Level2EvaluationLevel DetermineLevel2EvaluationLevel(int score)
        {
            return score switch
            {
                >= 90 => Level2EvaluationLevel.Excellent,
                >= 75 => Level2EvaluationLevel.Good,
                >= 50 => Level2EvaluationLevel.NeedsImprovement,
                _ => Level2EvaluationLevel.Inadequate
            };
        }

        /// <summary>
        /// Determine review interval based on score - from Level2OpenAIEvaluationService
        /// </summary>
        private int DetermineReviewInterval(int score)
        {
            return score switch
            {
                >= 90 => 7,  // 1 week
                >= 75 => 3,  // 3 days
                >= 50 => 1,  // 1 day
                _ => 0       // 12 hours (0.5 days)
            };
        }

        /// <summary>
        /// Create fallback evaluation - from Level2OpenAIEvaluationService
        /// </summary>
        private Level2EvaluationResult CreateLevel2FallbackEvaluation()
        {
            return new Level2EvaluationResult
            {
                IsCorrect = false,
                Score = 0,
                EvaluationLevel = Level2EvaluationLevel.Inadequate,
                Feedback = "Unable to evaluate response. Please try again.",
                DetailedFeedback = "Technical error occurred during evaluation. Please retry your submission.",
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

        /// <summary>
        /// Parse evaluation level from string - from Level2EvaluationService
        /// </summary>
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

        /// <summary>
        /// Get review interval description - from Level2EvaluationService
        /// </summary>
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

        #endregion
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

    #region Level 2 Data Structures - Integrated from Original Level2 Services

    /// <summary>
    /// Level 2 evaluation result with NLP analysis - integrated from ILevel2EvaluationService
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

    /// <summary>
    /// Level 2 evaluation levels - integrated from Level2ReviewResponses
    /// </summary>
    public enum Level2EvaluationLevel
    {
        Excellent,
        Good,
        NeedsImprovement,
        Inadequate
    }

    /// <summary>
    /// OpenAI evaluation result - from Level2OpenAIEvaluationService
    /// </summary>
    public class OpenAIEvaluationResult
    {
        public double OverallScore { get; set; }
        public string Feedback { get; set; }
        public string DetailedFeedback { get; set; }
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public List<string> MissingConcepts { get; set; } = new List<string>();
    }

    #endregion
}
