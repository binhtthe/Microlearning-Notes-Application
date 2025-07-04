using Amazon.Lambda.Core;
using Common.Models;
using Common.Repositories;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Net.Http;
using System.Text;
using System.Threading;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Implementation of RAG (Retrieval-Augmented Generation) context service
    /// Handles context retrieval from notes for Level 3 question generation
    /// </summary>
    public class RAGContextService : IRAGContextService
    {
        private readonly INoteRepository _noteRepository;
        private readonly IAtomRepository _atomRepository;
        private readonly HttpClient _httpClient;
        private readonly string _openAIApiKey;
        private readonly EmbeddingConfig _embeddingConfig;
        private readonly VectorSearchConfig _vectorSearchConfig;
        private readonly ContentAnalysisService _contentAnalysisService;

        // Circuit breaker for OpenAI API calls
        private static DateTime _lastOpenAIFailure = DateTime.MinValue;
        private static int _consecutiveFailures = 0;
        private const int MAX_CONSECUTIVE_FAILURES = 3;
        private const int CIRCUIT_BREAKER_TIMEOUT_MINUTES = 5;

        public RAGContextService(
            INoteRepository noteRepository = null,
            IAtomRepository atomRepository = null)
        {
            _noteRepository = noteRepository;
            _atomRepository = atomRepository;
            _embeddingConfig = new EmbeddingConfig();
            _vectorSearchConfig = new VectorSearchConfig();
            _contentAnalysisService = new ContentAnalysisService();

            // Initialize OpenAI integration
            _openAIApiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            _httpClient = new HttpClient();
            // Reduce timeout to 5 seconds for individual API calls to prevent Lambda timeout
            _httpClient.Timeout = TimeSpan.FromSeconds(5);
        }

        /// <summary>
        /// Retrieve context with dynamic parameters based on content analysis
        /// </summary>
        public async Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            ILambdaContext context)
        {
            // Get note content for analysis
            var note = await GetNoteByIdAsync(noteId, context);
            if (note == null)
            {
                context.Logger.LogWarning($"[RAG] Note {noteId} not found");
                return CreateEmptyRAGResult(noteId, "Note not found");
            }

            // Analyze content to determine optimal parameters
            var contentAnalysis = _contentAnalysisService.AnalyzeContent(note.Content, context);

            // Create dynamic RAG options based on analysis
            var dynamicOptions = CreateDynamicRAGOptions(contentAnalysis);

            return await RetrieveContextWithOptionsAsync(atomContent, noteId, userId, dynamicOptions, contentAnalysis, context);
        }

        /// <summary>
        /// Original method with explicit options (for backward compatibility)
        /// </summary>
        public async Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            RAGRetrievalOptions options,
            ILambdaContext context)
        {
            // Use default content analysis for backward compatibility
            var note = await GetNoteByIdAsync(noteId, context);
            var contentAnalysis = note != null ? _contentAnalysisService.AnalyzeContent(note.Content, context) : null;

            return await RetrieveContextWithOptionsAsync(atomContent, noteId, userId, options, contentAnalysis, context);
        }

        /// <summary>
        /// Core retrieval method with options and content analysis
        /// </summary>
        private async Task<RAGContextResult> RetrieveContextWithOptionsAsync(
            string atomContent,
            string noteId,
            string userId,
            RAGRetrievalOptions options,
            ContentAnalysisResult contentAnalysis,
            ILambdaContext context)
        {
            var startTime = DateTime.UtcNow;
            context.Logger.LogInformation($"[RAG][PERF] RetrieveContextWithOptionsAsync START | atomContent: {atomContent?.Substring(0, Math.Min(50, atomContent?.Length ?? 0))}..., noteId: {noteId}, userId: {userId}");

            if (contentAnalysis != null)
            {
                context.Logger.LogInformation($"[RAG][PERF] Content analysis - Length: {contentAnalysis.ContentLength}, Complexity: {contentAnalysis.ComplexityScore:F2}, Structure: {contentAnalysis.StructureType}, OptimalChunkSize: {contentAnalysis.OptimalChunkSize}, MaxChunks: {contentAnalysis.MaxChunks}");
            }

            // Input validation
            if (string.IsNullOrWhiteSpace(atomContent))
            {
                context.Logger.LogWarning("[RAG] Atom content is null or empty");
                return CreateEmptyRAGResult(noteId, "Atom content is null or empty");
            }

            if (string.IsNullOrWhiteSpace(noteId))
            {
                context.Logger.LogWarning("[RAG] Note ID is null or empty");
                return CreateEmptyRAGResult(noteId, "Note ID is null or empty");
            }

            if (string.IsNullOrWhiteSpace(userId))
            {
                context.Logger.LogWarning("[RAG] User ID is null or empty");
                return CreateEmptyRAGResult(noteId, "User ID is null or empty");
            }

            if (options == null)
            {
                context.Logger.LogWarning("[RAG] RAG retrieval options are null, using defaults");
                options = new RAGRetrievalOptions();
            }

            try
            {
                // Step 1: Generate query variations (limited by content analysis)
                var maxQueries = contentAnalysis?.MaxQueries ?? options.QueryTypes.Count;
                var queries = GenerateQueryVariations(atomContent, options.QueryTypes.Take(maxQueries).ToList());
                context.Logger.LogInformation($"[RAG][FLOW] Generated {queries.Count} queries (max: {maxQueries}): {string.Join(", ", queries.Select(q => q.Substring(0, Math.Min(30, q.Length)) + (q.Length > 30 ? "..." : "")))}");

                // Step 2: Retrieve chunks with parallel processing if enabled
                var allChunks = new List<ContextChunk>();
                var useParallel = contentAnalysis?.UseParallelProcessing ?? false;
                var earlyTerminationThreshold = contentAnalysis?.EarlyTerminationThreshold ?? 0.7;

                if (useParallel && queries.Count > 2)
                {
                    context.Logger.LogInformation($"[RAG][FLOW] Using parallel processing for {queries.Count} queries");
                    var chunkTasks = queries.Select(query => SearchContextChunksAsync(query, noteId, userId, options, context)).ToArray();
                    var chunkResults = await Task.WhenAll(chunkTasks);

                    for (int i = 0; i < queries.Count; i++)
                    {
                        var chunks = chunkResults[i];
                        context.Logger.LogInformation($"[RAG][FLOW] Query: '{queries[i].Substring(0, Math.Min(30, queries[i].Length))}...' found {chunks.Count} chunks");
                        allChunks.AddRange(chunks);

                        // Early termination if we have enough high-quality chunks
                        if (allChunks.Count(c => c.RelevanceScore >= earlyTerminationThreshold) >= options.MaxChunks)
                        {
                            context.Logger.LogInformation($"[RAG][FLOW] Early termination: found {allChunks.Count(c => c.RelevanceScore >= earlyTerminationThreshold)} high-quality chunks");
                            break;
                        }
                    }
                }
                else
                {
                    context.Logger.LogInformation($"[RAG][FLOW] Using sequential processing for {queries.Count} queries");
                    foreach (var query in queries)
                    {
                        var chunks = await SearchContextChunksAsync(query, noteId, userId, options, context);
                        context.Logger.LogInformation($"[RAG][FLOW] Query: '{query.Substring(0, Math.Min(30, query.Length))}...' found {chunks.Count} chunks");
                        allChunks.AddRange(chunks);

                        // Early termination check
                        if (allChunks.Count(c => c.RelevanceScore >= earlyTerminationThreshold) >= options.MaxChunks)
                        {
                            context.Logger.LogInformation($"[RAG][FLOW] Early termination: found sufficient high-quality chunks");
                            break;
                        }
                    }
                }

                // Step 3: Deduplicate and rerank results
                var uniqueChunks = DeduplicateChunks(allChunks);
                context.Logger.LogInformation($"[RAG][FLOW] Deduplicated to {uniqueChunks.Count} unique chunks");
                var rankedChunks = options.ReRankResults ? ReRankChunks(uniqueChunks, atomContent) : uniqueChunks;
                context.Logger.LogInformation($"[RAG][FLOW] Reranked chunks (if enabled). Top chunk: {rankedChunks.FirstOrDefault()?.Content?.Substring(0, Math.Min(30, rankedChunks.FirstOrDefault()?.Content?.Length ?? 0))}...");

                // Step 4: Select top chunks and combine context
                var selectedChunks = rankedChunks.Take(options.MaxChunks).ToList();
                var combinedContext = CombineContextChunks(selectedChunks, options.MaxContextLength);
                context.Logger.LogInformation($"[RAG][FLOW] Selected top {selectedChunks.Count} chunks. Combined context length: {combinedContext.Length}");

                // Step 5: Calculate overall relevance score
                var relevanceScore = selectedChunks.Any() ? selectedChunks.Average(c => c.RelevanceScore) : 0.0;
                context.Logger.LogInformation($"[RAG][FLOW] Average relevance score: {relevanceScore:F3}");

                // Step 6: Find related atoms
                var relatedAtomIds = await FindRelatedAtomsAsync(atomContent, noteId, context);
                context.Logger.LogInformation($"[RAG][FLOW] Found {relatedAtomIds.Count} related atoms");

                // Performance monitoring
                var endTime = DateTime.UtcNow;
                var totalTime = (endTime - startTime).TotalMilliseconds;
                var chunksPerSecond = allChunks.Count > 0 ? allChunks.Count / (totalTime / 1000.0) : 0;

                context.Logger.LogInformation($"[RAG][PERF] PERFORMANCE SUMMARY - Total time: {totalTime:F0}ms, Chunks processed: {allChunks.Count}, Chunks/sec: {chunksPerSecond:F1}, Final chunks: {selectedChunks.Count}, Avg relevance: {relevanceScore:F3}");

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
                        ["processing_time_ms"] = totalTime,
                        ["chunks_per_second"] = chunksPerSecond,
                        ["parallel_processing_used"] = contentAnalysis?.UseParallelProcessing ?? false,
                        ["early_termination_used"] = allChunks.Count(c => c.RelevanceScore >= (contentAnalysis?.EarlyTerminationThreshold ?? 0.7)) >= options.MaxChunks,
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG][FLOW] Error retrieving context: {ex.Message}");
                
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

                // Analyze content to determine optimal chunking strategy
                var contentAnalysis = _contentAnalysisService.AnalyzeContent(noteContent, context);
                var chunkingStrategy = CreateDynamicChunkingStrategy(contentAnalysis);

                context.Logger.LogInformation($"[RAG] Using dynamic chunking - ChunkSize: {chunkingStrategy.ChunkSize}, Overlap: {chunkingStrategy.OverlapSize}, Strategy: {chunkingStrategy.StrategyType}");

                // Strategy 1: Semantic chunking (by paragraphs/sections)
                var semanticChunks = CreateSemanticChunks(noteContent, chunkingStrategy);
                chunks.AddRange(semanticChunks);

                // Strategy 2: Atom-centered chunking (only for complex content)
                if (contentAnalysis.ComplexityScore > 0.4)
                {
                    var atomChunks = await CreateAtomCenteredChunksAsync(noteContent, atomIds, chunkingStrategy, context);
                    chunks.AddRange(atomChunks);
                }

                // Strategy 3: Sliding window chunking for continuity (only for longer content)
                if (contentAnalysis.ContentLength > 1500)
                {
                    var slidingChunks = CreateSlidingWindowChunks(noteContent, chunkingStrategy);
                    chunks.AddRange(slidingChunks);
                }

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
                if (string.IsNullOrWhiteSpace(noteId))
                {
                    throw new ArgumentException("Note ID cannot be null or empty", nameof(noteId));
                }

                if (string.IsNullOrWhiteSpace(noteContent))
                {
                    context.Logger.LogWarning($"[RAG] Note content is empty for note {noteId}, skipping index update");
                    return;
                }

                // Process note into chunks
                var chunks = await ProcessNoteForRAGAsync(noteId, noteContent, atomIds ?? new List<string>(), context);

                if (chunks.Count == 0)
                {
                    context.Logger.LogWarning($"[RAG] No chunks generated for note {noteId}");
                    return;
                }

                // Generate embeddings for chunks if OpenAI is available
                var embeddingCount = 0;
                if (!string.IsNullOrWhiteSpace(_openAIApiKey))
                {
                    foreach (var chunk in chunks)
                    {
                        try
                        {
                            var embedding = await GetEmbeddingAsync(chunk.Content, context);
                            if (embedding != null)
                            {
                                chunk.Metadata["embedding_generated"] = true;
                                chunk.Metadata["embedding_dimensions"] = embedding.Length;
                                embeddingCount++;
                            }
                            else
                            {
                                chunk.Metadata["embedding_generated"] = false;
                                chunk.Metadata["embedding_error"] = "Failed to generate embedding";
                            }
                        }
                        catch (Exception embeddingEx)
                        {
                            context.Logger.LogWarning($"[RAG] Failed to generate embedding for chunk {chunk.ChunkId}: {embeddingEx.Message}");
                            chunk.Metadata["embedding_generated"] = false;
                            chunk.Metadata["embedding_error"] = embeddingEx.Message;
                        }
                    }
                }

                // In a production environment, this is where you would:
                // 1. Store embeddings in a vector database (Pinecone, Weaviate, etc.)
                // 2. Update the search index with chunk metadata
                // 3. Store chunk-to-note mappings for retrieval

                context.Logger.LogInformation($"[RAG] Successfully processed {chunks.Count} chunks for note {noteId}");
                context.Logger.LogInformation($"[RAG] Generated embeddings for {embeddingCount} chunks");

                // Log chunk statistics
                var chunkTypes = chunks.GroupBy(c => c.ChunkType).ToDictionary(g => g.Key, g => g.Count());
                foreach (var chunkType in chunkTypes)
                {
                    context.Logger.LogInformation($"[RAG] {chunkType.Key}: {chunkType.Value} chunks");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error updating RAG index for note {noteId}: {ex.Message}");
                context.Logger.LogError($"[RAG] Stack trace: {ex.StackTrace}");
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
                if (_noteRepository == null)
                {
                    context.Logger.LogWarning("[RAG] NoteRepository not available");
                    return new List<ContextChunk>();
                }

                var allChunks = new List<ContextChunk>();

                // Get all user notes
                var userNotes = await _noteRepository.GetByUserIdAsync(userId);

                foreach (var note in userNotes)
                {
                    // Create search options for each note
                    var options = new RAGRetrievalOptions
                    {
                        MaxChunks = maxResults,
                        MinRelevanceScore = 0.2,
                        UseHybridSearch = true
                    };

                    // Search within each note
                    var noteChunks = await SearchContextChunksAsync(query, note.NoteId, userId, options, context);
                    allChunks.AddRange(noteChunks);
                }

                // Return top results across all notes
                var topResults = allChunks
                    .OrderByDescending(c => c.RelevanceScore)
                    .Take(maxResults)
                    .ToList();

                context.Logger.LogInformation($"[RAG] Found {topResults.Count} similar contexts across {userNotes.Count} notes");
                return topResults;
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
                // Get the atom
                var atom = await GetAtomAsync(atomId, context);
                if (atom == null)
                {
                    context.Logger.LogWarning($"[RAG] Atom {atomId} not found");
                    return CreateEmptyContextChunk(atomId, noteId, contextWindowSize);
                }

                // Get the note
                var note = await GetNoteByIdAsync(noteId, context);
                if (note == null)
                {
                    context.Logger.LogWarning($"[RAG] Note {noteId} not found");
                    return CreateEmptyContextChunk(atomId, noteId, contextWindowSize);
                }

                // Find atom content position in the note
                var position = FindTextPosition(note.Content, atom.Content ?? "");
                if (position < 0)
                {
                    context.Logger.LogWarning($"[RAG] Atom content not found in note {noteId}");
                    return CreateEmptyContextChunk(atomId, noteId, contextWindowSize);
                }

                // Extract context around the atom
                var contextContent = ExtractContextAroundPosition(note.Content, position, contextWindowSize);

                return new ContextChunk
                {
                    ChunkId = $"atom_context_{atomId}_{position}",
                    Content = contextContent,
                    SourceNoteId = noteId,
                    ChunkType = "atom_centered",
                    StartPosition = Math.Max(0, position - contextWindowSize),
                    EndPosition = Math.Min(note.Content.Length, position + contextWindowSize),
                    RelevanceScore = 1.0,
                    Metadata = new Dictionary<string, object>
                    {
                        ["atom_id"] = atomId,
                        ["atom_title"] = atom.Title ?? "",
                        ["atom_content"] = atom.Content ?? "",
                        ["atom_position"] = position,
                        ["context_window_size"] = contextWindowSize,
                        ["note_title"] = note.Title ?? ""
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error getting atom context: {ex.Message}");
                return CreateEmptyContextChunk(atomId, noteId, contextWindowSize);
            }
        }

        private ContextChunk CreateEmptyContextChunk(string atomId, string noteId, int contextWindowSize)
        {
            return new ContextChunk
            {
                ChunkId = $"atom_context_{atomId}_empty",
                Content = string.Empty,
                SourceNoteId = noteId,
                ChunkType = "atom_centered",
                RelevanceScore = 0.0,
                Metadata = new Dictionary<string, object>
                {
                    ["atom_id"] = atomId,
                    ["context_window_size"] = contextWindowSize,
                    ["error"] = "Atom or note not found"
                }
            };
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
            try
            {
                context.Logger.LogInformation($"[RAG] Searching context chunks for query: {query}");

                var allChunks = new List<ContextChunk>();

                // Get the note content
                var note = await GetNoteByIdAsync(noteId, context);
                if (note == null)
                {
                    context.Logger.LogWarning($"[RAG] Note {noteId} not found");
                    return allChunks;
                }

                // Get atoms for the note
                var atoms = await GetAtomsForNoteAsync(noteId, context);

                // Create chunks from the note using different strategies
                var chunkingStrategy = new ChunkingStrategy();

                // Semantic chunks
                var semanticChunks = CreateSemanticChunks(note.Content, chunkingStrategy);
                allChunks.AddRange(semanticChunks);

                // Atom-centered chunks
                var atomChunks = await CreateAtomCenteredChunksFromAtomsAsync(note.Content, atoms, chunkingStrategy, context);
                allChunks.AddRange(atomChunks);

                // Sliding window chunks
                var slidingChunks = CreateSlidingWindowChunks(note.Content, chunkingStrategy);
                allChunks.AddRange(slidingChunks);

                // Score chunks based on relevance to query
                var scoredChunks = new List<ContextChunk>();
                var useSemanticSimilarity = options.UseHybridSearch &&
                                          !string.IsNullOrWhiteSpace(_openAIApiKey) &&
                                          IsOpenAICircuitBreakerOpen();

                foreach (var chunk in allChunks)
                {
                    double relevanceScore;

                    if (useSemanticSimilarity)
                    {
                        // Use semantic similarity with timeout protection
                        relevanceScore = await CalculateSemanticSimilarityWithTimeoutAsync(query, chunk.Content, context);
                    }
                    else
                    {
                        // Fallback to text similarity
                        relevanceScore = CalculateTextSimilarity(query, chunk.Content);
                    }

                    // Apply keyword boost
                    var keywordScore = CalculateKeywordScore(query, chunk.Content);
                    var hybridScore = (relevanceScore * _vectorSearchConfig.SemanticWeight) +
                                    (keywordScore * _vectorSearchConfig.KeywordWeight);

                    chunk.RelevanceScore = hybridScore;

                    if (chunk.RelevanceScore >= options.MinRelevanceScore)
                    {
                        scoredChunks.Add(chunk);
                    }
                }

                // Sort by relevance score and return top results
                var topChunks = scoredChunks
                    .OrderByDescending(c => c.RelevanceScore)
                    .Take(options.MaxChunks)
                    .ToList();

                context.Logger.LogInformation($"[RAG] Found {topChunks.Count} relevant chunks for query");
                return topChunks;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error searching context chunks: {ex.Message}");
                return new List<ContextChunk>();
            }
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
            try
            {
                if (_atomRepository == null)
                {
                    context.Logger.LogWarning("[RAG] AtomRepository not available, returning empty related atoms list");
                    return new List<string>();
                }

                // Get all atoms for the note
                var allAtoms = await _atomRepository.GetAllAsync();
                var noteAtoms = allAtoms.Where(a => a.NoteId == noteId).ToList();

                var relatedAtomIds = new List<string>();

                foreach (var atom in noteAtoms)
                {
                    var relationshipScore = 0.0;

                    // Calculate text similarity (weight: 0.6)
                    var textSimilarity = CalculateTextSimilarity(atomContent, atom.Content ?? "");
                    relationshipScore += textSimilarity * 0.6;

                    // Calculate tag similarity (weight: 0.3)
                    var tagSimilarity = CalculateTagSimilarity(ExtractKeywords(atomContent), atom.Tags);
                    relationshipScore += tagSimilarity * 0.3;

                    // Boost for same atom type (weight: 0.1)
                    var typeSimilarity = atom.Type?.ToLower() == "concept" ? 0.1 : 0.0;
                    relationshipScore += typeSimilarity;

                    // Consider atoms with relationship score > 0.3 as related
                    if (relationshipScore > 0.3)
                    {
                        relatedAtomIds.Add(atom.AtomId);
                    }
                }

                context.Logger.LogInformation($"[RAG] Found {relatedAtomIds.Count} related atoms for note {noteId}");
                return relatedAtomIds;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error finding related atoms: {ex.Message}");
                return new List<string>();
            }
        }

        private double CalculateTagSimilarity(HashSet<string> keywords, HashSet<string> tags)
        {
            if (keywords == null || tags == null || keywords.Count == 0 || tags.Count == 0)
                return 0.0;

            var intersection = keywords.Intersect(tags, StringComparer.OrdinalIgnoreCase).Count();
            var union = keywords.Union(tags, StringComparer.OrdinalIgnoreCase).Count();

            return union > 0 ? (double)intersection / union : 0.0;
        }

        private HashSet<string> ExtractKeywords(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return new HashSet<string>();

            var words = content.ToLower()
                .Split(new char[] { ' ', '\t', '\n', '\r', '.', ',', '!', '?', ';', ':', '(', ')', '[', ']', '{', '}' },
                    StringSplitOptions.RemoveEmptyEntries)
                .Where(w => w.Length > 3) // Filter out very short words
                .ToHashSet();

            return words;
        }

        private async Task<Note> GetNoteByIdAsync(string noteId, ILambdaContext context)
        {
            try
            {
                if (_noteRepository == null)
                {
                    context.Logger.LogWarning("[RAG] NoteRepository not available");
                    return null;
                }

                return await _noteRepository.GetByIdAsync(noteId);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error getting note {noteId}: {ex.Message}");
                return null;
            }
        }

        private async Task<Atom> GetAtomAsync(string atomId, ILambdaContext context)
        {
            try
            {
                if (_atomRepository == null)
                {
                    context.Logger.LogWarning("[RAG] AtomRepository not available");
                    return null;
                }

                return await _atomRepository.GetByIdAsync(atomId);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error getting atom {atomId}: {ex.Message}");
                return null;
            }
        }

        private async Task<List<Atom>> GetAtomsForNoteAsync(string noteId, ILambdaContext context)
        {
            try
            {
                if (_atomRepository == null)
                {
                    context.Logger.LogWarning("[RAG] AtomRepository not available");
                    return new List<Atom>();
                }

                var allAtoms = await _atomRepository.GetAllAsync();
                return allAtoms.Where(a => a.NoteId == noteId).ToList();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error getting atoms for note {noteId}: {ex.Message}");
                return new List<Atom>();
            }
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

            try
            {
                foreach (var atomId in atomIds)
                {
                    var atom = await GetAtomAsync(atomId, context);
                    if (atom == null || string.IsNullOrWhiteSpace(atom.Content))
                        continue;

                    // Find atom content position in the note
                    var position = FindTextPosition(noteContent, atom.Content);
                    if (position >= 0)
                    {
                        // Extract context around the atom
                        var contextContent = ExtractContextAroundPosition(
                            noteContent,
                            position,
                            strategy.AtomContextWindow);

                        if (!string.IsNullOrWhiteSpace(contextContent))
                        {
                            chunks.Add(new ContextChunk
                            {
                                ChunkId = $"atom_centered_{atomId}_{position}",
                                Content = contextContent.Trim(),
                                ChunkType = "atom_centered",
                                StartPosition = Math.Max(0, position - strategy.AtomContextWindow),
                                EndPosition = Math.Min(noteContent.Length, position + strategy.AtomContextWindow),
                                RelevanceScore = 0.8, // Higher default score for atom-centered chunks
                                Metadata = new Dictionary<string, object>
                                {
                                    ["atom_id"] = atomId,
                                    ["atom_title"] = atom.Title ?? "",
                                    ["atom_position"] = position,
                                    ["context_window"] = strategy.AtomContextWindow,
                                    ["chunk_strategy"] = "atom_centered"
                                }
                            });
                        }
                    }
                }

                context.Logger.LogInformation($"[RAG] Created {chunks.Count} atom-centered chunks");
                return chunks;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error creating atom-centered chunks: {ex.Message}");
                return chunks;
            }
        }

        private async Task<List<ContextChunk>> CreateAtomCenteredChunksFromAtomsAsync(
            string noteContent,
            List<Atom> atoms,
            ChunkingStrategy strategy,
            ILambdaContext context)
        {
            var chunks = new List<ContextChunk>();

            try
            {
                foreach (var atom in atoms)
                {
                    if (string.IsNullOrWhiteSpace(atom.Content))
                        continue;

                    // Find atom content position in the note
                    var position = FindTextPosition(noteContent, atom.Content);
                    if (position >= 0)
                    {
                        // Extract context around the atom
                        var contextContent = ExtractContextAroundPosition(
                            noteContent,
                            position,
                            strategy.AtomContextWindow);

                        if (!string.IsNullOrWhiteSpace(contextContent))
                        {
                            chunks.Add(new ContextChunk
                            {
                                ChunkId = $"atom_centered_{atom.AtomId}_{position}",
                                Content = contextContent.Trim(),
                                ChunkType = "atom_centered",
                                StartPosition = Math.Max(0, position - strategy.AtomContextWindow),
                                EndPosition = Math.Min(noteContent.Length, position + strategy.AtomContextWindow),
                                RelevanceScore = 0.8, // Higher default score for atom-centered chunks
                                Metadata = new Dictionary<string, object>
                                {
                                    ["atom_id"] = atom.AtomId,
                                    ["atom_title"] = atom.Title ?? "",
                                    ["atom_position"] = position,
                                    ["context_window"] = strategy.AtomContextWindow,
                                    ["chunk_strategy"] = "atom_centered"
                                }
                            });
                        }
                    }
                }

                return chunks;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error creating atom-centered chunks from atoms: {ex.Message}");
                return chunks;
            }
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

        private double CalculateTextSimilarity(string text1, string text2)
        {
            if (string.IsNullOrWhiteSpace(text1) || string.IsNullOrWhiteSpace(text2))
                return 0.0;

            // Simple word-based similarity calculation
            var words1 = text1.ToLower().Split(new char[] { ' ', '\t', '\n', '\r', '.', ',', '!', '?' },
                StringSplitOptions.RemoveEmptyEntries);
            var words2 = text2.ToLower().Split(new char[] { ' ', '\t', '\n', '\r', '.', ',', '!', '?' },
                StringSplitOptions.RemoveEmptyEntries);

            var set1 = new HashSet<string>(words1);
            var set2 = new HashSet<string>(words2);

            var intersection = set1.Intersect(set2).Count();
            var union = set1.Union(set2).Count();

            return union > 0 ? (double)intersection / union : 0.0;
        }

        private double CalculateKeywordScore(string query, string content)
        {
            if (string.IsNullOrWhiteSpace(query) || string.IsNullOrWhiteSpace(content))
                return 0.0;

            var queryWords = query.ToLower().Split(new char[] { ' ', '\t', '\n', '\r', '.', ',', '!', '?' },
                StringSplitOptions.RemoveEmptyEntries);
            var contentLower = content.ToLower();

            var matchCount = 0;
            var totalWords = queryWords.Length;

            foreach (var word in queryWords)
            {
                if (contentLower.Contains(word))
                {
                    matchCount++;
                }
            }

            return totalWords > 0 ? (double)matchCount / totalWords : 0.0;
        }

        private int FindTextPosition(string content, string searchText)
        {
            if (string.IsNullOrWhiteSpace(content) || string.IsNullOrWhiteSpace(searchText))
                return -1;

            return content.IndexOf(searchText, StringComparison.OrdinalIgnoreCase);
        }

        private string ExtractContextAroundPosition(string content, int position, int windowSize)
        {
            if (string.IsNullOrWhiteSpace(content) || position < 0 || position >= content.Length)
                return string.Empty;

            var start = Math.Max(0, position - windowSize);
            var end = Math.Min(content.Length, position + windowSize);

            return content.Substring(start, end - start);
        }

        private async Task<float[]> GetEmbeddingAsync(string text, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(_openAIApiKey))
                {
                    context.Logger.LogWarning("[RAG] OpenAI API key not available, skipping embedding generation");
                    return null;
                }

                var requestBody = new
                {
                    input = text,
                    model = _embeddingConfig.Model,
                    dimensions = _embeddingConfig.Dimensions
                };

                var jsonContent = JsonConvert.SerializeObject(requestBody);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

                // Use timeout for the HTTP request
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(4));
                var response = await _httpClient.PostAsync("https://api.openai.com/v1/embeddings", content, cts.Token);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[RAG] OpenAI Embeddings API error: {response.StatusCode} - {responseContent}");
                    return null;
                }

                var embeddingResponse = JsonConvert.DeserializeObject<OpenAIEmbeddingResponse>(responseContent);
                return embeddingResponse?.data?[0]?.embedding;
            }
            catch (TaskCanceledException ex) when (ex.InnerException is TimeoutException || ex.CancellationToken.IsCancellationRequested)
            {
                context.Logger.LogWarning($"[RAG] OpenAI Embeddings API call timed out");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error calling OpenAI Embeddings API: {ex.Message}");
                return null;
            }
        }

        private double CalculateCosineSimilarity(float[] vector1, float[] vector2)
        {
            if (vector1 == null || vector2 == null || vector1.Length != vector2.Length)
                return 0.0;

            double dotProduct = 0.0;
            double norm1 = 0.0;
            double norm2 = 0.0;

            for (int i = 0; i < vector1.Length; i++)
            {
                dotProduct += vector1[i] * vector2[i];
                norm1 += vector1[i] * vector1[i];
                norm2 += vector2[i] * vector2[i];
            }

            if (norm1 == 0.0 || norm2 == 0.0)
                return 0.0;

            return dotProduct / (Math.Sqrt(norm1) * Math.Sqrt(norm2));
        }

        private async Task<double> CalculateSemanticSimilarityAsync(string text1, string text2, ILambdaContext context)
        {
            try
            {
                var embedding1 = await GetEmbeddingAsync(text1, context);
                var embedding2 = await GetEmbeddingAsync(text2, context);

                if (embedding1 == null || embedding2 == null)
                {
                    // Fallback to text-based similarity
                    return CalculateTextSimilarity(text1, text2);
                }

                return CalculateCosineSimilarity(embedding1, embedding2);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error calculating semantic similarity: {ex.Message}");
                RecordOpenAIFailure();
                // Fallback to text-based similarity
                return CalculateTextSimilarity(text1, text2);
            }
        }

        private async Task<double> CalculateSemanticSimilarityWithTimeoutAsync(string text1, string text2, ILambdaContext context)
        {
            try
            {
                // Use a shorter timeout for individual similarity calculations
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(3));

                var task = CalculateSemanticSimilarityAsync(text1, text2, context);
                var completedTask = await Task.WhenAny(task, Task.Delay(3000, cts.Token));

                if (completedTask == task)
                {
                    return await task;
                }
                else
                {
                    context.Logger.LogWarning($"[RAG] Semantic similarity calculation timed out, falling back to text similarity");
                    RecordOpenAIFailure();
                    return CalculateTextSimilarity(text1, text2);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error in timeout-protected semantic similarity: {ex.Message}");
                RecordOpenAIFailure();
                return CalculateTextSimilarity(text1, text2);
            }
        }

        private bool IsOpenAICircuitBreakerOpen()
        {
            if (_consecutiveFailures < MAX_CONSECUTIVE_FAILURES)
                return true;

            var timeSinceLastFailure = DateTime.UtcNow - _lastOpenAIFailure;
            if (timeSinceLastFailure.TotalMinutes >= CIRCUIT_BREAKER_TIMEOUT_MINUTES)
            {
                // Reset circuit breaker
                _consecutiveFailures = 0;
                return true;
            }

            return false; // Circuit breaker is open (blocking calls)
        }

        private void RecordOpenAIFailure()
        {
            _consecutiveFailures++;
            _lastOpenAIFailure = DateTime.UtcNow;
        }

        /// <summary>
        /// Create dynamic RAG options based on content analysis
        /// </summary>
        private RAGRetrievalOptions CreateDynamicRAGOptions(ContentAnalysisResult analysis)
        {
            return new RAGRetrievalOptions
            {
                MaxChunks = analysis.MaxChunks,
                MaxContextLength = Math.Min(analysis.OptimalChunkSize * analysis.MaxChunks, 2000),
                MinRelevanceScore = analysis.ComplexityScore > 0.6 ? 0.4 : 0.3,
                QueryTypes = analysis.StructureType switch
                {
                    "technical_content" => new List<string> { "direct", "application", "examples" },
                    "structured_document" => new List<string> { "direct", "scenarios", "application" },
                    "list_based" => new List<string> { "direct", "examples" },
                    _ => new List<string> { "direct", "application", "scenarios" }
                },
                IncludeRelatedAtoms = analysis.ContentLength > 2000,
                UseHybridSearch = true,
                DifficultyFilter = "all",
                ExcludeChunkTypes = new List<string>(),
                ReRankResults = analysis.ComplexityScore > 0.5
            };
        }



        /// <summary>
        /// Create dynamic chunking strategy based on content analysis
        /// </summary>
        private ChunkingStrategy CreateDynamicChunkingStrategy(ContentAnalysisResult analysis)
        {
            return new ChunkingStrategy
            {
                StrategyType = analysis.StructureType switch
                {
                    "technical_content" => "hybrid",
                    "structured_document" => "semantic",
                    "list_based" => "semantic",
                    _ => "sliding_window"
                },
                ChunkSize = analysis.OptimalChunkSize,
                OverlapSize = analysis.OptimalOverlap,
                PreserveSentenceBoundaries = analysis.StructureType != "technical_content",
                IncludeAtomContext = analysis.ComplexityScore > 0.5,
                AtomContextWindow = analysis.ComplexityScore > 0.7 ? 300 : 200
            };
        }

        private RAGContextResult CreateEmptyRAGResult(string noteId, string errorMessage)
        {
            return new RAGContextResult
            {
                RetrievedChunks = new List<ContextChunk>(),
                CombinedContext = string.Empty,
                RelevanceScore = 0.0,
                SourceNoteId = noteId,
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>
                {
                    ["error"] = errorMessage,
                    ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    ["chunks_found"] = 0
                }
            };
        }
    }

    // OpenAI API response models
    public class OpenAIEmbeddingResponse
    {
        public OpenAIEmbeddingData[] data { get; set; }
    }

    public class OpenAIEmbeddingData
    {
        public float[] embedding { get; set; }
    }
}
