using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Common.Models
{
    /// <summary>
    /// Result of content analysis for Level 3 questions
    /// </summary>
    public class ContentAnalysisResult
    {
        [JsonPropertyName("complexity_score")]
        public double ComplexityScore { get; set; }

        [JsonPropertyName("key_concepts")]
        public List<string> KeyConcepts { get; set; } = new List<string>();

        [JsonPropertyName("difficulty_indicators")]
        public List<string> DifficultyIndicators { get; set; } = new List<string>();

        [JsonPropertyName("suggested_question_types")]
        public List<string> SuggestedQuestionTypes { get; set; } = new List<string>();

        [JsonPropertyName("content_themes")]
        public List<string> ContentThemes { get; set; } = new List<string>();

        [JsonPropertyName("analysis_confidence")]
        public double AnalysisConfidence { get; set; }

        [JsonPropertyName("content_length")]
        public int ContentLength { get; set; }

        [JsonPropertyName("structure_type")]
        public string StructureType { get; set; } = string.Empty;

        [JsonPropertyName("optimal_chunk_size")]
        public int OptimalChunkSize { get; set; }

        [JsonPropertyName("optimal_overlap")]
        public int OptimalOverlap { get; set; }

        [JsonPropertyName("max_chunks")]
        public int MaxChunks { get; set; }

        [JsonPropertyName("max_queries")]
        public int MaxQueries { get; set; }

        [JsonPropertyName("use_parallel_processing")]
        public bool UseParallelProcessing { get; set; }

        [JsonPropertyName("early_termination_threshold")]
        public double EarlyTerminationThreshold { get; set; }

        [JsonPropertyName("word_count")]
        public int WordCount { get; set; }

        [JsonPropertyName("paragraph_count")]
        public int ParagraphCount { get; set; }

        [JsonPropertyName("sentence_count")]
        public int SentenceCount { get; set; }

        [JsonPropertyName("has_code_blocks")]
        public bool HasCodeBlocks { get; set; }

        [JsonPropertyName("has_lists")]
        public bool HasLists { get; set; }

        [JsonPropertyName("has_headers")]
        public bool HasHeaders { get; set; }

        [JsonPropertyName("processing_timeout_seconds")]
        public int ProcessingTimeoutSeconds { get; set; }

        [JsonPropertyName("metadata")]
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }
}
