using System;
using System.Collections.Generic;
using Common.Responses;
using Common.Enums;

namespace Common.Models
{
    /// <summary>
    /// Unified review session that handles all 3 levels in one cohesive flow
    /// Replaces individual Level1/2/3 session models
    /// </summary>
    public class UnifiedReviewSession
    {
        public string SessionId { get; set; }
        public string UserId { get; set; }
        public DateTime StartTime { get; set; }
        public DateTime? EndTime { get; set; }
        public string Status { get; set; } = "active"; // active, paused, completed, abandoned
        public int CurrentAtomIndex { get; set; } = 0;
        public List<UnifiedAtomProgress> AtomProgresses { get; set; } = new List<UnifiedAtomProgress>();
        public UnifiedSessionSettings Settings { get; set; } = new UnifiedSessionSettings();
        public UnifiedSessionMetrics Metrics { get; set; } = new UnifiedSessionMetrics();

        /// <summary>
        /// Type of review session: "daily" for priority-based daily reviews, "note-specific" for single-note reviews
        /// </summary>
        public string SessionType { get; set; } = "daily";

        /// <summary>
        /// For note-specific sessions, the ID of the note being reviewed
        /// </summary>
        public string NoteId { get; set; }
        public DateTime LastActivityTime { get; set; }
        public long TTL { get; set; } // DynamoDB TTL
    }

    /// <summary>
    /// Tracks progress for a single atom through all 3 levels within a unified session
    /// Consolidates Level1/2/3 specific progress tracking
    /// </summary>
    public class UnifiedAtomProgress
    {
        public string AtomId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string NoteId { get; set; } // For Level 3 RAG context
        public string NoteTitle { get; set; } // Title of the source note
        public int StartingLevel { get; set; } // 1, 2, or 3 based on atom history
        public int CurrentLevel { get; set; } // Current level being attempted
        public int MaxLevelReached { get; set; } = 0; // Highest level completed in this session
        public bool IsCompleted { get; set; } = false; // True when atom completes all levels or fails

        // Scoring fields for frontend display
        public double DifficultyScore { get; set; } = 0.5; // 0.0 to 1.0, higher = more difficult
        public double ImportanceScore { get; set; } = 0.5; // 0.0 to 1.0, higher = more important
        
        // Level-specific attempt tracking
        public List<UnifiedAttempt> Level1Attempts { get; set; } = new List<UnifiedAttempt>();
        public List<UnifiedAttempt> Level2Attempts { get; set; } = new List<UnifiedAttempt>();
        public List<UnifiedAttempt> Level3Attempts { get; set; } = new List<UnifiedAttempt>();
        
        // Current question data (stored for evaluation)
        public UnifiedQuestionData CurrentQuestion { get; set; }

        // Level 3 specific fields
        public int QuestionSwapCount { get; set; } = 0; // Track difficulty swaps for Level 3
        
        // Final results for this atom in this session
        public bool Level1Passed { get; set; } = false;
        public bool Level2Passed { get; set; } = false;
        public bool Level3Passed { get; set; } = false;
        public int FinalScore { get; set; } = 0; // Highest score achieved
        public string CompletionStatus { get; set; } = "not_started"; // not_started, in_progress, completed, failed
    }

    /// <summary>
    /// Demo answer for testing Level 3 evaluation system
    /// </summary>
    public class DemoAnswer
    {
        public string AnswerText { get; set; }
        public int ExpectedScore { get; set; } // 0-100
        public string ScoreLevel { get; set; } // "Excellent", "Good", "Fair", "Poor"
        public string Description { get; set; } // What makes this answer achieve this score
        public List<string> KeyStrengths { get; set; } = new List<string>();
        public List<string> KeyWeaknesses { get; set; } = new List<string>();
    }

