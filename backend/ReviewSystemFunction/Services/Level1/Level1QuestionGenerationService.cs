using Amazon.Lambda.Core;
using Common.Responses;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    /// <summary>
    /// Implementation of Level 1 (Basic Recognition) question generation service
    /// Based on Level1Idea: Generate from atom content, 5 question types, avoid repetition
    /// </summary>
    public class Level1QuestionGenerationService : ILevel1QuestionGenerationService
    {
        private readonly List<string> _availableQuestionTypes = new()
        {
            "multiple_choice",
            "true_false", 
            "fill_in_the_blank",
            "matching",
            "flashcard"
        };

        private readonly Dictionary<string, List<string>> _synonyms = new()
        {
            ["print"] = new() { "display", "output", "show", "write" },
            ["screen"] = new() { "console", "terminal", "display", "monitor" },
            ["data"] = new() { "information", "content", "text", "values" },
            ["function"] = new() { "method", "procedure", "operation", "command" }
        };

        public async Task<LevelQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            Level1QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Generating question for atom: {atomId}");
            context.Logger.LogInformation($"[Level1] Atom content: {atomContent}");

            var keywords = ExtractKeywordsFromAtom(atomContent);

            // Use session history if available, otherwise fall back to simple selection
            var questionType = preferences.PreviousQuestionTypes.Any() ?
                SelectLevel1QuestionTypeWithSessionHistory(
                    _availableQuestionTypes,
                    preferences.PreviousQuestionTypes,
                    preferences.PreferredQuestionTypes,
                    preferences.DisabledQuestionTypes) :
                SelectLevel1QuestionType(
                    _availableQuestionTypes,
                    preferences.LastQuestionType,
                    preferences.PreferredQuestionTypes,
                    preferences.DisabledQuestionTypes);

            context.Logger.LogInformation($"[Level1] Selected question type: {questionType}");
            context.Logger.LogInformation($"[Level1] Extracted keywords: {string.Join(", ", keywords)}");

            var question = questionType switch
            {
                "multiple_choice" => GenerateMultipleChoiceQuestion(atomId, atomContent, keywords, preferences),
                "true_false" => GenerateTrueFalseQuestion(atomId, atomContent, keywords, preferences),
                "fill_in_the_blank" => GenerateFillInBlankQuestion(atomId, atomContent, keywords, preferences),
                "matching" => GenerateMatchingQuestion(atomId, atomContent, keywords, preferences),
                "flashcard" => GenerateFlashcardQuestion(atomId, atomContent, keywords, preferences),
                _ => GenerateMultipleChoiceQuestion(atomId, atomContent, keywords, preferences)
            };

            // Set Level 1 specific properties
            question.Level = 1;
            context.Logger.LogInformation($"[Level1] Generated question: {question.Question}");

            return await Task.FromResult(question);
        }

        public List<string> GetAvailableLevel1QuestionTypes()
        {
            return new List<string>(_availableQuestionTypes);
        }

        public string SelectLevel1QuestionType(
            List<string> availableTypes,
            string lastQuestionType,
            List<string> preferredTypes,
            List<string> disabledTypes)
        {
            // Filter out disabled types
            var filteredTypes = availableTypes.Where(t => !disabledTypes.Contains(t)).ToList();
            
            // If we have preferred types, use them
            if (preferredTypes.Any())
            {
                filteredTypes = filteredTypes.Where(t => preferredTypes.Contains(t)).ToList();
            }

            // Avoid repetition by removing last question type
            if (!string.IsNullOrEmpty(lastQuestionType))
            {
                var withoutLast = filteredTypes.Where(t => t != lastQuestionType).ToList();
                if (withoutLast.Any())
                {
                    filteredTypes = withoutLast;
                }
            }

            // Throw error if no options left after filtering
            if (!filteredTypes.Any())
            {
                throw new InvalidOperationException("No valid question types available after applying preferences and repetition avoidance");
            }

            // Random selection
            var random = new Random();
            return filteredTypes[random.Next(filteredTypes.Count)];
        }

        /// <summary>
        /// Enhanced question type selection that avoids session-specific repetition
        /// </summary>
        public string SelectLevel1QuestionTypeWithSessionHistory(
            List<string> availableTypes,
            List<string> previousQuestionTypes,
            List<string> preferredTypes,
            List<string> disabledTypes)
        {
            // Filter out disabled types
            var filteredTypes = availableTypes.Where(t => !disabledTypes.Contains(t)).ToList();

            // Apply preferred types filter if specified
            if (preferredTypes.Any())
            {
                filteredTypes = filteredTypes.Where(t => preferredTypes.Contains(t)).ToList();
            }

            // Avoid repetition by removing previously used question types in this session
            if (previousQuestionTypes.Any())
            {
                var withoutPrevious = filteredTypes.Where(t => !previousQuestionTypes.Contains(t)).ToList();
                if (withoutPrevious.Any())
                {
                    filteredTypes = withoutPrevious;
                }
                // If all types have been used, allow repetition but avoid the most recent one
                else if (previousQuestionTypes.Count > 0)
                {
                    var lastType = previousQuestionTypes.Last();
                    var withoutLast = filteredTypes.Where(t => t != lastType).ToList();
                    if (withoutLast.Any())
                    {
                        filteredTypes = withoutLast;
                    }
                }
            }

            // Throw error if no options left after filtering
            if (!filteredTypes.Any())
            {
                throw new InvalidOperationException("No valid question types available after applying preferences and repetition avoidance");
            }

            // Random selection
            var random = new Random();
            return filteredTypes[random.Next(filteredTypes.Count)];
        }

        public List<string> ExtractKeywordsFromAtom(string atomContent)
        {
            var keywords = new List<string>();

            // Extract function names (e.g., print(), input())
            var functionMatches = Regex.Matches(atomContent, @"`([^`]+)\(\)`", RegexOptions.IgnoreCase);
            foreach (Match match in functionMatches)
            {
                keywords.Add(match.Groups[1].Value);
            }

            // Extract quoted terms
            var quotedMatches = Regex.Matches(atomContent, @"`([^`]+)`", RegexOptions.IgnoreCase);
            foreach (Match match in quotedMatches)
            {
                if (!keywords.Contains(match.Groups[1].Value))
                {
                    keywords.Add(match.Groups[1].Value);
                }
            }

            // Extract important nouns and verbs
            var importantWords = new[] { "print", "display", "output", "screen", "console", "data", "function", "method" };
            foreach (var word in importantWords)
            {
                if (atomContent.Contains(word, StringComparison.OrdinalIgnoreCase) && !keywords.Contains(word))
                {
                    keywords.Add(word);
                }
            }

            return keywords.Take(5).ToList(); // Limit to top 5 keywords
        }

        public List<string> GenerateDistractors(string correctAnswer, string atomContent, int count)
        {
            var distractors = new List<string>();

            // Extract key terms from the content to generate contextual distractors
            var words = ExtractKeyTermsFromContent(atomContent, correctAnswer);

            // Generate variations and related terms
            foreach (var word in words.Take(count * 2)) // Take more than needed to have options
            {
                if (!word.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase) &&
                    !distractors.Contains(word, StringComparer.OrdinalIgnoreCase))
                {
                    distractors.Add(word);
                    if (distractors.Count >= count)
                        break;
                }
            }

            // Fill remaining slots with generic but contextual distractors if needed
            while (distractors.Count < count)
            {
                var genericOption = GenerateGenericDistractor(atomContent, distractors.Count + 1);
                if (!distractors.Contains(genericOption, StringComparer.OrdinalIgnoreCase))
                {
                    distractors.Add(genericOption);
                }
                else
                {
                    distractors.Add($"Alternative concept {distractors.Count + 1}");
                }
            }

            return distractors.Take(count).ToList();
        }

        private List<string> ExtractKeyTermsFromContent(string content, string correctAnswer)
        {
            var terms = new List<string>();

            // Split content into words and extract meaningful terms
            var words = content.Split(new char[] { ' ', '.', ',', ';', ':', '!', '?', '\n', '\r', '\t' },
                                    StringSplitOptions.RemoveEmptyEntries);

            // Look for capitalized words, technical terms, and important concepts
            foreach (var word in words)
            {
                var cleanWord = word.Trim('(', ')', '[', ']', '"', '\'');

                // Include words that are:
                // - Capitalized (likely proper nouns or important terms)
                // - Longer than 4 characters (likely meaningful)
                // - Not common words
                if (cleanWord.Length > 4 &&
                    !IsCommonWord(cleanWord) &&
                    !cleanWord.Equals(correctAnswer, StringComparison.OrdinalIgnoreCase))
                {
                    terms.Add(cleanWord);
                }
            }

            return terms.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        }

        private bool IsCommonWord(string word)
        {
            var commonWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her", "was", "one", "our", "out", "day", "get", "has", "him", "his", "how", "its", "may", "new", "now", "old", "see", "two", "who", "boy", "did", "does", "each", "from", "have", "here", "into", "like", "make", "many", "more", "must", "over", "said", "some", "time", "very", "what", "with", "word", "work", "would", "write", "your", "about", "after", "again", "before", "being", "could", "every", "first", "found", "great", "group", "hand", "help", "house", "just", "know", "large", "last", "left", "life", "little", "long", "made", "man", "most", "move", "much", "name", "need", "number", "other", "part", "place", "point", "right", "same", "seem", "small", "sound", "still", "such", "take", "tell", "thing", "think", "this", "those", "through", "turn", "want", "water", "way", "well", "went", "were", "where", "which", "while", "will", "without", "years", "young"
            };

            return commonWords.Contains(word);
        }

        private string GenerateGenericDistractor(string content, int index)
        {
            // Generate a generic but somewhat contextual distractor
            var contentWords = content.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var randomWord = contentWords.Where(w => w.Length > 3 && !IsCommonWord(w)).FirstOrDefault();

            if (!string.IsNullOrEmpty(randomWord))
            {
                return $"Related {randomWord.Trim('.', ',', ';', ':')}";
            }

            return $"Alternative concept {index}";
        }

        private LevelQuestionData GenerateMultipleChoiceQuestion(
            string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            var mainKeyword = keywords.FirstOrDefault();
            if (string.IsNullOrEmpty(mainKeyword))
            {
                throw new InvalidOperationException("No keywords could be extracted from the atom content for question generation");
            }
            var distractors = GenerateDistractors(mainKeyword, atomContent, 3);

            var options = new List<string> { mainKeyword };
            options.AddRange(distractors);
            options = options.OrderBy(x => Guid.NewGuid()).ToList();

            // Validation: Ensure correct answer is in options list
            if (!options.Any(option => option.Equals(mainKeyword, StringComparison.OrdinalIgnoreCase)))
            {
                // This should not happen with current logic, but add as safety check
                if (options.Count >= 4)
                {
                    options[options.Count - 1] = mainKeyword; // Replace last option
                }
                else
                {
                    options.Add(mainKeyword);
                }
                // Re-shuffle after fixing
                options = options.OrderBy(x => Guid.NewGuid()).ToList();
            }

            // Generate more specific question based on content and keywords
            var questionText = GenerateSpecificQuestion(atomContent, mainKeyword);

            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = "multiple_choice",
                Question = questionText,
                CorrectAnswer = mainKeyword,
                Options = options,
                Hint = preferences.ShowHints ? $"Look for the term '{mainKeyword}' in the content" : "",
                Guidance = $"The correct answer is '{mainKeyword}' based on the specific content provided."
            };
        }

        private LevelQuestionData GenerateTrueFalseQuestion(
            string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            var random = new Random();
            var isTrue = random.Next(2) == 0;

            string questionText;
            if (isTrue)
            {
                questionText = atomContent.Length > 100 ?
                    atomContent.Substring(0, 100) + "..." :
                    atomContent;
            }
            else
            {
                // Create a false statement by changing a key word
                var mainKeyword = keywords.FirstOrDefault();
                if (string.IsNullOrEmpty(mainKeyword))
                {
                    throw new InvalidOperationException("No keywords could be extracted from the atom content for question generation");
                }
                var synonym = GetRandomSynonym(mainKeyword);
                questionText = atomContent.Replace(mainKeyword, synonym, StringComparison.OrdinalIgnoreCase);
            }

            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = "true_false",
                Question = $"True or False: {questionText}",
                CorrectAnswer = isTrue.ToString().ToLower(),
                Hint = preferences.ShowHints ? "Check if the statement matches the original content" : "",
                Guidance = isTrue ? "This statement is true as it matches the content." : "This statement is false as it differs from the original content."
            };
        }

        private LevelQuestionData GenerateFillInBlankQuestion(
            string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            var mainKeyword = keywords.FirstOrDefault();
            if (string.IsNullOrEmpty(mainKeyword))
            {
                throw new InvalidOperationException("No keywords could be extracted from the atom content for question generation");
            }
            var questionText = atomContent.Replace(mainKeyword, "______", StringComparison.OrdinalIgnoreCase);
            var distractors = GenerateDistractors(mainKeyword, atomContent, 2);

            var options = new List<string> { mainKeyword };
            options.AddRange(distractors);
            options = options.OrderBy(x => Guid.NewGuid()).ToList();

            // Validation: Ensure correct answer is in options list
            if (!options.Any(option => option.Equals(mainKeyword, StringComparison.OrdinalIgnoreCase)))
            {
                if (options.Count >= 3)
                {
                    options[options.Count - 1] = mainKeyword; // Replace last option
                }
                else
                {
                    options.Add(mainKeyword);
                }
                // Re-shuffle after fixing
                options = options.OrderBy(x => Guid.NewGuid()).ToList();
            }

            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = "fill_in_the_blank",
                Question = questionText,
                CorrectAnswer = mainKeyword,
                Options = options,
                Hint = preferences.ShowHints ? $"The answer starts with '{mainKeyword[0]}'" : "",
                Guidance = $"The missing word is '{mainKeyword}' which is the key concept."
            };
        }

        private LevelQuestionData GenerateMatchingQuestion(
            string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            var mainKeyword = keywords.FirstOrDefault();
            if (string.IsNullOrEmpty(mainKeyword))
            {
                throw new InvalidOperationException("No keywords could be extracted from the atom content for question generation");
            }
            var description = ExtractDescriptionForKeyword(atomContent, mainKeyword);

            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = "matching",
                Question = $"Match the concept with its description: {mainKeyword}",
                CorrectAnswer = description,
                Options = new List<string> { description, "Incorrect description 1", "Incorrect description 2" },
                Hint = preferences.ShowHints ? "Look for the description that matches the concept" : "",
                Guidance = $"'{mainKeyword}' matches with '{description}' based on the content."
            };
        }

        private LevelQuestionData GenerateFlashcardQuestion(
            string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            var mainKeyword = keywords.FirstOrDefault();
            if (string.IsNullOrEmpty(mainKeyword))
            {
                throw new InvalidOperationException("No keywords could be extracted from the atom content for question generation");
            }

            // Generate specific flashcard questions instead of "main concept"
            var (frontText, backText) = GenerateSpecificFlashcard(atomContent, mainKeyword);

            return new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = "flashcard",
                Question = frontText,
                CorrectAnswer = backText,
                Front = frontText,
                Back = backText,
                Hint = preferences.ShowHints ? $"Think about '{mainKeyword}' and its role in the content" : "",
                Guidance = $"The answer is '{backText}' based on the content provided."
            };
        }

        private string GetRandomSynonym(string word)
        {
            if (_synonyms.ContainsKey(word.ToLower()))
            {
                var synonyms = _synonyms[word.ToLower()];
                var random = new Random();
                return synonyms[random.Next(synonyms.Count)];
            }
            return "alternative";
        }

        private string ExtractDescriptionForKeyword(string content, string keyword)
        {
            // Simple extraction - find sentence containing the keyword
            var sentences = content.Split('.', StringSplitOptions.RemoveEmptyEntries);
            var relevantSentence = sentences.FirstOrDefault(s =>
                s.Contains(keyword, StringComparison.OrdinalIgnoreCase));

            if (string.IsNullOrEmpty(relevantSentence))
            {
                throw new InvalidOperationException($"Could not extract description for keyword '{keyword}' from the content");
            }
            return relevantSentence.Trim();
        }

        private string GenerateSpecificQuestion(string content, string keyword)
        {
            // Generate more specific questions instead of "main concept" questions
            var questionTemplates = new[]
            {
                $"Which term is specifically mentioned in the content?",
                $"What is the key term that appears in this content?",
                $"Which of these terms is referenced in the content?",
                $"What specific concept is discussed?",
                $"Which term best represents what is described?",
                $"What is the primary term used in this content?",
                $"Which concept is specifically addressed?"
            };

            // If the keyword appears to be a function or method, use more specific templates
            if (keyword.Contains("()") || content.Contains($"{keyword}()"))
            {
                var functionTemplates = new[]
                {
                    $"Which function is mentioned in the content?",
                    $"What function is being described?",
                    $"Which method is referenced?",
                    $"What function call is shown?"
                };
                var random = new Random();
                return functionTemplates[random.Next(functionTemplates.Length)];
            }

            // If content seems to be about a process or action
            if (content.Contains("process") || content.Contains("step") || content.Contains("method"))
            {
                var processTemplates = new[]
                {
                    $"What process is being described?",
                    $"Which method is explained?",
                    $"What procedure is outlined?",
                    $"Which approach is discussed?"
                };
                var random = new Random();
                return processTemplates[random.Next(processTemplates.Length)];
            }

            // Default to general but specific templates
            var random2 = new Random();
            return questionTemplates[random2.Next(questionTemplates.Length)];
        }

        private (string front, string back) GenerateSpecificFlashcard(string content, string keyword)
        {
            // Generate specific flashcard questions instead of "main concept" questions

            // If the keyword appears to be a function or method
            if (keyword.Contains("()") || content.Contains($"{keyword}()"))
            {
                var front = $"What is '{keyword.Replace("()", "")}'?";
                var back = ExtractDescriptionForKeyword(content, keyword);
                return (front, back);
            }

            // If content seems to define or explain the keyword
            var sentences = content.Split('.', StringSplitOptions.RemoveEmptyEntries);
            var definitionSentence = sentences.FirstOrDefault(s =>
                s.Contains(keyword, StringComparison.OrdinalIgnoreCase) &&
                (s.Contains("is") || s.Contains("are") || s.Contains("means") || s.Contains("refers")));

            if (!string.IsNullOrEmpty(definitionSentence))
            {
                var front = $"Define '{keyword}'";
                var back = definitionSentence.Trim();
                return (front, back);
            }

            // If content describes a process or procedure
            if (content.Contains("step") || content.Contains("process") || content.Contains("method"))
            {
                var front = $"What does '{keyword}' involve?";
                var back = ExtractDescriptionForKeyword(content, keyword);
                return (front, back);
            }

            // Default specific question
            var defaultFront = $"What is '{keyword}'?";
            var defaultBack = ExtractDescriptionForKeyword(content, keyword);

            // If the extracted description is too generic, use the keyword itself
            if (defaultBack == $"Description for {keyword}" || defaultBack.Length < 10)
            {
                defaultBack = keyword;
            }

            return (defaultFront, defaultBack);
        }
    }
}
