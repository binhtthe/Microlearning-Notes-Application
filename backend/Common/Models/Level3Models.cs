using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Common.Models
{
    /// <summary>
    /// Atom data specifically for Level 3 review
    /// Level 3 is single-attempt only - no attempt counting needed
    /// </summary>
    public class AtomForLevel3Review
    {
        public string AtomId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string NoteId { get; set; } // Reference to original note for RAG
        public string Level3Status { get; set; } = "not_started"; // not_started, in_progress, completed
        public string LastLevel3QuestionType { get; set; } // "scenario", "problem_solving", "design", "analysis"
        public string LastLevel3Date { get; set; }
        public int LastLevel3Score { get; set; } // Renamed from BestLevel3Score to match frontend
        public bool Level3Mastered { get; set; } = false;
        public string LastGeneratedContext { get; set; } // Cache for RAG context

        // Additional fields expected by frontend
        public int CurrentLevel { get; set; } = 3;
        public int MaxLevel { get; set; } = 3;
        public List<string> KeyConcepts { get; set; } = new List<string>();
        public string Level3CompletionDate { get; set; }
    }

    /// <summary>
    /// Level 3 review session data
    /// </summary>
    public class Level3ReviewSession
    {
        public string SessionId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string SessionType { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public List<string> AtomsToReview { get; set; } = new List<string>();
        public int TotalAtoms { get; set; }
        public int CurrentAtomIndex { get; set; }
        public int CompletedAtoms { get; set; }
        public Level3SessionSettings Settings { get; set; } = new Level3SessionSettings();
    }

    /// <summary>
    /// Level 3 session settings
    /// </summary>
    public class Level3SessionSettings
    {
        public bool ShowHints { get; set; } = true;
        public bool UseRAGContext { get; set; } = true;
        public int MaxCharacters { get; set; } = 2000; // Longer responses for application level
        public int MinWords { get; set; } = 100; // Minimum word count for application responses
        public bool UseAIEvaluation { get; set; } = true;
        public string PreferredQuestionType { get; set; } = "application"; // Only application type for Level 3
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>(); // Not used - kept for compatibility
    }

    /// <summary>
    /// Level 3 session progress tracking
    /// </summary>
    public class Level3SessionProgress
    {
        public int CurrentAtomIndex { get; set; }
        public int TotalAtoms { get; set; }
        public int CompletedAtoms { get; set; }
        public int TotalAnswers { get; set; }
        public int CorrectAnswers { get; set; }
        public int PartialAnswers { get; set; }
        public int IncorrectAnswers { get; set; }
        public double AverageScore { get; set; }
        public int HighScoreCount { get; set; } // Excellent (90+)
        public int MediumScoreCount { get; set; } // Good (70-89)
        public int LowScoreCount { get; set; } // NeedsImprovement + Inadequate (<70)
        public int AtomsAchievingMastery { get; set; } // Renamed from AtomsFullyMastered to match frontend
    }

    /// <summary>
    /// Level 3 performance metrics
    /// </summary>
    public class Level3PerformanceMetrics
    {
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public double OverallAccuracy { get; set; }
        public double AverageResponseTime { get; set; }
        public Dictionary<string, QuestionTypeMetrics> QuestionTypeMetrics { get; set; } = new();
        public int HintsUsed { get; set; }
        public double ApplicationMasteryRate { get; set; } // Percentage of concepts successfully applied
        public double ConceptualDepth { get; set; } // Depth of understanding demonstrated
    }

    /// <summary>
    /// Question type specific metrics for Level 3
    /// </summary>
    public class QuestionTypeMetrics
    {
        public string QuestionType { get; set; }
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public double AccuracyRate { get; set; }
        public double AverageScore { get; set; }
        public double AverageResponseTime { get; set; }
    }

    /// <summary>
    /// Level 3 specific question data
    /// </summary>
    public class Level3QuestionData
    {
        [JsonPropertyName("questionId")]
        public string QuestionId { get; set; }
        [JsonPropertyName("atomId")]
        public string AtomId { get; set; }
        [JsonPropertyName("questionType")]
        public string QuestionType { get; set; } // application - intelligent content-driven questions
        [JsonPropertyName("scenario")]
        public string Scenario { get; set; } // Real-world context/situation
        [JsonPropertyName("task")]
        public string Task { get; set; } // What the user needs to do
        [JsonPropertyName("constraints")]
        public List<string> Constraints { get; set; } = new List<string>(); // Limitations/requirements
        [JsonPropertyName("expectedOutput")]
        public string ExpectedOutput { get; set; } // What deliverable is expected
        [JsonPropertyName("evaluationCriteria")]
        public List<EvaluationCriterion> EvaluationCriteria { get; set; } = new List<EvaluationCriterion>();
        [JsonPropertyName("difficultyLevel")]
        public string DifficultyLevel { get; set; }
        [JsonPropertyName("estimatedTimeMinutes")]
        public int EstimatedTimeMinutes { get; set; }
        [JsonPropertyName("hints")]
        public List<string> Hints { get; set; } = new List<string>();
        [JsonPropertyName("sampleAnswerOutline")]
        public string SampleAnswerOutline { get; set; } // Guide for what a good answer looks like
        [JsonPropertyName("sampleAnswers")]
        public Dictionary<string, SampleAnswer> SampleAnswers { get; set; } = new Dictionary<string, SampleAnswer>(); // Sample answers for developer testing
        [JsonPropertyName("usedContext")]
        public RAGContextResult UsedContext { get; set; } // Context that was used to generate the question
        [JsonPropertyName("metadata")]
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Sample answer for developer testing and calibration
    /// </summary>
    public class SampleAnswer
    {
        [JsonPropertyName("score")]
        public int Score { get; set; } // 1-4 quality score

        [JsonPropertyName("response")]
        public string Response { get; set; } // The actual sample response text

        [JsonPropertyName("strengths")]
        public List<string> Strengths { get; set; } = new List<string>(); // What makes this answer good

        [JsonPropertyName("weaknesses")]
        public List<string> Weaknesses { get; set; } = new List<string>(); // What could be improved

        [JsonPropertyName("scoreBreakdown")]
        public Dictionary<string, int> ScoreBreakdown { get; set; } = new Dictionary<string, int>(); // Score per criterion
    }

    /// <summary>
    /// Evaluation criterion for Level 3 questions
    /// </summary>
    public class EvaluationCriterion
    {
        public string Name { get; set; }
        public string Description { get; set; }
        public double Weight { get; set; } // 0.0 to 1.0
        public int MaxScore { get; set; } // typically 4 or 5
        public Dictionary<int, string> RubricLevels { get; set; } = new Dictionary<int, string>(); // score -> description
        public List<string> Keywords { get; set; } = new List<string>(); // Key terms to look for
        public bool Required { get; set; } = false; // Must be present for passing grade
    }

    /// <summary>
    /// RAG context retrieval result
    /// </summary>
    public class RAGContextResult
    {
        public List<ContextChunk> RetrievedChunks { get; set; } = new List<ContextChunk>();
        public string CombinedContext { get; set; }
        public double RelevanceScore { get; set; }
        public double QualityScore { get; set; } // Quality score for context (0.0 to 1.0)
        public string SourceNoteId { get; set; }
        public List<string> RelatedAtomIds { get; set; } = new List<string>();
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Individual context chunk from RAG retrieval
    /// </summary>
    public class ContextChunk
    {
        public string Content { get; set; }
        public double RelevanceScore { get; set; }
        public string ChunkId { get; set; }
        public string SourceNoteId { get; set; }
        public int StartPosition { get; set; }
        public int EndPosition { get; set; }
        public string ChunkType { get; set; } // "semantic", "atom_centered", "sliding_window"
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Score for individual evaluation criterion
    /// </summary>
    public class CriterionScore
    {
        public string CriterionName { get; set; }
        public int Score { get; set; } // Raw score (e.g., 1-4 or 1-5)
        public int MaxScore { get; set; } // Maximum possible score for this criterion
        public double WeightedScore { get; set; } // Score * weight
        public double Weight { get; set; }
        public string Feedback { get; set; }
        public bool Met { get; set; } // Whether the criterion was met
        public List<string> EvidenceFound { get; set; } = new List<string>(); // Evidence in the response
        public List<string> MissingElements { get; set; } = new List<string>(); // What was missing
    }

    /// <summary>
    /// Level 3 question preferences
    /// </summary>
    public class Level3QuestionPreferences
    {
        public string LastQuestionType { get; set; }
        public List<string> PreferredQuestionTypes { get; set; } = new List<string>
        {
            "application" // Only application type for Level 3
        };
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public string DifficultyLevel { get; set; } = "intermediate"; // beginner, intermediate, advanced
        public bool IncludeRealWorldContext { get; set; } = true;
        public bool RequireMultiStepSolution { get; set; } = false;
        public int MaxContextLength { get; set; } = 1500; // Maximum context length for RAG
        public string IndustryFocus { get; set; } = "general"; // general, tech, business, science, etc.
    }

    /// <summary>
    /// Level 3 evaluation result
    /// Uses the same evaluation levels as Level 1 and Level 2 for consistency
    /// </summary>
    public class Level3EvaluationResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; } // 0-100 scale
        public string EvaluationLevel { get; set; } // "Excellent", "Good", "NeedsImprovement", "Inadequate"
        public string Feedback { get; set; }
        public string DetailedFeedback { get; set; }
        public List<CriterionScore> CriterionScores { get; set; } = new List<CriterionScore>();
        public List<string> Strengths { get; set; } = new List<string>();
        public List<string> AreasForImprovement { get; set; } = new List<string>();
        public List<string> NextSteps { get; set; } = new List<string>();
        public string NextAction { get; set; } // continue, retry, complete
        public bool ShouldRetry { get; set; }
        public bool ShouldProgress { get; set; }
        public bool HasAchievedMastery { get; set; }
        public double ConceptualUnderstanding { get; set; } // 0.0 to 1.0
        public double ApplicationSkill { get; set; } // 0.0 to 1.0
        public double PracticalRelevance { get; set; } // 0.0 to 1.0
        public int ReviewIntervalDays { get; set; }
        public string ReviewIntervalDescription { get; set; }
        public double ConfidenceScore { get; set; } // AI confidence in evaluation
        public Dictionary<string, object> DetailedAnalysis { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Detailed analysis of the response
    /// </summary>
    public class ResponseAnalysis
    {
        public int WordCount { get; set; }
        public int CharacterCount { get; set; }
        public double ReadabilityScore { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public List<string> MissingConcepts { get; set; } = new List<string>();
        public double StructureQuality { get; set; } // How well-structured the response is
        public double LogicalFlow { get; set; } // Logical progression of ideas
        public double PracticalFeasibility { get; set; } // How practical/realistic the solution is
        public List<string> KeyPhrases { get; set; } = new List<string>();
        public Dictionary<string, double> ConceptCoverage { get; set; } = new Dictionary<string, double>();
    }

    /// <summary>
    /// AI evaluation request for external AI service
    /// </summary>
    public class AIEvaluationRequest
    {
        public string Question { get; set; }
        public string UserResponse { get; set; }
        public string AtomContent { get; set; }
        public string Context { get; set; }
        public List<EvaluationCriterion> Criteria { get; set; } = new List<EvaluationCriterion>();
        public string QuestionType { get; set; }
        public string DifficultyLevel { get; set; }
    }

    /// <summary>
    /// AI evaluation response from external AI service
    /// </summary>
    public class AIEvaluationResponse
    {
        public int OverallScore { get; set; }
        public string EvaluationLevel { get; set; }
        public string Feedback { get; set; }
        public string DetailedFeedback { get; set; }
        public List<CriterionScore> CriterionScores { get; set; } = new List<CriterionScore>();
        public ResponseAnalysis Analysis { get; set; } = new ResponseAnalysis();
        public double ConfidenceScore { get; set; }
        public List<string> Strengths { get; set; } = new List<string>();
        public List<string> Improvements { get; set; } = new List<string>();
        public List<string> NextSteps { get; set; } = new List<string>();
    }

    /// <summary>
    /// Options for RAG context retrieval
    /// </summary>
    public class RAGRetrievalOptions
    {
        public int MaxChunks { get; set; } = 5;
        public int MaxContextLength { get; set; } = 1500;
        public double MinRelevanceScore { get; set; } = 0.3;
        public List<string> QueryTypes { get; set; } = new List<string>
        {
            "direct", "application", "examples", "scenarios", "problems"
        };
        public bool IncludeRelatedAtoms { get; set; } = true;
        public bool UseHybridSearch { get; set; } = true; // Combine semantic + keyword search
        public string DifficultyFilter { get; set; } = "all"; // all, beginner, intermediate, advanced
        public List<string> ExcludeChunkTypes { get; set; } = new List<string>();
        public bool ReRankResults { get; set; } = true;
    }

    /// <summary>
    /// Chunking strategy for notes
    /// </summary>
    public class ChunkingStrategy
    {
        public string StrategyType { get; set; } // "semantic", "atom_centered", "sliding_window", "hybrid"
        public int ChunkSize { get; set; } = 512;
        public int OverlapSize { get; set; } = 128;
        public bool PreserveSentenceBoundaries { get; set; } = true;
        public bool IncludeAtomContext { get; set; } = true;
        public int AtomContextWindow { get; set; } = 200; // Characters before/after atom
    }

    /// <summary>
    /// Embedding configuration for RAG
    /// </summary>
    public class EmbeddingConfig
    {
        public string Model { get; set; } = "text-embedding-3-large";
        public int Dimensions { get; set; } = 3072;
        public bool NormalizeEmbeddings { get; set; } = true;
        public string Provider { get; set; } = "openai"; // openai, azure, local
    }

    /// <summary>
    /// Vector search configuration
    /// </summary>
    public class VectorSearchConfig
    {
        public string IndexName { get; set; } = "learning-notes";
        public string SearchType { get; set; } = "hybrid"; // semantic, keyword, hybrid
        public double SemanticWeight { get; set; } = 0.7;
        public double KeywordWeight { get; set; } = 0.3;
        public int TopK { get; set; } = 10;
        public bool UseReranking { get; set; } = true;
        public string RerankingModel { get; set; } = "cross-encoder";
    }
}