    /// <summary>
    /// Unified attempt data that works for all 3 levels
    /// Consolidates Level1/2/3 specific attempt models
    /// </summary>
    public class UnifiedAttempt
    {
        public string AttemptId { get; set; }
        public string QuestionId { get; set; } // Link to specific question in UnifiedSessionQuestions
        public string AtomId { get; set; } // Added for statistics and filtering
        public string UserId { get; set; } // Added for statistics and filtering
        public int AttemptNumber { get; set; } // 1, 2, 3 for Level 1; always 1 for Level 2&3
        public int Level { get; set; } // 1, 2, or 3
        public DateTime Timestamp { get; set; }
        public string QuestionType { get; set; }
        public string UserAnswer { get; set; }
        public bool IsCorrect { get; set; }
        public int Score { get; set; } // 0-100
        public int ResponseTimeMs { get; set; }
        public UnifiedEvaluationResult EvaluationResult { get; set; }

        // Raw JSON string for Level 3 evaluation results (for rich feedback processing)
        public string EvaluationResultJson { get; set; }
    }

    /// <summary>
    /// Unified question data that works for all 3 levels
    /// Consolidates LevelQuestionData, Level2QuestionResponse, Level3QuestionData
    /// </summary>
    public class UnifiedQuestionData
    {
        public string QuestionId { get; set; }
        public string AtomId { get; set; }
        public int Level { get; set; } // 1, 2, or 3
        public string QuestionType { get; set; }
        
        // Level 1 fields (multiple choice, true/false, etc.)
        public string Question { get; set; }
        public List<string> Options { get; set; } = new List<string>();
        public string CorrectAnswer { get; set; }
        public List<string> Hints { get; set; } = new List<string>();

        // Level 1 specific fields for different question types
        public List<QuestionPair> Pairs { get; set; } = new List<QuestionPair>(); // For matching questions
        public string Front { get; set; } // For flashcard questions
        public string Back { get; set; }  // For flashcard questions

        // Atom content field (used by Level 2 for evaluation)
        public string AtomContent { get; set; } // The actual atom content for Level 2 evaluation

        // Level 2 fields (essay questions) - NoteParagraph is NOT used for Level 2
        public List<string> KeyConcepts { get; set; } = new List<string>();
        public string QuestionStyle { get; set; }

        // Level 3 fields (application questions) - NoteParagraph is ONLY used for Level 3
        public string NoteParagraph { get; set; }
        public string Scenario { get; set; }
        public List<EvaluationCriterion> EvaluationCriteria { get; set; } = new List<EvaluationCriterion>();
        public List<SampleAnswer> SampleAnswers { get; set; } = new List<SampleAnswer>();
        public RAGContextResult UsedContext { get; set; }

        // Demo answers for testing (Level 3 only) - not stored in database
        public List<DemoAnswer> DemoAnswers { get; set; } = new List<DemoAnswer>();

        // Level 3 evaluation data for improved assessment accuracy
        public Level3EvaluationData EvaluationData { get; set; }

        // Common metadata
        public DateTime GeneratedAt { get; set; }
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Level 3 evaluation data for improved assessment accuracy
    /// Contains the expected approach and evaluation criteria generated during question creation
    /// </summary>
    public class Level3EvaluationData
    {
        public string ExpectedApproach { get; set; }
        public List<string> EvaluationPoints { get; set; } = new List<string>();
        public List<string> KeyChallenges { get; set; } = new List<string>();
        public string RealWorldRelevance { get; set; }
        public string Context { get; set; }
        public string DifficultyLevel { get; set; }
        public string QuestionType { get; set; }
        public long GenerationTimestamp { get; set; }
    }

    /// <summary>
    /// Unified evaluation result that works for all 3 levels
    /// Consolidates Level1EvaluationResult, Level2EvaluationResult, Level3EvaluationResult
    /// Enhanced with comprehensive feedback and learning recommendations
    /// </summary>
    public class UnifiedEvaluationResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; } // 0-100 scale
        public int Level { get; set; } // 1, 2, or 3
        public string EvaluationLevel { get; set; } // "Excellent", "Good", "NeedsImprovement", "Inadequate"
        public string Feedback { get; set; }
        public string DetailedFeedback { get; set; }
        public string Explanation { get; set; }
        public string CorrectAnswer { get; set; }

        // Level 1 specific
        public bool ShouldRetry { get; set; }
        public bool ShouldProgress { get; set; }

