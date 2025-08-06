using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Common.Services
{
    /// <summary>
    /// Enhanced title generation service with semantic awareness and domain-specific intelligence
    /// </summary>
    public class EnhancedTitleGenerationService
    {
        private const int MAX_TITLE_LENGTH = 50;
        private const int MIN_MEANINGFUL_LENGTH = 10;
        private const int FALLBACK_WORD_COUNT = 8;

        // Domain-specific keywords for better title extraction
        private readonly Dictionary<string, string[]> _domainKeywords = new()
        {
            ["technology"] = ["algorithm", "machine learning", "AI", "artificial intelligence", "neural network", "deep learning", "programming", "software", "API", "database", "framework"],
            ["science"] = ["theorem", "hypothesis", "experiment", "research", "analysis", "study", "theory", "principle", "law", "formula", "equation"],
            ["mathematics"] = ["equation", "formula", "theorem", "proof", "calculus", "algebra", "geometry", "statistics", "probability", "function"],
            ["education"] = ["learn", "study", "concept", "principle", "lesson", "tutorial", "guide", "introduction", "fundamentals", "basics"],
            ["business"] = ["strategy", "market", "revenue", "customer", "sales", "marketing", "management", "leadership", "planning", "analysis"],
            ["health"] = ["treatment", "diagnosis", "symptoms", "medicine", "therapy", "health", "medical", "clinical", "patient", "disease"],
            ["finance"] = ["investment", "portfolio", "trading", "market", "stock", "bond", "financial", "economics", "budget", "profit"]
        };

        // Common academic and technical patterns
        private readonly Dictionary<string, string> _titlePatterns = new()
        {
            [@"introduction to (.+?)(?:\.|$)"] = "Introduction to {0}",
            [@"(.+?) tutorial"] = "{0} Tutorial",
            [@"how to (.+?)(?:\.|$)"] = "How to {0}",
            [@"(.+?) guide"] = "{0} Guide",
            [@"understanding (.+?)(?:\.|$)"] = "Understanding {0}",
            [@"(.+?) fundamentals"] = "{0} Fundamentals",
            [@"(.+?) overview"] = "{0} Overview",
            [@"(.+?) principles"] = "{0} Principles"
        };

        /// <summary>
        /// Generate a meaningful title from content using enhanced semantic analysis
        /// </summary>
        public string GenerateTitleFromContent(string content, string contentType = "general")
        {
            if (string.IsNullOrWhiteSpace(content))
            {
                return GetDefaultTitle(contentType);
            }

            // Strip HTML tags first
            var cleanContent = StripHtmlTags(content);
            
            if (string.IsNullOrWhiteSpace(cleanContent))
            {
                return GetDefaultTitle(contentType);
            }

            // Try enhanced extraction strategies in order of preference
            var title = TryExtractFromPatterns(cleanContent) ??
                       TryExtractFromKeywords(cleanContent) ??
                       TryExtractFromFirstSentence(cleanContent) ??
                       TryExtractFromFirstLine(cleanContent) ??
                       TryExtractFromFirstWords(cleanContent) ??
                       GetDefaultTitle(contentType);

            return title;
        }

        /// <summary>
        /// Try to extract title using common academic/technical patterns
        /// </summary>
        private string TryExtractFromPatterns(string content)
        {
            var lowerContent = content.ToLowerInvariant();
            
            foreach (var pattern in _titlePatterns)
            {
                var match = Regex.Match(lowerContent, pattern.Key, RegexOptions.IgnoreCase);
                if (match.Success && match.Groups.Count > 1)
                {
                    var extractedTopic = match.Groups[1].Value.Trim();
                    if (extractedTopic.Length >= 3 && extractedTopic.Length <= 30)
                    {
                        var title = string.Format(pattern.Value, CapitalizeWords(extractedTopic));
                        if (title.Length <= MAX_TITLE_LENGTH)
                        {
                            return title;
                        }
                    }
                }
            }

            return null;
        }

        /// <summary>
        /// Try to extract title based on domain-specific keywords
        /// </summary>
        private string TryExtractFromKeywords(string content)
        {
            var lowerContent = content.ToLowerInvariant();
            var words = content.Split(new[] { ' ', '\t', '\n', '\r', '.', ',', ';', ':', '!', '?' }, 
                                    StringSplitOptions.RemoveEmptyEntries);

            // Find the most relevant domain
            var domainScores = new Dictionary<string, int>();
            foreach (var domain in _domainKeywords)
            {
                var score = domain.Value.Count(keyword => lowerContent.Contains(keyword.ToLowerInvariant()));
                if (score > 0)
                {
                    domainScores[domain.Key] = score;
                }
            }

            if (!domainScores.Any()) return null;

            var topDomain = domainScores.OrderByDescending(x => x.Value).First();
            var domainKeywords = _domainKeywords[topDomain.Key];

            // Find sentences containing the most domain keywords
            var sentences = SplitIntoSentences(content);
            var bestSentence = sentences
                .Select(sentence => new
                {
                    Sentence = sentence,
                    Score = domainKeywords.Count(keyword => 
                        sentence.ToLowerInvariant().Contains(keyword.ToLowerInvariant()))
                })
                .Where(x => x.Score > 0)
                .OrderByDescending(x => x.Score)
                .FirstOrDefault();

            if (bestSentence != null)
            {
                return ExtractTitleFromSentence(bestSentence.Sentence, domainKeywords);
            }

            return null;
        }

        /// <summary>
        /// Extract title from a sentence focusing on domain keywords
        /// </summary>
        private string ExtractTitleFromSentence(string sentence, string[] keywords)
        {
            var words = sentence.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
            var titleWords = new List<string>();
            var foundKeyword = false;

            foreach (var word in words)
            {
                var cleanWord = Regex.Replace(word, @"[^\w\s-]", "").Trim();
                if (string.IsNullOrEmpty(cleanWord)) continue;

                titleWords.Add(cleanWord);
                
                // Check if this word is a keyword
                if (keywords.Any(k => k.ToLowerInvariant().Contains(cleanWord.ToLowerInvariant()) ||
                                     cleanWord.ToLowerInvariant().Contains(k.ToLowerInvariant())))
                {
                    foundKeyword = true;
                }

                // Stop if we have enough words and found at least one keyword
                var currentTitle = string.Join(" ", titleWords);
                if (foundKeyword && currentTitle.Length >= MIN_MEANINGFUL_LENGTH && 
                    (currentTitle.Length >= 20 || titleWords.Count >= 4))
                {
                    if (currentTitle.Length <= MAX_TITLE_LENGTH)
                    {
                        return CapitalizeWords(currentTitle);
                    }
                    else
                    {
                        return TruncateAtWordBoundary(currentTitle, MAX_TITLE_LENGTH);
                    }
                }
            }

            return null;
        }

        /// <summary>
        /// Split content into sentences for analysis
        /// </summary>
        private string[] SplitIntoSentences(string content)
        {
            return Regex.Split(content, @"(?<=[.!?])\s+")
                       .Where(s => !string.IsNullOrWhiteSpace(s))
                       .ToArray();
        }

        /// <summary>
        /// Try to extract title from the first complete sentence
        /// </summary>
        private string TryExtractFromFirstSentence(string content)
        {
            var sentenceMatch = Regex.Match(content.Trim(), @"^[^.!?]*[.!?]");
            
            if (sentenceMatch.Success)
            {
                var sentence = sentenceMatch.Value.Trim();
                sentence = Regex.Replace(sentence, @"[.!?]+$", "").Trim();
                
                if (sentence.Length >= MIN_MEANINGFUL_LENGTH && sentence.Length <= MAX_TITLE_LENGTH)
                {
                    return CapitalizeWords(sentence);
                }
                
                if (sentence.Length > MAX_TITLE_LENGTH)
                {
                    return TruncateAtWordBoundary(sentence, MAX_TITLE_LENGTH);
                }
            }

            return null;
        }

        /// <summary>
        /// Try to extract title from the first line
        /// </summary>
        private string TryExtractFromFirstLine(string content)
        {
            var firstLine = content.Split(new[] { '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries)
                                  .FirstOrDefault()?.Trim();

            if (!string.IsNullOrEmpty(firstLine) && 
                firstLine.Length >= MIN_MEANINGFUL_LENGTH && 
                firstLine.Length <= MAX_TITLE_LENGTH)
            {
                return CapitalizeWords(firstLine);
            }

            if (!string.IsNullOrEmpty(firstLine) && firstLine.Length > MAX_TITLE_LENGTH)
            {
                return TruncateAtWordBoundary(firstLine, MAX_TITLE_LENGTH);
            }

            return null;
        }

        /// <summary>
        /// Try to extract title from the first few words
        /// </summary>
        private string TryExtractFromFirstWords(string content)
        {
            var words = content.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries)
                              .Take(FALLBACK_WORD_COUNT)
                              .ToArray();

            if (words.Length == 0) return null;

            var title = string.Join(" ", words);
            
            if (title.Length <= MAX_TITLE_LENGTH)
            {
                return CapitalizeWords(title);
            }

            return TruncateAtWordBoundary(title, MAX_TITLE_LENGTH);
        }

        /// <summary>
        /// Capitalize words appropriately for titles
        /// </summary>
        private string CapitalizeWords(string text)
        {
            if (string.IsNullOrEmpty(text)) return text;

            var words = text.Split(' ');
            var capitalizedWords = words.Select((word, index) =>
            {
                if (string.IsNullOrEmpty(word)) return word;
                
                // Always capitalize first and last word
                if (index == 0 || index == words.Length - 1)
                {
                    return char.ToUpper(word[0]) + word.Substring(1).ToLower();
                }
                
                // Don't capitalize small words unless they're important
                var lowerWord = word.ToLower();
                if (new[] { "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by" }.Contains(lowerWord))
                {
                    return lowerWord;
                }
                
                return char.ToUpper(word[0]) + word.Substring(1).ToLower();
            });

            return string.Join(" ", capitalizedWords);
        }

        /// <summary>
        /// Truncate text at word boundary and add ellipsis if needed
        /// </summary>
        private string TruncateAtWordBoundary(string text, int maxLength)
        {
            if (text.Length <= maxLength) return text;

            var truncateLength = maxLength - 3;
            var truncated = text.Substring(0, Math.Min(truncateLength, text.Length));
            
            var lastSpace = truncated.LastIndexOf(' ');
            if (lastSpace > maxLength / 2)
            {
                truncated = truncated.Substring(0, lastSpace);
            }

            return truncated.Trim() + "...";
        }

        /// <summary>
        /// Strip HTML tags from content
        /// </summary>
        private string StripHtmlTags(string content)
        {
            if (string.IsNullOrWhiteSpace(content)) return content;

            var htmlTagPattern = @"<[^>]*>";
            var strippedContent = Regex.Replace(content, htmlTagPattern, "");
            strippedContent = Regex.Replace(strippedContent, @"\s+", " ");
            
            return strippedContent.Trim();
        }

        /// <summary>
        /// Get default title based on content type
        /// </summary>
        private string GetDefaultTitle(string contentType)
        {
            return contentType.ToLowerInvariant() switch
            {
                "note" => "Untitled Note",
                "atom" => "Untitled Atom",
                "concept" => "Untitled Concept",
                _ => "Untitled Document"
            };
        }

        /// <summary>
        /// Validate if a title is meaningful
        /// </summary>
        public bool IsMeaningfulTitle(string title, string contentType = "general")
        {
            if (string.IsNullOrWhiteSpace(title)) return false;

            var cleanTitle = title.Trim().ToLowerInvariant();
            
            var placeholderTitles = new[] 
            { 
                "untitled", "untitled note", "untitled document", "untitled atom", "untitled concept",
                "new note", "new document", "new atom", "new concept",
                "note", "document", "atom", "concept"
            };

            return !placeholderTitles.Contains(cleanTitle) && cleanTitle.Length >= 3;
        }
    }
}
