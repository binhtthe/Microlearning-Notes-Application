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
    /// Level 2 has only one question type: "Explain this content in your own words"
    /// No need for complex generation - it's always the same format
    /// </summary>
    public class Level2QuestionGenerationService : ILevel2QuestionGenerationService
    {
        private readonly IAtomRepository _atomRepository;
        private readonly Random _random;

        // Static question templates for Level 2 (all variations of "explain in your own words")
        private readonly string[] _questionTemplates = new[]
        {
            "Explain this content in your own words.",
            "Describe what you understand from this content.",
            "Summarize the main ideas and explain them clearly.",
            "How would you explain this to someone else?",
            "What are the key points? Explain them in detail.",
            "Rephrase this content to show your understanding.",
            "Explain the main concepts discussed here.",
            "Describe your understanding of this material."
        };

        private readonly string[] _guidanceTemplates = new[]
        {
            "Write a comprehensive explanation that demonstrates your understanding of the key concepts.",
            "Focus on the main ideas and explain them clearly in your own words.",
            "Provide a detailed response that shows you grasp the essential points.",
            "Demonstrate your comprehension by explaining the concepts thoroughly.",
            "Show your understanding by discussing the important elements in detail.",
            "Explain the content as if teaching it to someone who hasn't read it.",
            "Use your own words to demonstrate that you truly understand the material.",
            "Provide a clear explanation that captures the essence of the content."
        };

        public Level2QuestionGenerationService(IAtomRepository? atomRepository = null)
        {
            _atomRepository = atomRepository;
            _random = new Random();
        }

        public async Task<Level2QuestionResponse> GenerateLevel2QuestionAsync(
            string atomId,
            string atomContent,
            Level2QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Generating essay question for atom: {atomId}");

            try
            {
                // Level 2 uses atom content directly, not note paragraphs
                if (string.IsNullOrEmpty(atomContent))
                {
                    atomContent = await GetAtomContentAsync(atomId, context);
                }

                if (string.IsNullOrEmpty(atomContent))
                {
                    context.Logger.LogWarning($"[Level2] No atom content found for atom {atomId}, using fallback");
                    return GenerateFallbackQuestion(atomId);
                }

                // Generate static Level 2 question (no API call needed)
                var question = GenerateStaticLevel2Question(atomId, atomContent, preferences.LastQuestionStyle, context);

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
            // Level 2 now uses atom content directly, not note paragraphs
            // This method is kept for interface compatibility but delegates to GetAtomContentAsync
            return await GetAtomContentAsync(atomId, context);
        }

        public async Task<Level2QuestionResponse> CallLevel2QuestionGenerationApiAsync(
            string atomId,
            string noteParagraph,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            // This method is kept for interface compatibility but now uses static generation
            context.Logger.LogInformation($"[Level2] Using static question generation (no API call needed)");
            return await Task.FromResult(GenerateStaticLevel2Question(atomId, noteParagraph, lastQuestionStyle, context));
        }

        private async Task<string> GetAtomContentAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level2] Getting atom content for atom: {atomId}");

                if (_atomRepository != null)
                {
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom != null)
                    {
                        return atom.Content;
                    }
                }

                context.Logger.LogWarning($"[Level2] Could not retrieve atom content for atom {atomId}");
                return string.Empty;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error getting atom content: {ex.Message}");
                return string.Empty;
            }
        }

        private Level2QuestionResponse GenerateStaticLevel2Question(
            string atomId,
            string atomContent,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Generating static Level 2 question");

            // Select question template (avoid repetition if possible)
            var availableTemplates = _questionTemplates.ToList();
            if (!string.IsNullOrEmpty(lastQuestionStyle))
            {
                // Try to avoid similar question styles
                var filteredTemplates = availableTemplates.Where(t =>
                    !t.ToLower().Contains(lastQuestionStyle.ToLower().Split(' ').FirstOrDefault() ?? "")).ToList();
                if (filteredTemplates.Any())
                {
                    availableTemplates = filteredTemplates;
                }
            }

            var questionText = availableTemplates[_random.Next(availableTemplates.Count)];
            var guidance = _guidanceTemplates[_random.Next(_guidanceTemplates.Length)];

            // Extract key concepts from content (simple word extraction)
            var keyConcepts = ExtractKeyConceptsFromContent(atomContent);

            // Determine word count requirements based on content length
            var contentLength = atomContent?.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length ?? 0;
            var minWords = Math.Max(50, Math.Min(100, contentLength / 3));
            var maxCharacters = Math.Max(500, Math.Min(1500, (atomContent?.Length ?? 0) * 2));

            return new Level2QuestionResponse
            {
                AtomId = atomId,
                QuestionType = "essay",
                QuestionText = questionText,
                Hint = "Think about the main ideas and explain them clearly in your own words.",
                Guidance = guidance,
                Explanation = "Level 2 tests your understanding by asking you to explain concepts in your own words.",
                NoteParagraph = atomContent ?? string.Empty,
                ExampleAnswer = "A good answer should demonstrate understanding of the main concepts and explain them clearly in your own words.",
                MaxCharacters = maxCharacters,
                MinWords = minWords,
                KeyConcepts = keyConcepts
            };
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

        private List<string> ExtractKeyConceptsFromContent(string content)
        {
            if (string.IsNullOrEmpty(content))
                return new List<string>();

            // Simple key concept extraction - find important words/phrases
            var words = content.Split(' ', StringSplitOptions.RemoveEmptyEntries)
                              .Where(w => w.Length > 4) // Filter out short words
                              .Select(w => w.Trim('.', ',', '!', '?', ';', ':'))
                              .Where(w => !IsCommonWord(w))
                              .Distinct()
                              .Take(8) // Limit to 8 key concepts
                              .ToList();

            return words;
        }

        private bool IsCommonWord(string word)
        {
            var commonWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "the", "and", "that", "have", "for", "not", "with", "you", "this", "but", "his", "from", "they",
                "she", "her", "been", "than", "its", "who", "oil", "sit", "now", "find", "long", "down", "day",
                "did", "get", "has", "him", "old", "see", "two", "way", "may", "say", "each", "which", "their",
                "time", "will", "about", "would", "there", "could", "other", "after", "first", "well", "water",
                "very", "what", "know", "just", "where", "much", "some", "them", "these", "many", "then", "made",
                "also", "into", "over", "such", "only", "new", "years", "most", "any", "work", "part", "take",
                "place", "make", "end", "why", "turn", "here", "how", "show", "good", "give", "name", "through",
                "back", "much", "before", "move", "right", "too", "means", "old", "any", "same", "tell", "boy",
                "follow", "came", "want", "show", "also", "around", "form", "three", "small", "set", "put", "does",
                "another", "well", "large", "must", "big", "even", "such", "because", "turn", "here", "why", "ask",
                "went", "men", "read", "need", "land", "different", "home", "move", "try", "kind", "hand", "picture",
                "again", "change", "off", "play", "spell", "air", "away", "animal", "house", "point", "page", "letter",
                "mother", "answer", "found", "study", "still", "learn", "should", "America", "world"
            };

            return commonWords.Contains(word);
        }

    }
}
