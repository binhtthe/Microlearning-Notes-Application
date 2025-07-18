using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Common.Models
{
    /// <summary>
    /// Result from OpenAI evaluation service
    /// </summary>
    public class OpenAIEvaluationResult
    {
        [JsonPropertyName("score")]
        public int Score { get; set; }

        [JsonPropertyName("max_score")]
        public int MaxScore { get; set; }

        [JsonPropertyName("percentage")]
        public double Percentage { get; set; }

        [JsonPropertyName("feedback")]
        public string Feedback { get; set; } = string.Empty;

        [JsonPropertyName("detailed_feedback")]
        public string DetailedFeedback { get; set; } = string.Empty;

        [JsonPropertyName("strengths")]
        public List<string> Strengths { get; set; } = new List<string>();

        [JsonPropertyName("improvements")]
        public List<string> Improvements { get; set; } = new List<string>();

        [JsonPropertyName("evaluation_level")]
        public string EvaluationLevel { get; set; } = string.Empty;

        [JsonPropertyName("confidence_score")]
        public double ConfidenceScore { get; set; }

        [JsonPropertyName("semantic_similarity")]
        public double SemanticSimilarity { get; set; }

        [JsonPropertyName("concept_coverage")]
        public double ConceptCoverage { get; set; }

        [JsonPropertyName("identified_concepts")]
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();

        [JsonPropertyName("missing_concepts")]
        public List<string> MissingConcepts { get; set; } = new List<string>();

        [JsonPropertyName("next_action")]
        public string NextAction { get; set; } = string.Empty;

        [JsonPropertyName("should_unlock_level3")]
        public bool ShouldUnlockLevel3 { get; set; }

        [JsonPropertyName("review_interval_days")]
        public int ReviewIntervalDays { get; set; }

        [JsonPropertyName("overall_score")]
        public double OverallScore { get; set; }

        [JsonPropertyName("metadata")]
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// OpenAI Chat Response model
    /// </summary>
    public class OpenAIChatResponse
    {
        [JsonPropertyName("choices")]
        public List<OpenAIChoice> Choices { get; set; } = new List<OpenAIChoice>();

        [JsonPropertyName("usage")]
        public OpenAIUsage Usage { get; set; } = new OpenAIUsage();
    }

    /// <summary>
    /// OpenAI Choice model
    /// </summary>
    public class OpenAIChoice
    {
        [JsonPropertyName("message")]
        public OpenAIMessage Message { get; set; } = new OpenAIMessage();
    }

    /// <summary>
    /// OpenAI Message model
    /// </summary>
    public class OpenAIMessage
    {
        [JsonPropertyName("content")]
        public string Content { get; set; } = string.Empty;
    }

    /// <summary>
    /// OpenAI Usage model
    /// </summary>
    public class OpenAIUsage
    {
        [JsonPropertyName("total_tokens")]
        public int TotalTokens { get; set; }
    }

    /// <summary>
    /// OpenAI Evaluation Response model
    /// </summary>
    public class OpenAIEvaluationResponse
    {
        [JsonPropertyName("score")]
        public double Score { get; set; }

        [JsonPropertyName("feedback")]
        public string Feedback { get; set; } = string.Empty;

        [JsonPropertyName("detailed_feedback")]
        public string DetailedFeedback { get; set; } = string.Empty;
    }

    /// <summary>
    /// OpenAI Embedding Response model
    /// </summary>
    public class OpenAIEmbeddingResponse
    {
        [JsonPropertyName("data")]
        public List<OpenAIEmbeddingData> Data { get; set; } = new List<OpenAIEmbeddingData>();
    }

    /// <summary>
    /// OpenAI Embedding Data model
    /// </summary>
    public class OpenAIEmbeddingData
    {
        [JsonPropertyName("embedding")]
        public List<double> Embedding { get; set; } = new List<double>();
    }
}
