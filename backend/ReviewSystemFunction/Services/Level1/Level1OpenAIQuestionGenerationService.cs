using Amazon.Lambda.Core;
using Common.Responses;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    /// <summary>
    /// HTTP-based Level 1 question generation service that calls the Python OpenAI Lambda function
    /// This replaces the C# fallback service to provide meaningful, knowledge-rich questions
    /// </summary>
    public class Level1OpenAIQuestionGenerationService : ILevel1QuestionGenerationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level1QuestionGenerationApiUrl;

        public Level1OpenAIQuestionGenerationService()
        {
            _httpClient = new HttpClient();
            _httpClient.Timeout = TimeSpan.FromSeconds(30);

            // Get the Python Lambda HTTP API URL from environment variable
            _level1QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_GENERATION_API_URL")
                ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level1/generate-question";
        }

        public async Task<LevelQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            Level1QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1OpenAI] Generating Level 1 question for atom: {atomId} using Python OpenAI service");

            try
            {
                // Call Python Lambda function for question generation
                var question = await CallLevel1QuestionGenerationApiAsync(
                    atomId,
                    atomContent,
                    preferences.LastQuestionType,
                    preferences.PreferredQuestionTypes,
                    context);

                context.Logger.LogInformation($"[Level1OpenAI] Generated {question.QuestionType} question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1OpenAI] Error generating Level 1 question: {ex.Message}");
                context.Logger.LogError($"[Level1OpenAI] Full exception: {ex}");
                
                // Re-throw the exception instead of falling back to ensure we get meaningful questions
                throw new InvalidOperationException($"Failed to generate meaningful Level 1 question using OpenAI service: {ex.Message}", ex);
            }
        }

        private async Task<LevelQuestionData> CallLevel1QuestionGenerationApiAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredQuestionTypes,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1OpenAI] Calling Python OpenAI Lambda for question generation");
                context.Logger.LogInformation($"[Level1OpenAI] API URL: {_level1QuestionGenerationApiUrl}");
                context.Logger.LogInformation($"[Level1OpenAI] Preferred question types: [{string.Join(", ", preferredQuestionTypes ?? new List<string>())}]");

                // Prepare request payload matching the Python Lambda function's expected format
                var requestPayload = new
                {
                    atomId = atomId,
                    content = atomContent,
                    level = 1,
                    lastQuestionType = lastQuestionType,
                    preferredQuestionTypes = preferredQuestionTypes ?? new List<string>()
                };

                var jsonPayload = JsonConvert.SerializeObject(requestPayload);
                var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"[Level1OpenAI] Request payload: {jsonPayload}");

                // Call Python Lambda function
                var response = await _httpClient.PostAsync(_level1QuestionGenerationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                context.Logger.LogInformation($"[Level1OpenAI] Response status: {response.StatusCode}");
                context.Logger.LogInformation($"[Level1OpenAI] Response content: {responseContent}");

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[Level1OpenAI] Python API error: {response.StatusCode} - {responseContent}");
                    throw new HttpRequestException($"OpenAI API returned error: {response.StatusCode} - {responseContent}");
                }

                // Parse response from Python Lambda
                var pythonResult = JsonConvert.DeserializeObject<dynamic>(responseContent);

                // Convert Python response to C# LevelQuestionData format
                var questionData = new LevelQuestionData
                {
                    Level = 1,
                    AtomId = atomId,
                    QuestionType = pythonResult.questionType?.ToString() ?? "multiple_choice",
                    Question = pythonResult.questionText?.ToString() ?? pythonResult.text?.ToString() ?? "",
                    CorrectAnswer = pythonResult.correctAnswer?.ToString() ?? "",
                    Hint = pythonResult.hint?.ToString() ?? "",
                    Guidance = pythonResult.guidance?.ToString() ?? ""
                };

                // Handle different question types
                if (pythonResult.options != null)
                {
                    questionData.Options = pythonResult.options.ToObject<List<string>>() ?? new List<string>();
                }

                if (pythonResult.front != null && pythonResult.back != null)
                {
                    questionData.Front = pythonResult.front.ToString();
                    questionData.Back = pythonResult.back.ToString();
                }

                if (pythonResult.pairs != null)
                {
                    // Handle matching questions - convert pairs to QuestionPair objects
                    var pairs = pythonResult.pairs.ToObject<List<dynamic>>();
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

                context.Logger.LogInformation($"[Level1OpenAI] Successfully converted Python response to LevelQuestionData");
                context.Logger.LogInformation($"[Level1OpenAI] Question type: {questionData.QuestionType}");
                context.Logger.LogInformation($"[Level1OpenAI] Question text: {questionData.Question}");

                return questionData;

            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1OpenAI] CRITICAL: Python Lambda API call failed: {ex.Message}");
                context.Logger.LogError($"[Level1OpenAI] API URL: {_level1QuestionGenerationApiUrl}");
                context.Logger.LogError($"[Level1OpenAI] Request details - AtomId: {atomId}, PreferredTypes: [{string.Join(", ", preferredQuestionTypes)}]");
                context.Logger.LogError($"[Level1OpenAI] Full exception: {ex}");
                context.Logger.LogError($"[Level1OpenAI] This will trigger C# fallback generation!");
                throw;
            }
        }

        public List<string> GetAvailableLevel1QuestionTypes()
        {
            return new List<string>
            {
                "multiple_choice",
                "true_false",
                "fill_in_blank",
                "flashcard",
                "matching"
            };
        }

        public string SelectLevel1QuestionType(
            List<string> availableTypes,
            string lastQuestionType,
            List<string> preferredTypes,
            List<string> disabledTypes)
        {
            // Filter out disabled types
            var validTypes = availableTypes.Where(t => !disabledTypes.Contains(t)).ToList();

            // If preferred types are specified, use only those
            if (preferredTypes.Any())
            {
                validTypes = validTypes.Where(t => preferredTypes.Contains(t)).ToList();
            }

            // Avoid repetition if possible
            if (!string.IsNullOrEmpty(lastQuestionType) && validTypes.Count > 1)
            {
                validTypes = validTypes.Where(t => t != lastQuestionType).ToList();
            }

            // Return random selection or fallback
            if (validTypes.Any())
            {
                var random = new Random();
                return validTypes[random.Next(validTypes.Count)];
            }

            return "multiple_choice"; // Fallback
        }

        public List<string> ExtractKeywordsFromAtom(string atomContent)
        {
            // Simple keyword extraction - the Python OpenAI service handles the real analysis
            var words = atomContent.Split(new char[] { ' ', '.', ',', ';', ':', '!', '?', '\n', '\r', '\t' },
                                        StringSplitOptions.RemoveEmptyEntries);

            var keywords = words
                .Where(word => word.Length > 3)
                .Where(word => !IsCommonWord(word))
                .Take(5)
                .ToList();

            return keywords;
        }

        public List<string> GenerateDistractors(string correctAnswer, string atomContent, int count)
        {
            // Simple distractor generation - the Python OpenAI service handles the real generation
            var words = ExtractKeywordsFromAtom(atomContent);
            var distractors = words
                .Where(word => !word.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase))
                .Take(count)
                .ToList();

            // Fill with generic distractors if needed
            while (distractors.Count < count)
            {
                distractors.Add($"Alternative option {distractors.Count + 1}");
            }

            return distractors;
        }

        private bool IsCommonWord(string word)
        {
            var commonWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "the", "and", "for", "are", "with", "this", "that", "from", "they", "have", "been", "will", "can", "all", "any", "may", "use", "used", "using"
            };
            return commonWords.Contains(word);
        }

        public void Dispose()
        {
            _httpClient?.Dispose();
        }
    }
}