        // Level 2 specific
        public bool ShouldUnlockLevel3 { get; set; }
        public double SemanticSimilarity { get; set; }
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public List<string> MissingConcepts { get; set; } = new List<string>();

        // Level 3 specific - enhanced with comprehensive feedback
        public List<string> Strengths { get; set; } = new List<string>();
        public List<string> AreasForImprovement { get; set; } = new List<string>();
        public List<string> NextSteps { get; set; } = new List<string>();
        public bool HasAchievedMastery { get; set; }
        public double ConfidenceScore { get; set; }

        // Level 3 detailed scoring from Python Lambda
        public int ConceptualUnderstanding { get; set; }
        public int AppliedThinking { get; set; }
        public int DepthAndQuality { get; set; }
        public int Communication { get; set; }

        // Actual Level 3 feedback fields from Python function
        public List<string> CorrectAspects { get; set; } = new List<string>();
        public List<string> IncorrectAspects { get; set; } = new List<string>();
        public List<string> MissingAspects { get; set; } = new List<string>();
        public List<string> KnowledgeGaps { get; set; } = new List<string>();
        public string TeacherComment { get; set; } = "";
        public List<string> StudyRecommendations { get; set; } = new List<string>();
        public List<string> ConceptsToReview { get; set; } = new List<string>();
        public List<string> PracticeActivities { get; set; } = new List<string>();
        public string EvaluationReasoning { get; set; } = "";

        // Common progression logic
        public string NextAction { get; set; } // continue, retry, complete, progress_to_next_level
        public int ReviewIntervalDays { get; set; }
        public string ReviewIntervalDescription { get; set; }
        public Dictionary<string, object> DetailedAnalysis { get; set; } = new Dictionary<string, object>();

        // Metadata for enhanced evaluation
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();

