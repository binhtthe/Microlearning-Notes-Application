using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Quality Assurance Service for ensuring educational quality in multi-threaded processing
    /// Monitors and validates the quality of RAG contexts and generated questions
    /// </summary>
    public class QualityAssuranceService
    {
        private readonly Dictionary<string, double> _qualityThresholds;
        private readonly List<QualityMetric> _qualityHistory;

        public QualityAssuranceService()
        {
            _qualityThresholds = new Dictionary<string, double>
            {
                ["educational_value"] = 0.80,
                ["context_relevance"] = 0.75,
                ["language_consistency"] = 0.90,
                ["question_clarity"] = 0.80,
                ["difficulty_appropriateness"] = 0.75,
                ["content_accuracy"] = 0.85,
                ["overall_quality"] = 0.80
            };
            
            _qualityHistory = new List<QualityMetric>();
        }

        /// <summary>
        /// Assess the quality of a RAG context result
        /// </summary>
        public QualityAssessment AssessRAGContextQuality(
            RAGContextResult ragContext,
            string originalAtomContent,
            string expectedLanguage,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"🔍 Assessing RAG context quality for atom");

                var assessment = new QualityAssessment
                {
                    AssessmentId = Guid.NewGuid().ToString(),
                    AssessmentType = "RAG_Context",
                    Timestamp = DateTime.UtcNow
                };

                // 1. Context Relevance (0-1)
                assessment.ContextRelevance = AssessContextRelevance(ragContext, originalAtomContent);

                // 2. Content Completeness (0-1)
                assessment.ContentCompleteness = AssessContentCompleteness(ragContext, originalAtomContent);

                // 3. Language Consistency (0-1)
                assessment.LanguageConsistency = AssessLanguageConsistency(ragContext.CombinedContext, expectedLanguage);

                // 4. Information Accuracy (0-1)
                assessment.InformationAccuracy = AssessInformationAccuracy(ragContext);

                // 5. Context Length Appropriateness (0-1)
                assessment.ContextLengthScore = AssessContextLength(ragContext.CombinedContext);

                // Calculate overall quality score
                assessment.OverallQuality = CalculateOverallRAGQuality(assessment);

                // Determine quality grade
                assessment.QualityGrade = GetQualityGrade(assessment.OverallQuality);

                // Check if meets thresholds
                assessment.MeetsQualityThreshold = assessment.OverallQuality >= _qualityThresholds["overall_quality"];

                // Add recommendations
                assessment.Recommendations = GenerateRAGRecommendations(assessment);

                context.Logger.LogInformation($"✅ RAG Quality Assessment: {assessment.QualityGrade} ({assessment.OverallQuality:F3})");

                return assessment;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error assessing RAG context quality: {ex.Message}");
                return CreateFallbackRAGAssessment();
            }
        }

        /// <summary>
        /// Assess the quality of a generated question
        /// </summary>
        public QualityAssessment AssessQuestionQuality(
            UnifiedQuestionData question,
            string originalAtomContent,
            string expectedLanguage,
            string expectedDifficulty,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"🔍 Assessing question quality for Level {question.Level}");

                var assessment = new QualityAssessment
                {
                    AssessmentId = Guid.NewGuid().ToString(),
                    AssessmentType = "Generated_Question",
                    Timestamp = DateTime.UtcNow
                };

                // 1. Educational Value (0-1)
                assessment.EducationalValue = AssessEducationalValue(question, originalAtomContent);

                // 2. Question Clarity (0-1)
                assessment.QuestionClarity = AssessQuestionClarity(question);

                // 3. Language Consistency (0-1)
                assessment.LanguageConsistency = AssessLanguageConsistency(question.Question, expectedLanguage);

                // 4. Difficulty Appropriateness (0-1)
                assessment.DifficultyAppropriateness = AssessDifficultyAppropriateness(question, expectedDifficulty);

                // 5. Content Accuracy (0-1)
                assessment.ContentAccuracy = AssessQuestionContentAccuracy(question, originalAtomContent);

                // 6. Answer Quality (0-1)
                assessment.AnswerQuality = AssessAnswerQuality(question);

                // Calculate overall quality score
                assessment.OverallQuality = CalculateOverallQuestionQuality(assessment);

                // Determine quality grade
                assessment.QualityGrade = GetQualityGrade(assessment.OverallQuality);

                // Check if meets thresholds
                assessment.MeetsQualityThreshold = assessment.OverallQuality >= _qualityThresholds["overall_quality"];

                // Add recommendations
                assessment.Recommendations = GenerateQuestionRecommendations(assessment, question);

                context.Logger.LogInformation($"✅ Question Quality Assessment: {assessment.QualityGrade} ({assessment.OverallQuality:F3})");

                return assessment;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error assessing question quality: {ex.Message}");
                return CreateFallbackQuestionAssessment();
            }
        }

        /// <summary>
        /// Assess context relevance to the original atom
        /// </summary>
        private double AssessContextRelevance(RAGContextResult ragContext, string originalAtomContent)
        {
            if (string.IsNullOrEmpty(ragContext.CombinedContext) || string.IsNullOrEmpty(originalAtomContent))
                return 0.3;

            // Extract key terms from atom content
            var atomTerms = ExtractKeyTerms(originalAtomContent);
            var contextTerms = ExtractKeyTerms(ragContext.CombinedContext);

            // Calculate term overlap
            var commonTerms = atomTerms.Intersect(contextTerms, StringComparer.OrdinalIgnoreCase).Count();
            var totalTerms = atomTerms.Union(contextTerms, StringComparer.OrdinalIgnoreCase).Count();

            var termOverlapScore = totalTerms > 0 ? (double)commonTerms / totalTerms : 0;

            // Use existing relevance score if available
            var existingScore = ragContext.RelevanceScore;

            // Combine scores (weighted average)
            return (termOverlapScore * 0.4) + (existingScore * 0.6);
        }

        /// <summary>
        /// Assess content completeness
        /// </summary>
        private double AssessContentCompleteness(RAGContextResult ragContext, string originalAtomContent)
        {
            var contextLength = ragContext.CombinedContext?.Length ?? 0;
            var atomLength = originalAtomContent?.Length ?? 0;

            // Context should be substantially longer than atom for good completeness
            if (contextLength < atomLength * 2)
                return 0.6;
            else if (contextLength < atomLength * 4)
                return 0.8;
            else
                return 0.9;
        }

        /// <summary>
        /// Assess language consistency
        /// </summary>
        private double AssessLanguageConsistency(string content, string expectedLanguage)
        {
            if (string.IsNullOrEmpty(content))
                return 0.5;

            var detectedLanguage = DetectLanguage(content);

            if (expectedLanguage.Equals(detectedLanguage, StringComparison.OrdinalIgnoreCase))
                return 0.95;
            else if (expectedLanguage == "vietnamese" && ContainsVietnameseCharacters(content))
                return 0.85; // Partial Vietnamese detected
            else if (expectedLanguage == "english" && !ContainsVietnameseCharacters(content))
                return 0.85; // Likely English
            else
                return 0.6; // Language mismatch
        }

        /// <summary>
        /// Assess information accuracy
        /// </summary>
        private double AssessInformationAccuracy(RAGContextResult ragContext)
        {
            // Use existing quality score as baseline
            var baseScore = ragContext.QualityScore;

            // Check for obvious accuracy indicators
            var content = ragContext.CombinedContext?.ToLower() ?? "";
            
            // Positive indicators
            if (content.Contains("research") || content.Contains("study") || content.Contains("evidence"))
                baseScore += 0.05;

            // Negative indicators
            if (content.Contains("error") || content.Contains("mistake") || content.Contains("incorrect"))
                baseScore -= 0.1;

            return Math.Max(0.5, Math.Min(0.95, baseScore));
        }

        /// <summary>
        /// Assess context length appropriateness
        /// </summary>
        private double AssessContextLength(string context)
        {
            var length = context?.Length ?? 0;

            // Optimal range: 200-1000 characters
            if (length >= 200 && length <= 1000)
                return 0.9;
            else if (length >= 100 && length <= 1500)
                return 0.8;
            else if (length >= 50 && length <= 2000)
                return 0.7;
            else
                return 0.6;
        }

        /// <summary>
        /// Assess educational value of a question
        /// </summary>
        private double AssessEducationalValue(UnifiedQuestionData question, string originalAtomContent)
        {
            var baseScore = 0.75;

            // Question type bonuses
            switch (question.QuestionType?.ToLower())
            {
                case "application":
                    baseScore += 0.15; // Application questions have high educational value
                    break;
                case "analysis":
                    baseScore += 0.10;
                    break;
                case "multiple_choice":
                    baseScore += 0.05;
                    break;
            }

            // Level bonuses
            switch (question.Level)
            {
                case 3:
                    baseScore += 0.10; // Level 3 questions are more educationally valuable
                    break;
                case 2:
                    baseScore += 0.05;
                    break;
            }

            // Check for educational keywords
            var questionText = question.Question?.ToLower() ?? "";
            if (questionText.Contains("apply") || questionText.Contains("analyze") || questionText.Contains("evaluate"))
                baseScore += 0.05;

            return Math.Min(0.95, baseScore);
        }

        /// <summary>
        /// Assess question clarity
        /// </summary>
        private double AssessQuestionClarity(UnifiedQuestionData question)
        {
            var questionText = question.Question ?? "";
            var clarityScore = 0.7;

            // Check for question marks
            if (questionText.Contains("?"))
                clarityScore += 0.1;

            // Check for appropriate length
            if (questionText.Length >= 20 && questionText.Length <= 200)
                clarityScore += 0.1;

            // Check for clear question words
            var questionWords = new[] { "how", "what", "why", "when", "where", "which", "who" };
            if (questionWords.Any(word => questionText.ToLower().Contains(word)))
                clarityScore += 0.1;

            // Check for specific rather than vague language
            if (!questionText.ToLower().Contains("something") && !questionText.ToLower().Contains("anything"))
                clarityScore += 0.05;

            return Math.Min(0.95, clarityScore);
        }

        /// <summary>
        /// Assess difficulty appropriateness
        /// </summary>
        private double AssessDifficultyAppropriateness(UnifiedQuestionData question, string expectedDifficulty)
        {
            // UnifiedQuestionData doesn't have a Difficulty property, so we'll use a default assessment
            var expected = expectedDifficulty?.ToLower() ?? "medium";

            // Since we can't directly assess difficulty from the question object,
            // we'll analyze the question content for complexity indicators
            var questionText = question.Question ?? "";
            var complexity = AnalyzeQuestionComplexity(questionText);

            // Map complexity to difficulty levels
            var estimatedDifficulty = complexity > 0.7 ? "high" : complexity > 0.4 ? "medium" : "basic";

            if (estimatedDifficulty == expected)
                return 0.9;
            else if ((estimatedDifficulty == "basic" && expected == "medium") ||
                     (estimatedDifficulty == "medium" && new[] { "basic", "high" }.Contains(expected)))
                return 0.7; // Close enough
            else
                return 0.5; // Mismatch
        }

        /// <summary>
        /// Assess question content accuracy
        /// </summary>
        private double AssessQuestionContentAccuracy(UnifiedQuestionData question, string originalAtomContent)
        {
            var baseAccuracy = 0.85;

            // Check for factual consistency with atom content
            var questionText = question.Question?.ToLower() ?? "";
            var atomText = originalAtomContent?.ToLower() ?? "";

            // Extract key terms and check for consistency
            var atomTerms = ExtractKeyTerms(atomText);
            var questionTerms = ExtractKeyTerms(questionText);

            var commonTerms = atomTerms.Intersect(questionTerms, StringComparer.OrdinalIgnoreCase).Count();
            if (commonTerms > 0)
                baseAccuracy += 0.05;

            // Check for obvious errors
            if (questionText.Contains("error") || questionText.Contains("mistake"))
                baseAccuracy -= 0.2;

            return Math.Max(0.5, Math.Min(0.95, baseAccuracy));
        }

        /// <summary>
        /// Assess answer quality
        /// </summary>
        private double AssessAnswerQuality(UnifiedQuestionData question)
        {
            var answerScore = 0.8;

            // Check if correct answer is provided
            if (!string.IsNullOrEmpty(question.CorrectAnswer))
                answerScore += 0.1;

            // Check if explanation is provided
            if (question.Metadata?.ContainsKey("explanation") == true && !string.IsNullOrEmpty(question.Metadata["explanation"]?.ToString()))
                answerScore += 0.05;

            // For multiple choice, check if options are provided
            if (question.QuestionType?.ToLower() == "multiple_choice" && question.Options?.Any() == true)
                answerScore += 0.05;

            return Math.Min(0.95, answerScore);
        }

        /// <summary>
        /// Calculate overall RAG quality score
        /// </summary>
        private double CalculateOverallRAGQuality(QualityAssessment assessment)
        {
            var weights = new Dictionary<string, double>
            {
                ["context_relevance"] = 0.30,
                ["content_completeness"] = 0.25,
                ["language_consistency"] = 0.20,
                ["information_accuracy"] = 0.15,
                ["context_length"] = 0.10
            };

            return (assessment.ContextRelevance * weights["context_relevance"]) +
                   (assessment.ContentCompleteness * weights["content_completeness"]) +
                   (assessment.LanguageConsistency * weights["language_consistency"]) +
                   (assessment.InformationAccuracy * weights["information_accuracy"]) +
                   (assessment.ContextLengthScore * weights["context_length"]);
        }

        /// <summary>
        /// Calculate overall question quality score
        /// </summary>
        private double CalculateOverallQuestionQuality(QualityAssessment assessment)
        {
            var weights = new Dictionary<string, double>
            {
                ["educational_value"] = 0.25,
                ["question_clarity"] = 0.20,
                ["language_consistency"] = 0.15,
                ["difficulty_appropriateness"] = 0.15,
                ["content_accuracy"] = 0.15,
                ["answer_quality"] = 0.10
            };

            return (assessment.EducationalValue * weights["educational_value"]) +
                   (assessment.QuestionClarity * weights["question_clarity"]) +
                   (assessment.LanguageConsistency * weights["language_consistency"]) +
                   (assessment.DifficultyAppropriateness * weights["difficulty_appropriateness"]) +
                   (assessment.ContentAccuracy * weights["content_accuracy"]) +
                   (assessment.AnswerQuality * weights["answer_quality"]);
        }

        /// <summary>
        /// Get quality grade from score
        /// </summary>
        private string GetQualityGrade(double score)
        {
            if (score >= 0.90) return "A+";
            if (score >= 0.85) return "A";
            if (score >= 0.80) return "B+";
            if (score >= 0.75) return "B";
            if (score >= 0.70) return "C+";
            if (score >= 0.65) return "C";
            return "D";
        }

        /// <summary>
        /// Generate RAG quality recommendations
        /// </summary>
        private List<string> GenerateRAGRecommendations(QualityAssessment assessment)
        {
            var recommendations = new List<string>();

            if (assessment.ContextRelevance < 0.8)
                recommendations.Add("Improve context relevance by better keyword matching");

            if (assessment.ContentCompleteness < 0.8)
                recommendations.Add("Increase context length for better completeness");

            if (assessment.LanguageConsistency < 0.9)
                recommendations.Add("Ensure language consistency in context retrieval");

            if (assessment.InformationAccuracy < 0.85)
                recommendations.Add("Verify information accuracy in retrieved context");

            if (assessment.ContextLengthScore < 0.8)
                recommendations.Add("Optimize context length (200-1000 characters ideal)");

            if (!recommendations.Any())
                recommendations.Add("Quality meets all standards - excellent RAG context!");

            return recommendations;
        }

        /// <summary>
        /// Generate question quality recommendations
        /// </summary>
        private List<string> GenerateQuestionRecommendations(QualityAssessment assessment, UnifiedQuestionData question)
        {
            var recommendations = new List<string>();

            if (assessment.EducationalValue < 0.8)
                recommendations.Add("Enhance educational value with more application-focused questions");

            if (assessment.QuestionClarity < 0.8)
                recommendations.Add("Improve question clarity and structure");

            if (assessment.LanguageConsistency < 0.9)
                recommendations.Add("Ensure consistent language usage");

            if (assessment.DifficultyAppropriateness < 0.75)
                recommendations.Add("Adjust question difficulty to match expected level");

            if (assessment.ContentAccuracy < 0.85)
                recommendations.Add("Verify factual accuracy of question content");

            if (assessment.AnswerQuality < 0.8)
                recommendations.Add("Improve answer completeness and explanation quality");

            if (!recommendations.Any())
                recommendations.Add("Question quality meets all standards - excellent generation!");

            return recommendations;
        }

        /// <summary>
        /// Extract key terms from text
        /// </summary>
        private List<string> ExtractKeyTerms(string text)
        {
            if (string.IsNullOrEmpty(text))
                return new List<string>();

            var words = Regex.Split(text.ToLower(), @"\W+")
                .Where(word => word.Length > 3 && !IsStopWord(word))
                .Distinct()
                .Take(10)
                .ToList();

            return words;
        }

        /// <summary>
        /// Check if word is a stop word
        /// </summary>
        private bool IsStopWord(string word)
        {
            var stopWords = new HashSet<string>
            {
                "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by",
                "this", "that", "these", "those", "is", "are", "was", "were", "be", "been",
                "have", "has", "had", "will", "would", "could", "should", "may", "might"
            };
            return stopWords.Contains(word);
        }

        /// <summary>
        /// Detect language of text
        /// </summary>
        private string DetectLanguage(string text)
        {
            if (string.IsNullOrEmpty(text))
                return "unknown";

            // Simple Vietnamese detection
            if (ContainsVietnameseCharacters(text))
                return "vietnamese";
            else
                return "english";
        }

        /// <summary>
        /// Check if text contains Vietnamese characters
        /// </summary>
        private bool ContainsVietnameseCharacters(string text)
        {
            var vietnameseChars = "àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ";
            return text.Any(c => vietnameseChars.Contains(c));
        }

        /// <summary>
        /// Analyze question complexity based on content
        /// </summary>
        private double AnalyzeQuestionComplexity(string questionText)
        {
            if (string.IsNullOrEmpty(questionText))
                return 0.5;

            var complexity = 0.0;
            var text = questionText.ToLower();

            // Length-based complexity
            if (text.Length > 100) complexity += 0.2;
            else if (text.Length > 50) complexity += 0.1;

            // Complex question words
            var complexWords = new[] { "analyze", "evaluate", "synthesize", "compare", "contrast", "justify", "critique" };
            if (complexWords.Any(word => text.Contains(word))) complexity += 0.3;

            // Simple question words (reduce complexity)
            var simpleWords = new[] { "what", "who", "when", "where", "list", "name" };
            if (simpleWords.Any(word => text.Contains(word))) complexity -= 0.1;

            // Technical terms increase complexity
            var technicalTerms = new[] { "algorithm", "implementation", "architecture", "methodology", "framework" };
            if (technicalTerms.Any(term => text.Contains(term))) complexity += 0.2;

            // Multiple parts increase complexity
            if (text.Contains(" and ") || text.Contains(" or ") || text.Contains(";")) complexity += 0.1;

            return Math.Max(0.0, Math.Min(1.0, complexity + 0.3)); // Base complexity of 0.3
        }

        /// <summary>
        /// Create fallback RAG assessment
        /// </summary>
        private QualityAssessment CreateFallbackRAGAssessment()
        {
            return new QualityAssessment
            {
                AssessmentId = Guid.NewGuid().ToString(),
                AssessmentType = "RAG_Context",
                Timestamp = DateTime.UtcNow,
                OverallQuality = 0.6,
                QualityGrade = "C",
                MeetsQualityThreshold = false,
                Recommendations = new List<string> { "Quality assessment failed - using fallback values" }
            };
        }

        /// <summary>
        /// Create fallback question assessment
        /// </summary>
        private QualityAssessment CreateFallbackQuestionAssessment()
        {
            return new QualityAssessment
            {
                AssessmentId = Guid.NewGuid().ToString(),
                AssessmentType = "Generated_Question",
                Timestamp = DateTime.UtcNow,
                OverallQuality = 0.6,
                QualityGrade = "C",
                MeetsQualityThreshold = false,
                Recommendations = new List<string> { "Quality assessment failed - using fallback values" }
            };
        }

        /// <summary>
        /// Get quality statistics
        /// </summary>
        public QualityStatistics GetQualityStatistics()
        {
            if (!_qualityHistory.Any())
            {
                return new QualityStatistics
                {
                    TotalAssessments = 0,
                    AverageQuality = 0,
                    QualityTrend = "No data"
                };
            }

            return new QualityStatistics
            {
                TotalAssessments = _qualityHistory.Count,
                AverageQuality = _qualityHistory.Average(q => q.OverallQuality),
                QualityTrend = CalculateQualityTrend(),
                ThresholdMetRate = _qualityHistory.Count(q => q.MeetsQualityThreshold) / (double)_qualityHistory.Count * 100
            };
        }

        /// <summary>
        /// Calculate quality trend
        /// </summary>
        private string CalculateQualityTrend()
        {
            if (_qualityHistory.Count < 2)
                return "Insufficient data";

            var recent = _qualityHistory.TakeLast(10).Average(q => q.OverallQuality);
            var older = _qualityHistory.Take(_qualityHistory.Count - 10).Average(q => q.OverallQuality);

            if (recent > older + 0.05)
                return "Improving";
            else if (recent < older - 0.05)
                return "Declining";
            else
                return "Stable";
        }
    }

    /// <summary>
    /// Quality assessment result
    /// </summary>
    public class QualityAssessment
    {
        public string AssessmentId { get; set; }
        public string AssessmentType { get; set; }
        public DateTime Timestamp { get; set; }

        // RAG Context Quality Metrics
        public double ContextRelevance { get; set; }
        public double ContentCompleteness { get; set; }
        public double InformationAccuracy { get; set; }
        public double ContextLengthScore { get; set; }

        // Question Quality Metrics
        public double EducationalValue { get; set; }
        public double QuestionClarity { get; set; }
        public double DifficultyAppropriateness { get; set; }
        public double ContentAccuracy { get; set; }
        public double AnswerQuality { get; set; }

        // Common Metrics
        public double LanguageConsistency { get; set; }
        public double OverallQuality { get; set; }
        public string QualityGrade { get; set; }
        public bool MeetsQualityThreshold { get; set; }
        public List<string> Recommendations { get; set; } = new List<string>();
    }

    /// <summary>
    /// Quality metric for tracking
    /// </summary>
    public class QualityMetric
    {
        public DateTime Timestamp { get; set; }
        public string Type { get; set; }
        public double OverallQuality { get; set; }
        public bool MeetsQualityThreshold { get; set; }
    }

    /// <summary>
    /// Quality statistics
    /// </summary>
    public class QualityStatistics
    {
        public int TotalAssessments { get; set; }
        public double AverageQuality { get; set; }
        public string QualityTrend { get; set; }
        public double ThresholdMetRate { get; set; }
    }
}
