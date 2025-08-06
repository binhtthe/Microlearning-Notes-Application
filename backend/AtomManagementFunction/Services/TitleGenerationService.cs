using System;
using System.Linq;
using System.Text.RegularExpressions;

namespace AtomManagementFunction.Services
{
    /// <summary>
    /// Service for generating meaningful titles from atom content
    /// </summary>
    public class TitleGenerationService
    {
        private const int MAX_TITLE_LENGTH = 50;
        private const int MIN_MEANINGFUL_LENGTH = 10;
        private const int FALLBACK_WORD_COUNT = 8;

        /// <summary>
        /// Generate a meaningful title from atom content
        /// </summary>
        /// <param name="content">The atom content (may contain HTML)</param>
        /// <returns>A generated title, or "Untitled Atom" if content is empty</returns>
        public string GenerateTitleFromContent(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
            {
                return "Untitled Atom";
            }

            // Strip HTML tags first
            var cleanContent = StripHtmlTags(content);
            
            if (string.IsNullOrWhiteSpace(cleanContent))
            {
                return "Untitled Atom";
            }

            // Try different extraction strategies in order of preference
            var title = TryExtractFromFirstSentence(cleanContent) ??
                       TryExtractFromFirstLine(cleanContent) ??
                       TryExtractFromFirstWords(cleanContent) ??
                       "Untitled Atom";

            return title;
        }

        /// <summary>
        /// Try to extract title from the first complete sentence
        /// </summary>
        private string TryExtractFromFirstSentence(string content)
        {
            // Match first sentence ending with . ! or ?
            var sentenceMatch = Regex.Match(content.Trim(), @"^[^.!?]*[.!?]");
            
            if (sentenceMatch.Success)
            {
                var sentence = sentenceMatch.Value.Trim();
                // Remove ending punctuation
                sentence = Regex.Replace(sentence, @"[.!?]+$", "").Trim();
                
                if (sentence.Length >= MIN_MEANINGFUL_LENGTH && sentence.Length <= MAX_TITLE_LENGTH)
                {
                    return sentence;
                }
                
                // If sentence is too long, try to truncate at word boundary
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
                return firstLine;
            }

            // If first line is too long, try to truncate at word boundary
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

            if (words.Length == 0)
            {
                return null;
            }

            var title = string.Join(" ", words);
            
            if (title.Length <= MAX_TITLE_LENGTH)
            {
                return title;
            }

            // If still too long, truncate at word boundary
            return TruncateAtWordBoundary(title, MAX_TITLE_LENGTH);
        }

        /// <summary>
        /// Truncate text at word boundary and add ellipsis if needed
        /// </summary>
        private string TruncateAtWordBoundary(string text, int maxLength)
        {
            if (text.Length <= maxLength)
            {
                return text;
            }

            // Reserve space for ellipsis
            var truncateLength = maxLength - 3;
            var truncated = text.Substring(0, Math.Min(truncateLength, text.Length));
            
            // Find last space to avoid cutting words
            var lastSpace = truncated.LastIndexOf(' ');
            if (lastSpace > maxLength / 2) // Only use word boundary if it's not too short
            {
                truncated = truncated.Substring(0, lastSpace);
            }

            return truncated.Trim() + "...";
        }

        /// <summary>
        /// Strip HTML tags from content (similar to NoteService implementation)
        /// </summary>
        private string StripHtmlTags(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return content;

            // Remove HTML tags using regex
            var htmlTagPattern = @"<[^>]*>";
            var strippedContent = Regex.Replace(content, htmlTagPattern, "");

            // Clean up extra whitespace and normalize line breaks
            strippedContent = Regex.Replace(strippedContent, @"\s+", " ");
            strippedContent = strippedContent.Trim();

            return strippedContent;
        }

        /// <summary>
        /// Validate if a title is meaningful (not just whitespace or common placeholder text)
        /// </summary>
        public bool IsMeaningfulTitle(string title)
        {
            if (string.IsNullOrWhiteSpace(title))
                return false;

            var cleanTitle = title.Trim().ToLowerInvariant();
            
            // Check for common placeholder titles (including atom-specific ones)
            var placeholderTitles = new[] 
            { 
                "untitled", 
                "untitled atom", 
                "untitled document", 
                "new atom", 
                "new document",
                "atom",
                "document",
                "concept",
                "new concept"
            };

            return !placeholderTitles.Contains(cleanTitle) && cleanTitle.Length >= 3;
        }
    }
}
