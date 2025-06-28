using Amazon.Lambda.Core;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Implementation of RAG (Retrieval-Augmented Generation) context service
    /// Handles context retrieval from notes for Level 3 question generation
    /// </summary>
    public class RAGContextService : IRAGContextService
    {
        private readonly string _notesTableName;
        private readonly string _atomsTableName;
        private readonly EmbeddingConfig _embeddingConfig;
        private readonly VectorSearchConfig _vectorSearchConfig;

        public RAGContextService(
            string notesTableName = "Notes",
            string atomsTableName = "Atoms")
        {
            _notesTableName = notesTableName;
            _atomsTableName = atomsTableName;
            _embeddingConfig = new EmbeddingConfig();
            _vectorSearchConfig = new VectorSearchConfig();
        }

        public async Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            RAGRetrievalOptions options,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[RAG] Retrieving context for atom content: {atomContent?.Substring(0, Math.Min(50, atomContent?.Length ?? 0))}...");

            try
            {
                // Step 1: Generate multiple query variations for better retrieval
                var queries = GenerateQueryVariations(atomContent, options.QueryTypes);
                
                // Step 2: Retrieve chunks for each query
                var allChunks = new List<ContextChunk>();
                foreach (var query in queries)
                {
                    var chunks = await SearchContextChunksAsync(query, noteId, userId, options, context);
                    allChunks.AddRange(chunks);
                }

                // Step 3: Deduplicate and rerank results
                var uniqueChunks = DeduplicateChunks(allChunks);
                var rankedChunks = options.ReRankResults ? ReRankChunks(uniqueChunks, atomContent) : uniqueChunks;

                // Step 4: Select top chunks and combine context
                var selectedChunks = rankedChunks.Take(options.MaxChunks).ToList();
                var combinedContext = CombineContextChunks(selectedChunks, options.MaxContextLength);

                // Step 5: Calculate overall relevance score
                var relevanceScore = selectedChunks.Any() ? selectedChunks.Average(c => c.RelevanceScore) : 0.0;

                // Step 6: Find related atoms
                var relatedAtomIds = await FindRelatedAtomsAsync(atomContent, noteId, context);

                context.Logger.LogInformation($"[RAG] Retrieved {selectedChunks.Count} context chunks with average relevance: {relevanceScore:F3}");

                return new RAGContextResult
                {
                    RetrievedChunks = selectedChunks,
                    CombinedContext = combinedContext,
                    RelevanceScore = relevanceScore,
                    SourceNoteId = noteId,
                    RelatedAtomIds = relatedAtomIds,
                    Metadata = new Dictionary<string, object>
                    {
                        ["query_count"] = queries.Count,
                        ["total_chunks_found"] = allChunks.Count,
                        ["deduplication_ratio"] = allChunks.Count > 0 ? (double)uniqueChunks.Count / allChunks.Count : 0,
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error retrieving context: {ex.Message}");
                
                // Return empty result on error
                return new RAGContextResult
                {
                    RetrievedChunks = new List<ContextChunk>(),
                    CombinedContext = string.Empty,
                    RelevanceScore = 0.0,
                    SourceNoteId = noteId,
                    RelatedAtomIds = new List<string>(),
                    Metadata = new Dictionary<string, object>
                    {
                        ["error"] = ex.Message,
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };
            }
        }

        public async Task<List<ContextChunk>> ProcessNoteForRAGAsync(
            string noteId,
            string noteContent,
            List<string> atomIds,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[RAG] Processing note {noteId} for RAG indexing with {atomIds.Count} atoms");

            try
            {
                var chunks = new List<ContextChunk>();
                var chunkingStrategy = new ChunkingStrategy();

                // Strategy 1: Semantic chunking (by paragraphs/sections)
                var semanticChunks = CreateSemanticChunks(noteContent, chunkingStrategy);
                chunks.AddRange(semanticChunks);

                // Strategy 2: Atom-centered chunking
                var atomChunks = await CreateAtomCenteredChunksAsync(noteContent, atomIds, chunkingStrategy, context);
                chunks.AddRange(atomChunks);

                // Strategy 3: Sliding window chunking for continuity
                var slidingChunks = CreateSlidingWindowChunks(noteContent, chunkingStrategy);
                chunks.AddRange(slidingChunks);

                // Add metadata to all chunks
                foreach (var chunk in chunks)
                {
                    chunk.SourceNoteId = noteId;
                    chunk.Metadata["note_id"] = noteId;
                    chunk.Metadata["related_atoms"] = atomIds;
                    chunk.Metadata["processing_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
                }

                context.Logger.LogInformation($"[RAG] Created {chunks.Count} chunks for note {noteId}");
                return chunks;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error processing note for RAG: {ex.Message}");
                return new List<ContextChunk>();
            }
        }

        public async Task UpdateRAGIndexAsync(
            string noteId,
            string noteContent,
            List<string> atomIds,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[RAG] Updating RAG index for note {noteId}");

            try
            {
                // Process note into chunks
                var chunks = await ProcessNoteForRAGAsync(noteId, noteContent, atomIds, context);

                // TODO: In a real implementation, this would:
                // 1. Generate embeddings for each chunk using OpenAI or similar
                // 2. Store embeddings in a vector database (Pinecone, Weaviate, etc.)
                // 3. Update the search index

                // For now, we'll simulate the process
                context.Logger.LogInformation($"[RAG] Successfully updated index with {chunks.Count} chunks");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error updating RAG index: {ex.Message}");
                throw;
            }
        }

        public async Task<List<ContextChunk>> SearchSimilarContextsAsync(
            string query,
            string userId,
            int maxResults,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[RAG] Searching similar contexts for query: {query?.Substring(0, Math.Min(50, query?.Length ?? 0))}...");

            try
            {
                // TODO: In a real implementation, this would:
                // 1. Generate embedding for the query
                // 2. Search vector database for similar chunks
                // 3. Apply user-specific filters
                // 4. Return ranked results

                // For now, return empty list
                return new List<ContextChunk>();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error searching similar contexts: {ex.Message}");
                return new List<ContextChunk>();
            }
        }

        public async Task<ContextChunk> GetAtomContextAsync(
            string atomId,
            string noteId,
            int contextWindowSize,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[RAG] Getting context for atom {atomId} in note {noteId}");

            try
            {
                // TODO: In a real implementation, this would:
                // 1. Find the atom's position in the note
                // 2. Extract context around the atom
                // 3. Return as a ContextChunk

                // For now, return empty chunk
                return new ContextChunk
                {
                    ChunkId = $"atom_context_{atomId}",
                    Content = string.Empty,
                    SourceNoteId = noteId,
                    ChunkType = "atom_centered",
                    RelevanceScore = 1.0,
                    Metadata = new Dictionary<string, object>
                    {
                        ["atom_id"] = atomId,
                        ["context_window_size"] = contextWindowSize
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error getting atom context: {ex.Message}");
                throw;
            }
        }

        // Private helper methods
        private List<string> GenerateQueryVariations(string atomContent, List<string> queryTypes)
        {
            var queries = new List<string> { atomContent };

            foreach (var queryType in queryTypes)
            {
                switch (queryType.ToLower())
                {
                    case "application":
                        queries.Add($"application of {atomContent}");
                        queries.Add($"how to use {atomContent}");
                        break;
                    case "examples":
                        queries.Add($"example of {atomContent}");
                        queries.Add($"{atomContent} examples");
                        break;
                    case "scenarios":
                        queries.Add($"scenario with {atomContent}");
                        queries.Add($"real world {atomContent}");
                        break;
                    case "problems":
                        queries.Add($"problem solving with {atomContent}");
                        queries.Add($"{atomContent} challenges");
                        break;
                }
            }

            return queries.Distinct().ToList();
        }

        private async Task<List<ContextChunk>> SearchContextChunksAsync(
            string query,
            string noteId,
            string userId,
            RAGRetrievalOptions options,
            ILambdaContext context)
        {
            // TODO: Implement actual vector search
            // For now, return empty list
            return new List<ContextChunk>();
        }

        private List<ContextChunk> DeduplicateChunks(List<ContextChunk> chunks)
        {
            return chunks
                .GroupBy(c => c.Content)
                .Select(g => g.OrderByDescending(c => c.RelevanceScore).First())
                .ToList();
        }

        private List<ContextChunk> ReRankChunks(List<ContextChunk> chunks, string atomContent)
        {
            // Simple reranking based on content similarity and chunk type preferences
            return chunks.OrderByDescending(c => CalculateReRankScore(c, atomContent)).ToList();
        }

        private double CalculateReRankScore(ContextChunk chunk, string atomContent)
        {
            var baseScore = chunk.RelevanceScore;
            
            // Boost for chunk type preferences
            var chunkTypeBonus = chunk.ChunkType switch
            {
                "atom_centered" => 0.1,
                "semantic" => 0.05,
                "sliding_window" => 0.0,
                _ => 0.0
            };

            // Boost for content length (prefer medium length)
            var contentLength = chunk.Content?.Length ?? 0;
            var lengthBonus = contentLength switch
            {
                >= 200 and <= 800 => 0.05,
                > 800 => 0.02,
                _ => 0.0
            };

            return baseScore + chunkTypeBonus + lengthBonus;
        }

        private string CombineContextChunks(List<ContextChunk> chunks, int maxLength)
        {
            var combinedText = string.Join("\n\n", chunks.Select(c => c.Content));
            
            if (combinedText.Length <= maxLength)
                return combinedText;

            // Truncate to max length while preserving word boundaries
            var truncated = combinedText.Substring(0, maxLength);
            var lastSpace = truncated.LastIndexOf(' ');
            
            return lastSpace > 0 ? truncated.Substring(0, lastSpace) + "..." : truncated + "...";
        }

        private async Task<List<string>> FindRelatedAtomsAsync(string atomContent, string noteId, ILambdaContext context)
        {
            // TODO: Implement finding related atoms based on content similarity
            return new List<string>();
        }

        private List<ContextChunk> CreateSemanticChunks(string noteContent, ChunkingStrategy strategy)
        {
            var chunks = new List<ContextChunk>();
            var paragraphs = noteContent.Split(new[] { "\n\n", "\r\n\r\n" }, StringSplitOptions.RemoveEmptyEntries);

            for (int i = 0; i < paragraphs.Length; i++)
            {
                if (paragraphs[i].Trim().Length > 50) // Skip very short paragraphs
                {
                    chunks.Add(new ContextChunk
                    {
                        ChunkId = $"semantic_{i}",
                        Content = paragraphs[i].Trim(),
                        ChunkType = "semantic",
                        StartPosition = noteContent.IndexOf(paragraphs[i]),
                        EndPosition = noteContent.IndexOf(paragraphs[i]) + paragraphs[i].Length,
                        RelevanceScore = 0.5, // Default score
                        Metadata = new Dictionary<string, object>
                        {
                            ["paragraph_index"] = i,
                            ["chunk_strategy"] = "semantic"
                        }
                    });
                }
            }

            return chunks;
        }

        private async Task<List<ContextChunk>> CreateAtomCenteredChunksAsync(
            string noteContent,
            List<string> atomIds,
            ChunkingStrategy strategy,
            ILambdaContext context)
        {
            var chunks = new List<ContextChunk>();

            // TODO: In a real implementation, this would:
            // 1. Get atom content for each atomId
            // 2. Find atom positions in the note
            // 3. Extract context around each atom

            return chunks;
        }

        private List<ContextChunk> CreateSlidingWindowChunks(string noteContent, ChunkingStrategy strategy)
        {
            var chunks = new List<ContextChunk>();
            var chunkSize = strategy.ChunkSize;
            var overlap = strategy.OverlapSize;

            for (int i = 0; i < noteContent.Length; i += chunkSize - overlap)
            {
                var endPos = Math.Min(i + chunkSize, noteContent.Length);
                var chunkContent = noteContent.Substring(i, endPos - i);

                if (chunkContent.Trim().Length > 100) // Skip very short chunks
                {
                    chunks.Add(new ContextChunk
                    {
                        ChunkId = $"sliding_{i}",
                        Content = chunkContent.Trim(),
                        ChunkType = "sliding_window",
                        StartPosition = i,
                        EndPosition = endPos,
                        RelevanceScore = 0.3, // Lower default score for sliding window
                        Metadata = new Dictionary<string, object>
                        {
                            ["window_start"] = i,
                            ["window_end"] = endPos,
                            ["chunk_strategy"] = "sliding_window"
                        }
                    });
                }
            }

            return chunks;
        }
    }
}
