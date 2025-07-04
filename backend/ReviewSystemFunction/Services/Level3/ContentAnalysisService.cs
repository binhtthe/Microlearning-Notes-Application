using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Service for analyzing note content to determine optimal chunking and RAG parameters
    /// </summary>
    public class ContentAnalysisService
    {
        private const int MIN_CHUNK_SIZE = 200;
        private const int MAX_CHUNK_SIZE = 1200;
        private const int MIN_OVERLAP = 50;
        private const int MAX_OVERLAP = 300;

        /// <summary>
        /// Analyzes content and returns optimal RAG parameters
        /// </summary>
        public ContentAnalysisResult AnalyzeContent(string content, ILambdaContext context)
        {
            if (string.IsNullOrWhiteSpace(content))
            {
                return CreateDefaultAnalysis();
            }

            context.Logger.LogInformation($"[ContentAnalysis] Analyzing content of length: {content.Length}");

            var analysis = new ContentAnalysisResult
            {
                ContentLength = content.Length,
                WordCount = CountWords(content),
                ParagraphCount = CountParagraphs(content),
                SentenceCount = CountSentences(content),
                ComplexityScore = CalculateComplexityScore(content),
                StructureType = DetermineStructureType(content),
                HasCodeBlocks = HasCodeBlocks(content),
                HasLists = HasLists(content),
                HasHeaders = HasHeaders(content)
            };

            // Calculate optimal parameters based on analysis
            analysis.OptimalChunkSize = CalculateOptimalChunkSize(analysis);
            analysis.OptimalOverlap = CalculateOptimalOverlap(analysis);
            analysis.MaxChunks = CalculateMaxChunks(analysis);
            analysis.MaxQueries = CalculateMaxQueries(analysis);
            analysis.ProcessingTimeoutSeconds = CalculateProcessingTimeout(analysis);
            analysis.UseParallelProcessing = ShouldUseParallelProcessing(analysis);
            analysis.EarlyTerminationThreshold = CalculateEarlyTerminationThreshold(analysis);

            context.Logger.LogInformation($"[ContentAnalysis] Results - ChunkSize: {analysis.OptimalChunkSize}, " +
                                        $"MaxChunks: {analysis.MaxChunks}, MaxQueries: {analysis.MaxQueries}, " +
                                        $"Timeout: {analysis.ProcessingTimeoutSeconds}s, Parallel: {analysis.UseParallelProcessing}");

            return analysis;
        }

        private int CountWords(string content)
        {
            return content.Split(new char[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries).Length;
        }

        private int CountParagraphs(string content)
        {
            return content.Split(new string[] { "\n\n", "\r\n\r\n" }, StringSplitOptions.RemoveEmptyEntries).Length;
        }

        private int CountSentences(string content)
        {
            return Regex.Matches(content, @"[.!?]+").Count;
        }

        private double CalculateComplexityScore(string content)
        {
            double score = 0.0;

            // Technical terms (weight: 0.3)
            var technicalTerms = Regex.Matches(content, @"\b[A-Z]{2,}\b|\b\w*[A-Z]\w*[A-Z]\w*\b").Count;
            score += Math.Min(technicalTerms / 10.0, 1.0) * 0.3;

            // Average sentence length (weight: 0.2)
            var sentences = CountSentences(content);
            var words = CountWords(content);
            var avgSentenceLength = sentences > 0 ? (double)words / sentences : 0;
            score += Math.Min(avgSentenceLength / 20.0, 1.0) * 0.2;

            // Code blocks and technical formatting (weight: 0.2)
            var codeBlocks = Regex.Matches(content, @"```[\s\S]*?```|`[^`]+`").Count;
            score += Math.Min(codeBlocks / 5.0, 1.0) * 0.2;

            // Special characters and symbols (weight: 0.15)
            var specialChars = Regex.Matches(content, @"[{}()\[\]<>@#$%^&*+=|\\/:;]").Count;
            score += Math.Min(specialChars / 50.0, 1.0) * 0.15;

            // Nested structures (weight: 0.15)
            var nestedStructures = Regex.Matches(content, @"^\s*[-*+]\s+.*$", RegexOptions.Multiline).Count;
            score += Math.Min(nestedStructures / 10.0, 1.0) * 0.15;

            return Math.Min(score, 1.0);
        }

        private string DetermineStructureType(string content)
        {
            if (HasHeaders(content) && HasLists(content))
                return "structured_document";
            if (HasCodeBlocks(content))
                return "technical_content";
            if (HasLists(content))
                return "list_based";
            if (CountParagraphs(content) > 5)
                return "narrative";
            return "simple";
        }

        private bool HasCodeBlocks(string content)
        {
            return Regex.IsMatch(content, @"```[\s\S]*?```|`[^`]+`");
        }

        private bool HasLists(string content)
        {
            return Regex.IsMatch(content, @"^\s*[-*+•]\s+", RegexOptions.Multiline) ||
                   Regex.IsMatch(content, @"^\s*\d+\.\s+", RegexOptions.Multiline);
        }

        private bool HasHeaders(string content)
        {
            return Regex.IsMatch(content, @"^#{1,6}\s+", RegexOptions.Multiline);
        }

        private int CalculateOptimalChunkSize(ContentAnalysisResult analysis)
        {
            int baseSize = analysis.ContentLength switch
            {
                < 1000 => 300,    // Very short content
                < 3000 => 400,    // Short content
                < 8000 => 600,    // Medium content
                < 15000 => 800,   // Long content
                _ => 1000         // Very long content
            };

            // Adjust based on complexity
            var complexityMultiplier = 1.0 + (analysis.ComplexityScore * 0.5);
            baseSize = (int)(baseSize * complexityMultiplier);

            // Adjust based on structure
            baseSize = analysis.StructureType switch
            {
                "technical_content" => (int)(baseSize * 1.2),
                "structured_document" => (int)(baseSize * 1.1),
                "list_based" => (int)(baseSize * 0.9),
                _ => baseSize
            };

            return Math.Max(MIN_CHUNK_SIZE, Math.Min(MAX_CHUNK_SIZE, baseSize));
        }

        private int CalculateOptimalOverlap(ContentAnalysisResult analysis)
        {
            // Base overlap as percentage of chunk size
            var overlapPercentage = analysis.ComplexityScore > 0.7 ? 0.25 : 0.2;
            var overlap = (int)(analysis.OptimalChunkSize * overlapPercentage);

            return Math.Max(MIN_OVERLAP, Math.Min(MAX_OVERLAP, overlap));
        }

        private int CalculateMaxChunks(ContentAnalysisResult analysis)
        {
            // Limit chunks based on content length and processing time constraints
            var estimatedChunks = analysis.ContentLength / analysis.OptimalChunkSize;
            
            return analysis.ContentLength switch
            {
                < 2000 => Math.Min(3, estimatedChunks),
                < 5000 => Math.Min(5, estimatedChunks),
                < 10000 => Math.Min(7, estimatedChunks),
                _ => Math.Min(10, estimatedChunks)
            };
        }

        private int CalculateMaxQueries(ContentAnalysisResult analysis)
        {
            // Reduce queries for complex or long content to prevent timeouts
            return analysis.ComplexityScore > 0.7 || analysis.ContentLength > 8000 ? 5 : 7;
        }

        private int CalculateProcessingTimeout(ContentAnalysisResult analysis)
        {
            // Dynamic timeout based on content characteristics
            var baseTimeout = 30; // Base 30 seconds
            
            if (analysis.ContentLength > 10000) baseTimeout += 15;
            if (analysis.ComplexityScore > 0.7) baseTimeout += 10;
            if (analysis.StructureType == "technical_content") baseTimeout += 5;

            return Math.Min(baseTimeout, 45); // Max 45 seconds to stay under Lambda limits
        }

        private bool ShouldUseParallelProcessing(ContentAnalysisResult analysis)
        {
            // Use parallel processing for larger content that can benefit from it
            return analysis.ContentLength > 3000 && analysis.MaxQueries > 3;
        }

        private double CalculateEarlyTerminationThreshold(ContentAnalysisResult analysis)
        {
            // Higher threshold for complex content to ensure quality
            return analysis.ComplexityScore > 0.6 ? 0.8 : 0.7;
        }

        private ContentAnalysisResult CreateDefaultAnalysis()
        {
            return new ContentAnalysisResult
            {
                ContentLength = 0,
                WordCount = 0,
                ParagraphCount = 0,
                SentenceCount = 0,
                ComplexityScore = 0.5,
                StructureType = "simple",
                OptimalChunkSize = 400,
                OptimalOverlap = 80,
                MaxChunks = 3,
                MaxQueries = 5,
                ProcessingTimeoutSeconds = 30,
                UseParallelProcessing = false,
                EarlyTerminationThreshold = 0.7
            };
        }
    }

    /// <summary>
    /// Result of content analysis with optimal parameters
    /// </summary>
    public class ContentAnalysisResult
    {
        // Content characteristics
        public int ContentLength { get; set; }
        public int WordCount { get; set; }
        public int ParagraphCount { get; set; }
        public int SentenceCount { get; set; }
        public double ComplexityScore { get; set; }
        public string StructureType { get; set; }
        public bool HasCodeBlocks { get; set; }
        public bool HasLists { get; set; }
        public bool HasHeaders { get; set; }

        // Optimal parameters
        public int OptimalChunkSize { get; set; }
        public int OptimalOverlap { get; set; }
        public int MaxChunks { get; set; }
        public int MaxQueries { get; set; }
        public int ProcessingTimeoutSeconds { get; set; }
        public bool UseParallelProcessing { get; set; }
        public double EarlyTerminationThreshold { get; set; }
    }
}
