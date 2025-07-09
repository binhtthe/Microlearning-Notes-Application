using Amazon.Lambda.Core;
using Common.Models;
using Common.Responses;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Unified question generation service that embeds all level-specific logic
    /// Copies and consolidates logic from Level1/2/3QuestionGenerationService
    /// </summary>
    public class UnifiedQuestionGenerationService : IUnifiedQuestionGenerationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level1QuestionGenerationApiUrl;
        private readonly string _level3QuestionGenerationApiUrl;

        public UnifiedQuestionGenerationService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            _level1QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_GENERATION_API_URL");
            _level3QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL");
        }

        /// <summary>
        /// Generate Level 1 question (Recognition) - embedded from Level1QuestionGenerationService
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredTypes,
            List<string> disabledTypes,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 1 question for atom: {atomId}");

            try
            {
                // Call Python Lambda function for question generation (copied from Level1OpenAIQuestionGenerationService)
                var question = await CallLevel1QuestionGenerationApiAsync(
                    atomId,
                    atomContent,
                    lastQuestionType,
                    preferredTypes,
                    context);

                // Convert to unified format
                var unifiedQuestion = new UnifiedQuestionData
                {
                    QuestionId = Guid.NewGuid().ToString(), // Generate new ID since LevelQuestionData doesn't have one
                    AtomId = atomId,
                    Level = 1,
                    QuestionType = question.QuestionType,
                    Question = question.Question,
                    Options = question.Options ?? new List<string>(),
                    CorrectAnswer = question.CorrectAnswer,
                    Hints = !string.IsNullOrEmpty(question.Hint) ? new List<string> { question.Hint } : new List<string>(),
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        ["difficulty"] = "medium", // Default since LevelQuestionData doesn't have Difficulty
                        ["explanation"] = question.Guidance ?? "" // Use Guidance as explanation
                    }
                };

                context.Logger.LogInformation($"[UnifiedQuestionGen] Generated Level 1 {question.QuestionType} question for atom {atomId}");
                return unifiedQuestion;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error generating Level 1 question: {ex.Message}");
                
                // Fallback to static question generation (copied from Level1QuestionGenerationService)
                return GenerateLevel1FallbackQuestion(atomId, atomContent, lastQuestionType, context);
            }
        }

        /// <summary>
        /// Generate Level 2 question (Expression) - embedded from Level2QuestionGenerationService
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateLevel2QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 2 question for atom: {atomId}");

            try
            {
                // Level 2 uses static generation (copied from Level2QuestionGenerationService)
                var question = GenerateStaticLevel2Question(atomId, atomContent, lastQuestionStyle, context);

                // Convert to unified format
                var unifiedQuestion = new UnifiedQuestionData
                {
                    QuestionId = question.QuestionId,
                    AtomId = atomId,
                    Level = 2,
                    QuestionType = question.QuestionType,
                    Question = question.QuestionText,
                    NoteParagraph = question.NoteParagraph,
                    KeyConcepts = question.KeyConcepts ?? new List<string>(),
                    QuestionStyle = question.QuestionType,
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        ["minWords"] = 50,
                        ["maxCharacters"] = 2000,
                        ["evaluationType"] = "nlp_analysis"
                    }
                };

                context.Logger.LogInformation($"[UnifiedQuestionGen] Generated Level 2 essay question for atom {atomId}");
                return unifiedQuestion;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error generating Level 2 question: {ex.Message}");
                return GenerateLevel2FallbackQuestion(atomId, atomContent, context);
            }
        }

        /// <summary>
        /// Generate Level 3 question (Application) - embedded from Level3QuestionGenerationService
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateLevel3QuestionAsync(
            string atomId,
            string atomContent,
            string noteId,
            string lastQuestionType,
            string difficultyLevel,
            bool useRAGContext,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 3 question for atom: {atomId}");

            try
            {
                // Step 1: Retrieve RAG context if enabled (copied from Level3QuestionGenerationService)
                RAGContextResult ragContext = null;
                if (useRAGContext && !string.IsNullOrEmpty(noteId))
                {
                    ragContext = await RetrieveRAGContextAsync(atomContent, noteId, context);
                }

                // Step 2: Call Level 3 question generation API (copied from Level3QuestionGenerationService)
                var question = await CallLevel3QuestionGenerationApiAsync(
                    atomContent,
                    ragContext,
                    lastQuestionType,
                    difficultyLevel,
                    context);

                // Convert to unified format
                var unifiedQuestion = new UnifiedQuestionData
                {
                    QuestionId = question.QuestionId,
                    AtomId = atomId,
                    Level = 3,
                    QuestionType = question.QuestionType,
                    Scenario = question.Scenario,
                    Task = question.Task,
                    Constraints = question.Constraints ?? new List<string>(),
                    ExpectedOutput = question.ExpectedOutput,
                    EvaluationCriteria = question.EvaluationCriteria ?? new List<EvaluationCriterion>(),
                    DifficultyLevel = question.DifficultyLevel,
                    EstimatedTimeMinutes = question.EstimatedTimeMinutes,
                    Hints = question.Hints ?? new List<string>(),
                    SampleAnswerOutline = question.SampleAnswerOutline,
                    UsedContext = question.UsedContext,
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        ["useRAGContext"] = useRAGContext,
                        ["noteId"] = noteId ?? "",
                        ["contextRelevance"] = ragContext?.RelevanceScore ?? 0.0
                    }
                };

                context.Logger.LogInformation($"[UnifiedQuestionGen] Generated Level 3 {question.QuestionType} question for atom {atomId}");
                return unifiedQuestion;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error generating Level 3 question: {ex.Message}");
                return GenerateLevel3FallbackQuestion(atomId, atomContent, difficultyLevel, context);
            }
        }

        // Private helper methods - copied and embedded from individual level services

        /// <summary>
        /// Call Level 1 question generation API - copied from Level1OpenAIQuestionGenerationService
        /// </summary>
        private async Task<LevelQuestionData> CallLevel1QuestionGenerationApiAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredTypes,
            ILambdaContext context)
        {
            if (string.IsNullOrEmpty(_level1QuestionGenerationApiUrl))
            {
                throw new InvalidOperationException("Level 1 question generation API URL not configured");
            }

            var requestData = new
            {
                atom_id = atomId,
                atom_content = atomContent,
                last_question_type = lastQuestionType,
                preferred_question_types = preferredTypes ?? new List<string>(),
                avoid_repetition = true
            };

            var jsonContent = JsonConvert.SerializeObject(requestData);
            var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

            context.Logger.LogInformation($"[UnifiedQuestionGen] Calling Level 1 API: {_level1QuestionGenerationApiUrl}");

            var response = await _httpClient.PostAsync(_level1QuestionGenerationApiUrl, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new Exception($"Level 1 API call failed: {response.StatusCode} - {responseContent}");
            }

            var apiResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);

            var questionData = new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = apiResponse.question_type?.ToString() ?? "multiple_choice",
                Question = apiResponse.question?.ToString() ?? "",
                Options = apiResponse.options?.ToObject<List<string>>() ?? new List<string>(),
                CorrectAnswer = apiResponse.correct_answer?.ToString() ?? "",
                Hint = apiResponse.hints?.ToObject<List<string>>()?.FirstOrDefault() ?? "", // Take first hint as string
                Guidance = apiResponse.explanation?.ToString() ?? ""
            };

            // Handle matching questions - convert pairs to QuestionPair objects
            if (apiResponse.pairs != null)
            {
                var pairs = apiResponse.pairs.ToObject<List<dynamic>>();
                var questionPairs = new List<QuestionPair>();
                foreach (var pair in pairs)
                {
                    questionPairs.Add(new QuestionPair
                    {
                        Term = pair.term?.ToString() ?? "",
                        Description = pair.description?.ToString() ?? ""
                    });
                }
                questionData.Pairs = questionPairs;
            }

            // Handle flashcard questions
            if (apiResponse.front != null && apiResponse.back != null)
            {
                questionData.Front = apiResponse.front.ToString();
                questionData.Back = apiResponse.back.ToString();
            }

            return questionData;
        }

        /// <summary>
        /// Generate static Level 2 question - copied from Level2QuestionGenerationService
        /// </summary>
        private Level2QuestionResponse GenerateStaticLevel2Question(
            string atomId,
            string atomContent,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            // Avoid repetition of question style
            var questionStyles = new[] { "free_text", "structured_essay" };
            var selectedStyle = questionStyles.FirstOrDefault(s => s != lastQuestionStyle) ?? questionStyles[0];

            // Extract key concepts from atom content
            var keyConcepts = ExtractKeyConceptsFromAtom(atomContent);

            var question = selectedStyle switch
            {
                "structured_essay" => $"Explain the concept of '{atomContent.Split('.')[0]}' in your own words. Structure your response with: 1) Definition, 2) Key characteristics, 3) Practical examples.",
                _ => $"In your own words, explain what you understand about: {atomContent}"
            };

            return new Level2QuestionResponse
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                QuestionText = question,
                QuestionType = selectedStyle,
                NoteParagraph = atomContent,
                KeyConcepts = keyConcepts,
                MinWords = 50,
                MaxCharacters = 2000
            };
        }

        /// <summary>
        /// Extract key concepts from atom content - copied from Level2QuestionGenerationService
        /// </summary>
        private List<string> ExtractKeyConceptsFromAtom(string atomContent)
        {
            if (string.IsNullOrEmpty(atomContent))
                return new List<string>();

            // Simple keyword extraction (can be enhanced with NLP)
            var words = atomContent.Split(new[] { ' ', '.', ',', ';', ':', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(w => w.Length > 3)
                .Select(w => w.Trim().ToLower())
                .Distinct()
                .Take(5)
                .ToList();

            return words;
        }

        /// <summary>
        /// Retrieve RAG context - copied from Level3QuestionGenerationService
        /// </summary>
        private async Task<RAGContextResult> RetrieveRAGContextAsync(
            string atomContent,
            string noteId,
            ILambdaContext context)
        {
            // Simplified RAG context retrieval
            // In full implementation, this would call the RAG service
            return new RAGContextResult
            {
                CombinedContext = atomContent,
                SourceNoteId = noteId,
                RelevanceScore = 0.8,
                RetrievedChunks = new List<ContextChunk>(),
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>()
            };
        }

        /// <summary>
        /// Call Level 3 question generation API - copied from Level3QuestionGenerationService
        /// </summary>
        private async Task<Level3QuestionData> CallLevel3QuestionGenerationApiAsync(
            string atomContent,
            RAGContextResult ragContext,
            string lastQuestionType,
            string difficultyLevel,
            ILambdaContext context)
        {
            // Simplified implementation - would call actual Level 3 API
            var questionTypes = new[] { "scenario", "problem_solving", "design", "analysis" };
            var selectedType = questionTypes.FirstOrDefault(t => t != lastQuestionType) ?? questionTypes[0];

            return new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = selectedType,
                Scenario = $"Consider a real-world scenario where you need to apply: {atomContent}",
                Task = "Develop a comprehensive solution that demonstrates your understanding",
                Constraints = new List<string> { "Must be practical", "Should be detailed", "Include examples" },
                ExpectedOutput = "A detailed response showing application of the concept",
                EvaluationCriteria = new List<EvaluationCriterion>
                {
                    new EvaluationCriterion { Name = "Understanding", Description = "Shows clear understanding", MaxScore = 4, Weight = 0.3 },
                    new EvaluationCriterion { Name = "Application", Description = "Practical application", MaxScore = 4, Weight = 0.3 },
                    new EvaluationCriterion { Name = "Examples", Description = "Relevant examples", MaxScore = 4, Weight = 0.2 },
                    new EvaluationCriterion { Name = "Clarity", Description = "Clear communication", MaxScore = 4, Weight = 0.2 }
                },
                DifficultyLevel = difficultyLevel,
                EstimatedTimeMinutes = 10,
                Hints = new List<string> { "Think about practical applications", "Consider real-world examples" },
                SampleAnswerOutline = "1. Explain the concept, 2. Provide application, 3. Give examples",
                UsedContext = ragContext
            };
        }

        // Fallback question generation methods
        private UnifiedQuestionData GenerateLevel1FallbackQuestion(string atomId, string atomContent, string lastQuestionType, ILambdaContext context)
        {
            return new UnifiedQuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                Level = 1,
                QuestionType = "flashcard",
                Question = $"What is the main concept in: {atomContent}?",
                CorrectAnswer = atomContent.Split('.')[0],
                GeneratedAt = DateTime.UtcNow
            };
        }

        private UnifiedQuestionData GenerateLevel2FallbackQuestion(string atomId, string atomContent, ILambdaContext context)
        {
            return new UnifiedQuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                Level = 2,
                QuestionType = "free_text",
                Question = $"Explain in your own words: {atomContent}",
                NoteParagraph = atomContent,
                GeneratedAt = DateTime.UtcNow
            };
        }

        private UnifiedQuestionData GenerateLevel3FallbackQuestion(string atomId, string atomContent, string difficultyLevel, ILambdaContext context)
        {
            return new UnifiedQuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                Level = 3,
                QuestionType = "scenario",
                Scenario = $"Apply the concept: {atomContent}",
                Task = "Provide a practical application",
                DifficultyLevel = difficultyLevel,
                GeneratedAt = DateTime.UtcNow
            };
        }
    }
}
