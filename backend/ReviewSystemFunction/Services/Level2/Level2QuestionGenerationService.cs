using Amazon.Lambda.Core;
using Common.Responses;
using Common.Repositories;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// Implementation of Level 2 (Essay) question generation service
    /// Based on Level2Idea: Essay questions generated from note paragraphs using Python AI
    /// </summary>
    public class Level2QuestionGenerationService : ILevel2QuestionGenerationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level2QuestionGenerationApiUrl;
        private readonly IAtomRepository _atomRepository;

        public Level2QuestionGenerationService(IAtomRepository? atomRepository = null)
        {
            _httpClient = new HttpClient();
            _httpClient.Timeout = TimeSpan.FromSeconds(30);

            // Get the Python Lambda HTTP API URL from environment variable
            _level2QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL2_QUESTION_GENERATION_API_URL")
                ?? "https://your-level2-question-api-url.execute-api.region.amazonaws.com/generate-level2-question";

            _atomRepository = atomRepository;
        }

        public async Task<Level2QuestionResponse> GenerateLevel2QuestionAsync(
            string atomId,
            string noteParagraph,
            Level2QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Generating essay question for atom: {atomId}");

            try
            {
                // If note paragraph not provided, try to get it from atom
                if (string.IsNullOrEmpty(noteParagraph))
                {
                    noteParagraph = await GetNoteParagraphForAtomAsync(atomId, context);
                }

                if (string.IsNullOrEmpty(noteParagraph))
                {
                    context.Logger.LogWarning($"[Level2] No note paragraph found for atom {atomId}, using fallback");
                    return GenerateFallbackQuestion(atomId);
                }

                // Call Python Lambda function for question generation
                var question = await CallLevel2QuestionGenerationApiAsync(
                    atomId,
                    noteParagraph,
                    preferences.LastQuestionStyle,
                    context);

                context.Logger.LogInformation($"[Level2] Generated essay question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error generating question: {ex.Message}");
                return GenerateFallbackQuestion(atomId);
            }
        }

        public async Task<string> GetNoteParagraphForAtomAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Getting note paragraph for atom: {atomId}");

                if (_atomRepository != null)
                {
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom != null)
                    {
                        // Try to get the source note content
                        // For now, use atom content as fallback
                        // TODO: Implement proper note paragraph retrieval
                        return atom.Content;
                    }
                }

                context.Logger.LogWarning($"[Level2] Could not retrieve note paragraph for atom {atomId}");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error getting note paragraph: {ex.Message}");
                return null;
            }
        }

        public async Task<Level2QuestionResponse> CallLevel2QuestionGenerationApiAsync(
            string atomId,
            string noteParagraph,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Calling Python Lambda for question generation");

                // Prepare request payload
                var requestPayload = new
                {
                    atom_id = atomId,
                    note_paragraph = noteParagraph,
                    last_question_style = lastQuestionStyle
                };

                var jsonPayload = JsonConvert.SerializeObject(requestPayload);
                var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                // Call Python Lambda function
                var response = await _httpClient.PostAsync(_level2QuestionGenerationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[Level2] Python API error: {response.StatusCode} - {responseContent}");
                    return GenerateFallbackQuestion(atomId);
                }

                // Parse response
                var pythonResult = JsonConvert.DeserializeObject<dynamic>(responseContent);

                return new Level2QuestionResponse
                {
                    AtomId = atomId,
                    QuestionType = "essay",
                    QuestionText = pythonResult.question_text,
                    Hint = pythonResult.hint,
                    Guidance = pythonResult.guidance,
                    Explanation = pythonResult.explanation,
                    NoteParagraph = pythonResult.note_paragraph,
                    ExampleAnswer = pythonResult.example_answer,
                    MaxCharacters = pythonResult.max_characters,
                    MinWords = pythonResult.min_words,
                    KeyConcepts = pythonResult.key_concepts?.ToObject<List<string>>() ?? new List<string>()
                };

            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error calling Python API: {ex.Message}");
                return GenerateFallbackQuestion(atomId);
            }
        }

        private Level2QuestionResponse GenerateFallbackQuestion(string atomId)
        {
            return new Level2QuestionResponse
            {
                AtomId = atomId,
                QuestionType = "essay",
                QuestionText = "Explain the main concepts from this material in your own words.",
                Hint = "Focus on the key ideas and explain them clearly.",
                Guidance = "Write a comprehensive explanation that demonstrates your understanding.",
                Explanation = "Level 2 tests your understanding through essay responses.",
                NoteParagraph = "Content not available",
                ExampleAnswer = "A good answer should demonstrate understanding of the main concepts.",
                MaxCharacters = 1000,
                MinWords = 50,
                KeyConcepts = new List<string> { "main concept", "understanding" }
            };
        }

    }
}
