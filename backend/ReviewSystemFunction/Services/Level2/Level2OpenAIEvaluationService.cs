using Amazon.Lambda.Core;
using Common.Responses;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using System.Net.Http;
using System.Text;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// OpenAI-based Level 2 evaluation service implementing the hybrid approach from Level2Idea.md
    /// Uses embeddings for fast pre-screening and OpenAI for detailed evaluation
    /// </summary>
    public class Level2OpenAIEvaluationService : ILevel2EvaluationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _openAIApiKey;
        private readonly string _embeddingModel = "text-embedding-3-small";
        private readonly string _chatModel = "gpt-4";
        private readonly double _embeddingThreshold = 0.3;

        public Level2OpenAIEvaluationService()
        {
            _openAIApiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(_openAIApiKey))
            {
                throw new InvalidOperationException("OPENAI_API_KEY environment variable is required");
            }

            _httpClient = new HttpClient();
            _httpClient.Timeout = TimeSpan.FromSeconds(30);
        }

        public async Task<Level2EvaluationResult> EvaluateLevel2ResponseAsync(
            Level2QuestionResponse question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2OpenAI] Evaluating response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[Level2OpenAI] User answer length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Step 1: Get embedding similarity (fast pre-screening)
                var embeddingScore = await GetEmbeddingSimilarityAsync(question.NoteParagraph, userAnswer, context);
                context.Logger.LogInformation($"[Level2OpenAI] Embedding similarity: {embeddingScore:F3}");

                // Step 2: Decision logic based on embedding score
                if (embeddingScore < _embeddingThreshold)
                {
                    // Too different semantically, no need to call OpenAI
                    context.Logger.LogInformation($"[Level2OpenAI] Low semantic similarity ({embeddingScore:F3}), skipping OpenAI evaluation");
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
                var openAIResult = await EvaluateWithOpenAIAsync(question.NoteParagraph, userAnswer, question.KeyConcepts, embeddingScore, context);

                // Step 4: Combine scores intelligently
                var finalScore = CombineScores(embeddingScore, openAIResult.OverallScore);
                var evaluationLevel = DetermineEvaluationLevel(finalScore);

                context.Logger.LogInformation($"[Level2OpenAI] Final evaluation - Score: {finalScore}%, Level: {evaluationLevel}");

                return new Level2EvaluationResult
                {
                    IsCorrect = finalScore >= 70,
                    Score = finalScore,
                    EvaluationLevel = evaluationLevel,
                    Feedback = openAIResult.Feedback,
                    DetailedFeedback = openAIResult.DetailedFeedback,
                    NextAction = "", // NextAction now determined by session service based on atom progression
                    ShouldRetry = finalScore < 70,
                    ShouldProgress = finalScore >= 70,
                    ShouldUnlockLevel3 = finalScore >= 70,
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
                context.Logger.LogError($"[Level2OpenAI] Error evaluating response: {ex.Message}");
                return CreateFallbackEvaluation();
            }
        }

        public async Task<Level2EvaluationResult> CallLevel2EvaluationApiAsync(
            string userAnswer,
            string noteParagraph,
            List<string> keyConcepts,
            ILambdaContext context)
        {
            // This method is kept for interface compatibility but delegates to the main evaluation method
            var question = new Level2QuestionResponse
            {
                NoteParagraph = noteParagraph,
                KeyConcepts = keyConcepts
            };
            
            return await EvaluateLevel2ResponseAsync(question, userAnswer, context);
        }

        private async Task<double> GetEmbeddingSimilarityAsync(string originalContent, string userResponse, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2OpenAI] Getting embeddings for similarity calculation");

                // Get embeddings for both texts using OpenAI API
                var originalEmbedding = await GetEmbeddingAsync(originalContent, context);
                var userEmbedding = await GetEmbeddingAsync(userResponse, context);

                if (originalEmbedding == null || userEmbedding == null)
                {
                    context.Logger.LogWarning($"[Level2OpenAI] Failed to get embeddings, returning 0 similarity");
                    return 0.0;
                }

                // Calculate cosine similarity
                var similarity = CalculateCosineSimilarity(originalEmbedding, userEmbedding);

                context.Logger.LogInformation($"[Level2OpenAI] Calculated cosine similarity: {similarity:F3}");
                return similarity;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2OpenAI] Error calculating embedding similarity: {ex.Message}");
                return 0.0; // Return low similarity on error
            }
        }

        private async Task<float[]> GetEmbeddingAsync(string text, ILambdaContext context)
        {
            try
            {
                var requestBody = new
                {
                    input = text,
                    model = _embeddingModel,
                    dimensions = 1536
                };

                var jsonContent = JsonConvert.SerializeObject(requestBody);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

                var response = await _httpClient.PostAsync("https://api.openai.com/v1/embeddings", content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[Level2OpenAI] OpenAI Embeddings API error: {response.StatusCode} - {responseContent}");
                    return null;
                }

                var embeddingResponse = JsonConvert.DeserializeObject<OpenAIEmbeddingResponse>(responseContent);
                return embeddingResponse?.data?[0]?.embedding;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2OpenAI] Error calling OpenAI Embeddings API: {ex.Message}");
                return null;
            }
        }

        private double CalculateCosineSimilarity(float[] vector1, float[] vector2)
        {
            if (vector1 == null || vector2 == null || vector1.Length != vector2.Length)
                return 0.0;

            double dotProduct = 0.0;
            double norm1 = 0.0;
            double norm2 = 0.0;

            for (int i = 0; i < vector1.Length; i++)
            {
                dotProduct += vector1[i] * vector2[i];
                norm1 += vector1[i] * vector1[i];
                norm2 += vector2[i] * vector2[i];
            }

            if (norm1 == 0.0 || norm2 == 0.0)
                return 0.0;

            return dotProduct / (Math.Sqrt(norm1) * Math.Sqrt(norm2));
        }

        private async Task<OpenAIEvaluationResult> EvaluateWithOpenAIAsync(
            string originalContent,
            string userResponse,
            List<string> keyConcepts,
            double embeddingScore,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2OpenAI] Calling OpenAI for detailed evaluation");

                var prompt = CreateEvaluationPrompt(originalContent, userResponse, keyConcepts, embeddingScore);

                var requestBody = new
                {
                    model = _chatModel,
                    messages = new[]
                    {
                        new { role = "user", content = prompt }
                    },
                    temperature = 0.1,
                    max_tokens = 1000
                };

                var jsonContent = JsonConvert.SerializeObject(requestBody);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

                var response = await _httpClient.PostAsync("https://api.openai.com/v1/chat/completions", content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[Level2OpenAI] OpenAI Chat API error: {response.StatusCode} - {responseContent}");
                    throw new Exception($"OpenAI API error: {response.StatusCode}");
                }

                context.Logger.LogInformation($"[Level2OpenAI] OpenAI response received, parsing JSON");

                var chatResponse = JsonConvert.DeserializeObject<OpenAIChatResponse>(responseContent);
                var evaluationText = chatResponse?.choices?[0]?.message?.content;

                if (string.IsNullOrEmpty(evaluationText))
                {
                    throw new Exception("Empty response from OpenAI");
                }

                // Parse the JSON response from the AI
                var evaluationData = JsonConvert.DeserializeObject<OpenAIEvaluationResponse>(evaluationText);

                return new OpenAIEvaluationResult
                {
                    OverallScore = (int)Math.Round(evaluationData.overall_score),
                    Feedback = evaluationData.feedback,
                    DetailedFeedback = evaluationData.detailed_feedback ?? evaluationData.feedback,
                    ConceptCoverage = evaluationData.completeness / 100.0,
                    IdentifiedConcepts = evaluationData.identified_concepts ?? new List<string>(),
                    MissingConcepts = evaluationData.missing_concepts ?? new List<string>()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2OpenAI] Error in OpenAI evaluation: {ex.Message}");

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

        private string CreateEvaluationPrompt(string originalContent, string userResponse, List<string> keyConcepts, double embeddingScore)
        {
            var conceptsText = keyConcepts != null && keyConcepts.Any() 
                ? string.Join(", ", keyConcepts) 
                : "Not specified";

            return $@"You are evaluating how well a user explained a concept compared to the original explanation.

ORIGINAL CONTENT:
{originalContent}

USER RESPONSE:
{userResponse}

KEY CONCEPTS TO LOOK FOR:
{conceptsText}

SEMANTIC SIMILARITY (from embeddings): {embeddingScore:F3}

Please evaluate the user's response on a scale of 0-100 based on:

1. FACTUAL ACCURACY (40%): Are the facts correct?
2. COMPLETENESS (30%): How much of the key information is covered?
3. CLARITY (20%): Is the explanation clear and understandable?
4. TECHNICAL PRECISION (10%): Are technical terms used correctly?

Provide your response in this JSON format:
{{
    ""factual_accuracy"": <score 0-100>,
    ""completeness"": <score 0-100>,
    ""clarity"": <score 0-100>,
    ""technical_precision"": <score 0-100>,
    ""overall_score"": <weighted average 0-100>,
    ""feedback"": ""<brief encouraging feedback>"",
    ""detailed_feedback"": ""<detailed explanation of strengths and weaknesses>"",
    ""identified_concepts"": [""<list of key concepts the user mentioned>""],
    ""missing_concepts"": [""<list of key concepts the user missed>""]
}}";
        }

        private int CombineScores(double embeddingScore, int openAIScore)
        {
            // Smart weighting based on embedding score (from Level2Idea.md)
            if (embeddingScore > 0.7)
            {
                // High semantic similarity -> trust OpenAI more
                return (int)(0.2 * (embeddingScore * 100) + 0.8 * openAIScore);
            }
            else
            {
                // Lower similarity -> balance more evenly
                return (int)(0.4 * (embeddingScore * 100) + 0.6 * openAIScore);
            }
        }

        private Level2EvaluationLevel DetermineEvaluationLevel(int score)
        {
            return score switch
            {
                >= 90 => Level2EvaluationLevel.Excellent,
                >= 70 => Level2EvaluationLevel.Good,
                >= 50 => Level2EvaluationLevel.NeedsImprovement,
                _ => Level2EvaluationLevel.Inadequate
            };
        }

        private string DetermineNextAction(int score)
        {
            return score >= 70 ? "continue" : "retry";
        }

        private int DetermineReviewInterval(int score)
        {
            return score switch
            {
                >= 90 => 7,  // Excellent: 1 week
                >= 70 => 3,  // Good: 3 days
                >= 50 => 1,  // NeedsImprovement: 1 day
                _ => 0       // Inadequate: 12 hours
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

        private Level2EvaluationResult CreateFallbackEvaluation()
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
    }

    // Helper classes for OpenAI response parsing
    internal class OpenAIEvaluationResult
    {
        public int OverallScore { get; set; }
        public string Feedback { get; set; } = string.Empty;
        public string DetailedFeedback { get; set; } = string.Empty;
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new();
        public List<string> MissingConcepts { get; set; } = new();
    }

    // OpenAI API Response Models
    internal class OpenAIEmbeddingResponse
    {
        public List<EmbeddingData> data { get; set; }
    }

    internal class EmbeddingData
    {
        public float[] embedding { get; set; }
    }

    internal class OpenAIChatResponse
    {
        public List<ChatChoice> choices { get; set; }
    }

    internal class ChatChoice
    {
        public ChatMessage message { get; set; }
    }

    internal class ChatMessage
    {
        public string content { get; set; }
    }

    internal class OpenAIEvaluationResponse
    {
        public double factual_accuracy { get; set; }
        public double completeness { get; set; }
        public double clarity { get; set; }
        public double technical_precision { get; set; }
        public double overall_score { get; set; }
        public string feedback { get; set; } = string.Empty;
        public string? detailed_feedback { get; set; }
        public List<string>? identified_concepts { get; set; }
        public List<string>? missing_concepts { get; set; }
    }
}