        // Evaluation metadata from Level 3 Evaluation Function
        public EvaluationMetadata EvaluationMetadata { get; set; } = new EvaluationMetadata();
    }

    /// <summary>
    /// Unified session settings that work for all 3 levels
    /// Consolidates Level1/2/3 specific settings
    /// </summary>
    public class UnifiedSessionSettings
    {
        // Level 1 settings
        public bool ShowHints { get; set; } = true;
        public List<string> PreferredQuestionTypes { get; set; } = new List<string>();
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public int MaxAttemptsPerAtom { get; set; } = 3; // Only applies to Level 1
        public bool AutoProgressOnCorrect { get; set; } = true;
        
        // Level 2 settings
        public bool UseAIEvaluation { get; set; } = true;
        public int MinWordCount { get; set; } = 50;
        public int MaxCharacters { get; set; } = 2000;
        
        // Level 3 settings
        public bool UseRAGContext { get; set; } = true;
        public string PreferredDifficultyLevel { get; set; } = "medium";
        public List<string> DisabledLevel3QuestionTypes { get; set; } = new List<string>();
        
        // Common settings
        public bool EnableDetailedFeedback { get; set; } = true;
        public bool TrackResponseTime { get; set; } = true;
    }

    /// <summary>
    /// Decision result for question generation logic
    /// Used to determine whether to generate new questions for retry attempts
    /// </summary>
    public class QuestionGenerationDecision
    {
        public bool ShouldGenerate { get; set; }
        public string Reason { get; set; }
        public UnifiedSessionQuestion ExistingQuestion { get; set; }
    }

    /// <summary>
    /// Unified session metrics that track performance across all levels
    /// </summary>
    public class UnifiedSessionMetrics
    {
        public int TotalAtoms { get; set; }
        public int CompletedAtoms { get; set; }
        public int AtomsPassedLevel1 { get; set; }
        public int AtomsPassedLevel2 { get; set; }
        public int AtomsPassedLevel3 { get; set; }
        public int TotalAttempts { get; set; }
        public int TotalCorrectAttempts { get; set; }
        public double AverageScore { get; set; }
        public int TotalResponseTimeMs { get; set; }
        public double AverageResponseTimeMs { get; set; }
        public int HighScoreCount { get; set; } // Scores >= 90
        public int MediumScoreCount { get; set; } // Scores 70-89
        public int LowScoreCount { get; set; } // Scores < 70
        public int AtomsAchievingMastery { get; set; }
        public DateTime SessionStartTime { get; set; }
        public DateTime? SessionEndTime { get; set; }
        public int SessionDurationMinutes { get; set; }
    }

    /// <summary>
    /// Unified atom data for review selection
    /// Consolidates AtomForLevel1Review, AtomForLevel2Review, AtomForLevel3Review
    /// </summary>
    public class UnifiedAtomForReview
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string NoteId { get; set; }
        public string Type { get; set; } = "concept";
        public List<string> Tags { get; set; } = new List<string>();

        // Current progression state
        public int CurrentLevel { get; set; } = 1; // 1, 2, or 3
        public int MaxLevel { get; set; } = 3;

        /// <summary>
        /// Review level stored in database (1, 2, 3, or 4 for completed)
        /// This is the authoritative level that should be displayed in UI
        /// </summary>
        public int ReviewLevel { get; set; } = 1;

        // Priority field removed - calculated dynamically from UnifiedAttempts table
        public string LastReviewDate { get; set; }

        // Priority calculation factors
        public double DifficultyScore { get; set; } = 0.5; // 0.0 to 1.0, higher = more difficult
        public double ImportanceScore { get; set; } = 0.5; // 0.0 to 1.0, higher = more important
        
        // Level-specific status tracking
        public string Level1Status { get; set; } = "not_started"; // not_started, in_progress, completed, failed
        public string Level2Status { get; set; } = "locked"; // locked, not_started, in_progress, completed, failed
        public string Level3Status { get; set; } = "locked"; // locked, not_started, in_progress, completed, failed
        
        // Level-specific attempt and score tracking
        public int Level1AttemptCount { get; set; } = 0;
        public int Level1CorrectCount { get; set; } = 0;
        public string LastLevel1QuestionType { get; set; }
        public string LastLevel1Date { get; set; }
        public int BestLevel1Score { get; set; } = 0;
        
        public string LastLevel2QuestionType { get; set; }
        public string LastLevel2Date { get; set; }
        public int BestLevel2Score { get; set; } = 0;
        public bool Level3Unlocked { get; set; } = false;
        
        public string LastLevel3QuestionType { get; set; }
        public string LastLevel3Date { get; set; }
        public int LastLevel3Score { get; set; } = 0;
        public bool Level3Mastered { get; set; } = false;
        
        // Mastery tracking
        public double Level1Mastery { get; set; } = 0.0; // 0.0 to 1.0
        public double Level2Mastery { get; set; } = 0.0; // 0.0 to 1.0
        public double Level3Mastery { get; set; } = 0.0; // 0.0 to 1.0
        public bool HasAchievedFullMastery { get; set; } = false;

        // Today's review status tracking for UI display
        /// <summary>
        /// Today's review status: "not_reviewed", "completed", "failed", "reviewed"
        /// </summary>
        public string TodayReviewStatus { get; set; } = "not_reviewed";

        /// <summary>
        /// Whether the atom was completed today
        /// </summary>
        public bool TodayReviewCompleted { get; set; } = false;

        /// <summary>
        /// If failed today, which level it failed at (1, 2, or 3)
        /// </summary>
        public int? TodayFailedAtLevel { get; set; }
    }

    /// <summary>
    /// RAG context result for Level 3 questions - simplified
    /// </summary>
    public class RAGContextResult
    {
        public List<ContextChunk> RelevantChunks { get; set; } = new List<ContextChunk>();
        public double TotalRelevanceScore { get; set; }
        public string SearchQuery { get; set; } = "";
        public int ChunksRetrieved { get; set; }
        public DateTime RetrievedAt { get; set; }
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();

        // Additional properties used by the code
        public string CombinedContext { get; set; } = "";
        public double RelevanceScore { get; set; }
        public double QualityScore { get; set; }
        public string SourceNoteId { get; set; } = "";
        public List<ContextChunk> RetrievedChunks { get; set; } = new List<ContextChunk>();
        public List<string> RelatedAtomIds { get; set; } = new List<string>();
    }

    /// <summary>
    /// Context chunk from RAG retrieval - simplified
    /// </summary>
    public class ContextChunk
    {
        public string ChunkId { get; set; } = "";
        public string Content { get; set; } = "";
        public string Source { get; set; } = ""; // Note title or file name
        public double RelevanceScore { get; set; }
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();

        // Additional properties used by the code
        public string SourceNoteId { get; set; } = "";
        public string ChunkType { get; set; } = "";
        public int StartPosition { get; set; }
        public int EndPosition { get; set; }
    }

    /// <summary>
    /// Legacy alias for backward compatibility
    /// </summary>
    public class AtomForLevel3Review : UnifiedAtomForReview
    {
    }

    /// <summary>
    /// Legacy alias for backward compatibility
    /// </summary>
    public class Level3QuestionData : UnifiedQuestionData
    {
    }

    /// <summary>
    /// Level 3 session progress tracking - simplified
    /// </summary>
    public class Level3SessionProgress
    {
        public string SessionId { get; set; } = "";
        public string UserId { get; set; } = "";
        public int TotalAtoms { get; set; }
        public int CompletedAtoms { get; set; }
        public int CurrentAtomIndex { get; set; }
        public List<string> CompletedAtomIds { get; set; } = new List<string>();
        public double AverageScore { get; set; }
        public int TotalQuestions { get; set; }
        public int CorrectAnswers { get; set; }
        public DateTime StartTime { get; set; }
        public DateTime? EndTime { get; set; }
        public string Status { get; set; } = "active"; // active, completed, paused
    }

    /// <summary>
    /// Level 3 performance metrics - simplified
    /// </summary>
    public class Level3PerformanceMetrics
    {
        public double AverageScore { get; set; }
        public int TotalAttempts { get; set; }
        public int SuccessfulAttempts { get; set; }
        public double SuccessRate { get; set; }
        public int AtomsWithMastery { get; set; }
        public double AverageResponseTime { get; set; }
        public Dictionary<string, int> QuestionTypePerformance { get; set; } = new Dictionary<string, int>();
        public List<string> StrengthAreas { get; set; } = new List<string>();
        public List<string> ImprovementAreas { get; set; } = new List<string>();
    }

    /// <summary>
    /// Level 3 session settings - simplified
    /// </summary>
    public class Level3SessionSettings
    {
        public bool UseRAGContext { get; set; } = true;
        public string PreferredDifficultyLevel { get; set; } = "medium";
        public List<string> DisabledQuestionTypes { get; set; } = new List<string>();
        public bool EnableDetailedFeedback { get; set; } = true;
        public bool TrackResponseTime { get; set; } = true;
        public int MaxContextChunks { get; set; } = 5;
        public double MinRelevanceScore { get; set; } = 0.3;
    }

    /// <summary>
    /// Simplified criterion score for Level 3 - just basic scoring without complex criteria
    /// </summary>
    public class CriterionScore
    {
        public string CriterionName { get; set; } = "";
        public int Score { get; set; } // Raw score (0-100)
        public string Feedback { get; set; } = "";

        // Additional properties used by the code
        public int MaxScore { get; set; } = 100;
        public double Weight { get; set; } = 1.0;
        public double WeightedScore { get; set; }
        public bool Met { get; set; }
        public List<string> EvidenceFound { get; set; } = new List<string>();
        public List<string> MissingElements { get; set; } = new List<string>();
    }

    /// <summary>
    /// AI evaluation response for unified evaluation system - enhanced with comprehensive feedback
    /// </summary>
    public class AIEvaluationResponse
    {
        // Main evaluation results
        public int OverallScore { get; set; }
        public string EvaluationLevel { get; set; } = "";
        public string Feedback { get; set; } = "";
        public string DetailedFeedback { get; set; } = "";

        // Enhanced Level 3 evaluation fields from Lambda function
        public List<string> CorrectAspects { get; set; } = new List<string>();
        public List<string> IncorrectAspects { get; set; } = new List<string>();
        public List<string> MissingAspects { get; set; } = new List<string>();
        public List<string> Improvements { get; set; } = new List<string>();

        // Detailed scoring breakdown
        public int ConceptualUnderstanding { get; set; }
        public int AppliedThinking { get; set; }
        public int DepthAndQuality { get; set; }
        public int Communication { get; set; }

        // Legacy evaluation details (for backward compatibility)
        public List<string> Strengths { get; set; } = new List<string>();
        public List<string> NextSteps { get; set; } = new List<string>();
        public double ConfidenceScore { get; set; }
        public List<CriterionScore> CriterionScores { get; set; } = new List<CriterionScore>();

        // Unified fields for both Level 2 and Level 3 compatibility
        public double SemanticSimilarity { get; set; }
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public List<string> MissingConcepts { get; set; } = new List<string>();
        public string NextAction { get; set; } = "";
        public int ReviewIntervalDays { get; set; }

        // Additional Level 3 feedback fields
        public List<string> KnowledgeGaps { get; set; } = new List<string>();
        public string TeacherComment { get; set; } = "";
        public List<string> StudyRecommendations { get; set; } = new List<string>();
        public List<string> ConceptsToReview { get; set; } = new List<string>();
        public List<string> PracticeActivities { get; set; } = new List<string>();
        public string EvaluationReasoning { get; set; } = "";
        public List<string> ConceptGaps { get; set; } = new List<string>();
        public List<string> LearningRecommendations { get; set; } = new List<string>();
        public List<string> KeyInsights { get; set; } = new List<string>();
        public List<string> MasteryIndicators { get; set; } = new List<string>();
        public List<string> CommonMistakes { get; set; } = new List<string>();
        public List<string> ResourceSuggestions { get; set; } = new List<string>();
        public string ProfessionalRelevance { get; set; } = "";

        // Metadata for enhanced evaluation
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();

        // New evaluation metadata field from Level 3 Evaluation Function
        public EvaluationMetadata EvaluationMetadata { get; set; } = new EvaluationMetadata();
    }

    /// <summary>
    /// Evaluation metadata from Level 3 Evaluation Function
    /// </summary>
    public class EvaluationMetadata
    {
        public string QuestionId { get; set; } = "";
        public string EvaluationTime { get; set; } = "";
        public double TextSimilarity { get; set; }
        public bool PenaltyApplied { get; set; }
        public string EvaluationMethod { get; set; } = "";
        public string ModelVersion { get; set; } = "";
        public Dictionary<string, object> AdditionalData { get; set; } = new Dictionary<string, object>();
    }



    /// <summary>
    /// Simplified evaluation criterion - just basic structure without complex logic
    /// </summary>
    public class EvaluationCriterion
    {
        public string Name { get; set; } = "";
        public string Description { get; set; } = "";
        public int MaxScore { get; set; } = 100;
        public double Weight { get; set; } = 1.0;
        public List<string> KeyIndicators { get; set; } = new List<string>();
        public bool IsRequired { get; set; } = true;
    }

    /// <summary>
    /// Sample answer for Level 3 questions - simplified
    /// </summary>
    public class SampleAnswer
    {
        public string AnswerText { get; set; } = "";
        public int ExpectedScore { get; set; } // 0-100
        public string ScoreLevel { get; set; } = ""; // "Excellent", "Good", "Fair", "Poor"
        public string Description { get; set; } = ""; // What makes this answer achieve this score
        public List<string> KeyStrengths { get; set; } = new List<string>();
        public List<string> KeyWeaknesses { get; set; } = new List<string>();

        // Additional properties used by the code
        public int Score { get; set; } // Alias for ExpectedScore
        public string Response { get; set; } = ""; // Alias for AnswerText
        public List<string> Strengths { get; set; } = new List<string>(); // Alias for KeyStrengths
        public List<string> Weaknesses { get; set; } = new List<string>(); // Alias for KeyWeaknesses
        public Dictionary<string, object> ScoreBreakdown { get; set; } = new Dictionary<string, object>();
    }

}
