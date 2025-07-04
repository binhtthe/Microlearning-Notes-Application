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
        /// Retrieve relevant context chunks for an atom using dynamic RAG techniques
        /// </summary>
        Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Retrieve relevant context chunks for an atom using RAG techniques with explicit options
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
