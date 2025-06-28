using Amazon.Lambda.Core;
using Common.Models;
using System.Threading.Tasks;
using System.Collections.Generic;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Interface for RAG (Retrieval-Augmented Generation) context service
    /// Handles context retrieval from notes for Level 3 question generation
    /// </summary>
    public interface IRAGContextService
    {
        /// <summary>
        /// Retrieve relevant context chunks for an atom using RAG techniques
        /// </summary>
        Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            RAGRetrievalOptions options,
            ILambdaContext context);

        /// <summary>
        /// Process and chunk a note for RAG indexing
        /// </summary>
        Task<List<ContextChunk>> ProcessNoteForRAGAsync(
            string noteId,
            string noteContent,
            List<string> atomIds,
            ILambdaContext context);

        /// <summary>
        /// Update RAG index when notes or atoms are modified
        /// </summary>
        Task UpdateRAGIndexAsync(
            string noteId,
            string noteContent,
            List<string> atomIds,
            ILambdaContext context);

        /// <summary>
        /// Search for similar contexts across all user notes
        /// </summary>
        Task<List<ContextChunk>> SearchSimilarContextsAsync(
            string query,
            string userId,
            int maxResults,
            ILambdaContext context);

        /// <summary>
        /// Get context around a specific atom within a note
        /// </summary>
        Task<ContextChunk> GetAtomContextAsync(
            string atomId,
            string noteId,
            int contextWindowSize,
            ILambdaContext context);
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

    /// <summary>
    /// Context enrichment options
    /// </summary>
    public class ContextEnrichment
    {
        public bool IncludeRelatedConcepts { get; set; } = true;
        public bool IncludeExamples { get; set; } = true;
        public bool IncludeApplications { get; set; } = true;
        public bool IncludeConnections { get; set; } = true;
        public int MaxRelatedConcepts { get; set; } = 3;
        public int MaxExamples { get; set; } = 2;
    }

    /// <summary>
    /// RAG processing result
    /// </summary>
    public class RAGProcessingResult
    {
        public string NoteId { get; set; }
        public int TotalChunks { get; set; }
        public List<ContextChunk> ProcessedChunks { get; set; } = new List<ContextChunk>();
        public bool IndexUpdated { get; set; }
        public string ProcessingStatus { get; set; }
        public List<string> Errors { get; set; } = new List<string>();
        public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
    }

    /// <summary>
    /// Search query for RAG
    /// </summary>
    public class RAGSearchQuery
    {
        public string Query { get; set; }
        public string QueryType { get; set; } // direct, application, examples, scenarios, problems
        public string UserId { get; set; }
        public List<string> FilterNoteIds { get; set; } = new List<string>();
        public List<string> FilterAtomIds { get; set; } = new List<string>();
        public Dictionary<string, object> Filters { get; set; } = new Dictionary<string, object>();
    }
}
