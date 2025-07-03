using Amazon.Lambda.Core;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Implementation of Level 3 evaluation service
    /// Uses the same evaluation levels as Level 1 and Level 2 for consistency
    /// </summary>
    public class Level3EvaluationService : ILevel3EvaluationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level3EvaluationApiUrl;

        public Level3EvaluationService(HttpClient httpClient = null)
        {
            _httpClient = httpClient ?? new HttpClient();
            _level3EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_EVALUATION_API_URL")
                ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level3/evaluate";
        }

        public async Task<Level3EvaluationResult> EvaluateLevel3ResponseAsync(
            Level3QuestionData question,
            string userResponse,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Eval] Evaluating Level 3 response for question type: {question.QuestionType}");

            try
            {
                // Step 1: Pre-process and analyze the response
                var responseAnalysis = AnalyzeResponseStructure(userResponse);

                // Step 2: Call AI evaluation service
                var aiEvaluation = await CallLevel3EvaluationApiAsync(question, userResponse, context);

                // Step 3: Calculate final scores and determine evaluation level
                var criterionScores = CalculateCriterionScores(question.EvaluationCriteria, aiEvaluation, responseAnalysis);
                var finalScore = CalculateLevel3Score(criterionScores);
                var evaluationLevel = DetermineEvaluationLevel(finalScore);

                context.Logger.LogInformation($"[Level3Eval] Evaluation complete - Score: {finalScore}, Level: {evaluationLevel}");

                // Generate feedback first to ensure it's never empty
                var feedback = GenerateLevel3Feedback(finalScore, evaluationLevel, question.QuestionType);
                var detailedFeedback = GenerateDetailedFeedback(criterionScores, responseAnalysis);

                // Create the evaluation result with proper feedback
                var evaluationResult = new Level3EvaluationResult
                {
                    IsCorrect = finalScore >= 70,
                    Score = finalScore,
                    EvaluationLevel = evaluationLevel,
                    Feedback = feedback,
                    DetailedFeedback = detailedFeedback,
                    CriterionScores = criterionScores,
                    Strengths = aiEvaluation.Strengths ?? new List<string>(),
                    AreasForImprovement = aiEvaluation.Improvements ?? new List<string>(),
                    NextSteps = aiEvaluation.NextSteps ?? new List<string>(),
                    NextAction = DetermineNextAction(finalScore, evaluationLevel),
                    ShouldRetry = finalScore < 70,
                    ShouldProgress = finalScore >= 70,
                    HasAchievedMastery = DetermineLevel3Mastery(finalScore, criterionScores),
                    ConceptualUnderstanding = CalculateConceptualUnderstanding(criterionScores),
                    ApplicationSkill = CalculateApplicationSkill(criterionScores),
                    PracticalRelevance = CalculatePracticalRelevance(criterionScores),
                    ReviewIntervalDays = DetermineReviewInterval(finalScore),
                    ReviewIntervalDescription = GetReviewIntervalDescription(DetermineReviewInterval(finalScore)),
                    ConfidenceScore = aiEvaluation.ConfidenceScore,
                    DetailedAnalysis = new Dictionary<string, object>
                    {
                        ["response_analysis"] = responseAnalysis,
                        ["ai_evaluation"] = aiEvaluation,
                        ["evaluation_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };

                return evaluationResult;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Eval] Error evaluating Level 3 response: {ex.Message}");
                
                // Return fallback evaluation
                return CreateFallbackEvaluation(userResponse);
            }
        }

        public int CalculateLevel3Score(List<CriterionScore> criterionScores)
        {
            if (!criterionScores.Any())
                return 0;

            // Calculate weighted average
            var totalWeightedScore = criterionScores.Sum(c => c.WeightedScore);
            var totalWeight = criterionScores.Sum(c => c.Weight);

            if (totalWeight == 0)
                return 0;

            // Convert to 0-100 percentage scale (like Level 2)
            // Each criterion score is already on a 0-4 scale, so we convert to percentage
            var maxPossibleWeightedScore = criterionScores.Sum(c => c.Weight * 4); // Assuming max score is 4
            var percentageScore = (totalWeightedScore / maxPossibleWeightedScore) * 100;
            return Math.Min(100, Math.Max(0, (int)Math.Round(percentageScore)));
        }

        public string GenerateLevel3Feedback(int score, string evaluationLevel, string questionType)
        {
            var feedbackParts = new List<string>();

            // Overall performance feedback
            var performanceFeedback = evaluationLevel switch
            {
                "Excellent" => "🌟 Outstanding work! You've demonstrated excellent application of the concept with sophisticated understanding.",
                "Good" => "👍 Good application! You show solid understanding and practical thinking.",
                "NeedsImprovement" => "📈 Your response shows some understanding, but needs more depth and practical application.",
                "Inadequate" => "🔄 Your response needs significant improvement. Focus on understanding the core concept and its practical applications.",
                _ => "Your response has been evaluated."
            };

            feedbackParts.Add(performanceFeedback);

            // Add score-based feedback
            if (score >= 85)
            {
                feedbackParts.Add("You've achieved mastery level performance!");
            }
            else if (score >= 70)
            {
                feedbackParts.Add("Good work! Continue practicing to reach mastery level.");
            }
            else
            {
                feedbackParts.Add("Consider reviewing the concept and trying again.");
            }

            return string.Join(" ", feedbackParts);
        }

        public bool DetermineLevel3Mastery(Level3EvaluationResult evaluation)
        {
            return DetermineLevel3Mastery(evaluation.Score, evaluation.CriterionScores);
        }

        private bool DetermineLevel3Mastery(int score, List<CriterionScore> criterionScores)
        {
            // Level 3 mastery requires:
            // 1. Overall score >= 85
            // 2. All required criteria met
            // 3. Strong conceptual understanding and application skill

            if (score < 85)
                return false;

            var requiredCriteriaMet = criterionScores
                .Where(c => c.CriterionName.Contains("Understanding") || c.CriterionName.Contains("Application"))
                .All(c => c.Met);

            return requiredCriteriaMet;
        }

        private async Task<AIEvaluationResponse> CallLevel3EvaluationApiAsync(
            Level3QuestionData question,
            string userResponse,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Eval] Calling external AI evaluation service");

            var requestPayload = new AIEvaluationRequest
            {
                Question = $"{question.Scenario}\n\n{question.Task}",
                UserResponse = userResponse,
                AtomContent = "", // Will be populated from atom data
                Context = question.UsedContext?.CombinedContext ?? "",
                Criteria = question.EvaluationCriteria,
                QuestionType = question.QuestionType,
                DifficultyLevel = question.DifficultyLevel
            };

            var jsonContent = JsonSerializer.Serialize(requestPayload);
            var httpContent = new StringContent(jsonContent, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync(_level3EvaluationApiUrl, httpContent);
            
            if (response.IsSuccessStatusCode)
            {
                var responseContent = await response.Content.ReadAsStringAsync();
                return JsonSerializer.Deserialize<AIEvaluationResponse>(responseContent);
            }
            else
            {
                throw new Exception($"AI evaluation service returned status code: {response.StatusCode}");
            }
        }

        private ResponseAnalysis AnalyzeResponseStructure(string userResponse)
        {
            if (string.IsNullOrWhiteSpace(userResponse))
            {
                return new ResponseAnalysis
                {
                    WordCount = 0,
                    CharacterCount = 0,
                    StructureQuality = 0.0,
                    LogicalFlow = 0.0,
                    PracticalFeasibility = 0.0
                };
            }

            var words = Regex.Split(userResponse, @"\s+").Where(w => !string.IsNullOrWhiteSpace(w)).ToArray();
            var sentences = Regex.Split(userResponse, @"[.!?]+").Where(s => !string.IsNullOrWhiteSpace(s)).ToArray();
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

        private List<CriterionScore> CalculateCriterionScores(
            List<EvaluationCriterion> criteria,
            AIEvaluationResponse aiEvaluation,
            ResponseAnalysis responseAnalysis)
        {
            var scores = new List<CriterionScore>();

            foreach (var criterion in criteria)
            {
                var aiScore = aiEvaluation.CriterionScores.FirstOrDefault(c => c.CriterionName == criterion.Name);
                var score = aiScore?.Score ?? CalculateFallbackScore(criterion, responseAnalysis);

                scores.Add(new CriterionScore
                {
                    CriterionName = criterion.Name,
                    Score = score,
                    MaxScore = criterion.MaxScore,
                    WeightedScore = score * criterion.Weight,
                    Weight = criterion.Weight,
                    Feedback = aiScore?.Feedback ?? $"Score: {score}/{criterion.MaxScore}",
                    Met = score >= (criterion.MaxScore * 0.6), // 60% threshold
                    EvidenceFound = aiScore?.EvidenceFound ?? new List<string>(),
                    MissingElements = aiScore?.MissingElements ?? new List<string>()
                });
            }

            return scores;
        }

        private string DetermineEvaluationLevel(int score)
        {
            // Level 3 uses 70 as threshold (different from Level 2's 75)
            return score switch
            {
                >= 90 => "Excellent",
                >= 70 => "Good",
                >= 50 => "NeedsImprovement",
                _ => "Inadequate"
            };
        }

        private string DetermineNextAction(int score, string evaluationLevel)
        {
            return evaluationLevel switch
            {
                "Excellent" or "Good" => "continue",
                "NeedsImprovement" => "retry",
                "Inadequate" => "retry",
                _ => "retry"
            };
        }

        private int DetermineReviewInterval(int score)
        {
            // Level 3 uses 70 as threshold (different from Level 2's 75)
            return score switch
            {
                >= 90 => 7,  // Excellent: 1 week
                >= 70 => 3,  // Good: 3 days
                >= 50 => 1,  // NeedsImprovement: 1 day
                _ => 0       // Inadequate: 12 hours (0.5 days)
            };
        }

        private string GetReviewIntervalDescription(int days)
        {
            return days switch
            {
                7 => "1 week",
                3 => "3 days",
                1 => "1 day",
                0 => "12 hours",
                _ => $"{days} days"
            };
        }

        private double CalculateConceptualUnderstanding(List<CriterionScore> criterionScores)
        {
            var understandingCriteria = criterionScores
                .Where(c => c.CriterionName.ToLower().Contains("understanding") || 
                           c.CriterionName.ToLower().Contains("conceptual"))
                .ToList();

            if (!understandingCriteria.Any())
                return 0.5; // Default neutral score

            return understandingCriteria.Average(c => (double)c.Score / 4.0); // Normalize to 0-1
        }

        private double CalculateApplicationSkill(List<CriterionScore> criterionScores)
        {
            var applicationCriteria = criterionScores
                .Where(c => c.CriterionName.ToLower().Contains("application") || 
                           c.CriterionName.ToLower().Contains("practical"))
                .ToList();

            if (!applicationCriteria.Any())
                return 0.5; // Default neutral score

            return applicationCriteria.Average(c => (double)c.Score / 4.0); // Normalize to 0-1
        }

        private double CalculatePracticalRelevance(List<CriterionScore> criterionScores)
        {
            var relevanceCriteria = criterionScores
                .Where(c => c.CriterionName.ToLower().Contains("relevance") || 
                           c.CriterionName.ToLower().Contains("feasibility"))
                .ToList();

            if (!relevanceCriteria.Any())
                return 0.5; // Default neutral score

            return relevanceCriteria.Average(c => (double)c.Score / 4.0); // Normalize to 0-1
        }

        private string GenerateDetailedFeedback(List<CriterionScore> criterionScores, ResponseAnalysis analysis)
        {
            var feedback = new List<string>();

            feedback.Add($"Response Analysis: {analysis.WordCount} words, {analysis.CharacterCount} characters");
            
            if (analysis.StructureQuality > 0.7)
                feedback.Add("✓ Well-structured response");
            else if (analysis.StructureQuality < 0.4)
                feedback.Add("⚠ Response could benefit from better structure");

            foreach (var criterion in criterionScores.Where(c => !c.Met))
            {
                feedback.Add($"• {criterion.CriterionName}: {criterion.Feedback}");
            }

            return string.Join("\n", feedback);
        }

        private Level3EvaluationResult CreateFallbackEvaluation(string userResponse)
        {
            var analysis = AnalyzeResponseStructure(userResponse);
            var score = Math.Min(70, Math.Max(30, analysis.WordCount / 2)); // Simple word-count based scoring

            return new Level3EvaluationResult
            {
                IsCorrect = score >= 70,
                Score = score,
                EvaluationLevel = DetermineEvaluationLevel(score),
                Feedback = "Your response has been evaluated. Please review the feedback for improvement areas.",
                DetailedFeedback = "Automated evaluation completed.",
                CriterionScores = new List<CriterionScore>(),
                Strengths = new List<string>(),
                AreasForImprovement = new List<string> { "Consider providing more detailed analysis" },
                NextSteps = new List<string> { "Review the concept and try again" },
                NextAction = "retry",
                ShouldRetry = true,
                ShouldProgress = false,
                HasAchievedMastery = false,
                ConceptualUnderstanding = 0.5,
                ApplicationSkill = 0.5,
                PracticalRelevance = 0.5,
                ReviewIntervalDays = 1,
                ReviewIntervalDescription = "1 day",
                ConfidenceScore = 0.3
            };
        }

        // Helper methods for response analysis
        private double CalculateReadabilityScore(string[] words, string[] sentences)
        {
            if (sentences.Length == 0) return 0;
            var avgWordsPerSentence = (double)words.Length / sentences.Length;
            return Math.Max(0, Math.Min(1, 1 - (avgWordsPerSentence - 15) / 20)); // Optimal around 15 words per sentence
        }

        private double CalculateStructureQuality(string[] paragraphs, string[] sentences)
        {
            if (paragraphs.Length == 0) return 0;
            var avgSentencesPerParagraph = (double)sentences.Length / paragraphs.Length;
            return Math.Max(0, Math.Min(1, avgSentencesPerParagraph / 5)); // Good structure has ~3-5 sentences per paragraph
        }

        private double CalculateLogicalFlow(string userResponse)
        {
            // Simple heuristic: presence of transition words and logical connectors
            var transitionWords = new[] { "therefore", "however", "furthermore", "consequently", "moreover", "additionally" };
            var foundTransitions = transitionWords.Count(word => userResponse.ToLower().Contains(word));
            return Math.Min(1.0, foundTransitions / 3.0);
        }

        private double CalculatePracticalFeasibility(string userResponse)
        {
            // Simple heuristic: presence of practical terms
            var practicalTerms = new[] { "implement", "solution", "approach", "method", "strategy", "plan", "step" };
            var foundTerms = practicalTerms.Count(term => userResponse.ToLower().Contains(term));
            return Math.Min(1.0, foundTerms / 4.0);
        }

        private List<string> ExtractKeyPhrases(string userResponse)
        {
            // Simple extraction of phrases with 2-3 words
            var words = Regex.Split(userResponse.ToLower(), @"\s+");
            var phrases = new List<string>();
            
            for (int i = 0; i < words.Length - 1; i++)
            {
                if (words[i].Length > 3 && words[i + 1].Length > 3)
                {
                    phrases.Add($"{words[i]} {words[i + 1]}");
                }
            }
            
            return phrases.Distinct().Take(10).ToList();
        }

        private List<string> ExtractConcepts(string userResponse)
        {
            // Simple concept extraction based on capitalized words and technical terms
            var concepts = Regex.Matches(userResponse, @"\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b")
                .Cast<Match>()
                .Select(m => m.Value)
                .Where(c => c.Length > 3)
                .Distinct()
                .Take(10)
                .ToList();
            
            return concepts;
        }

        private int CalculateFallbackScore(EvaluationCriterion criterion, ResponseAnalysis analysis)
        {
            // Simple fallback scoring based on response analysis
            var baseScore = criterion.Name.ToLower() switch
            {
                var name when name.Contains("understanding") => Math.Min(4, analysis.WordCount / 25),
                var name when name.Contains("application") => Math.Min(4, (int)(analysis.PracticalFeasibility * 4)),
                var name when name.Contains("structure") => Math.Min(4, (int)(analysis.StructureQuality * 4)),
                _ => Math.Min(4, analysis.WordCount / 30)
            };
            
            return Math.Max(1, baseScore);
        }
    }
}
