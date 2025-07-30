using System;
using System.Collections.Generic;
using System.Collections.Concurrent;
using System.Linq;
using System.Threading.Tasks;
using System.Threading;
using System.Net.Http;
using System.Text;
using System.Diagnostics;
using Amazon.Lambda.Core;
using Newtonsoft.Json;
using Common.Models;
using Common.Repositories;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// High-performance multi-threaded RAG service for parallel context retrieval
    /// Optimizes Level 3 question generation by processing multiple atoms simultaneously
    /// </summary>
    public class MultiThreadedRAGService
    {
        private readonly HttpClient _httpClient;
        private readonly INoteRepository _noteRepository;
        private readonly ConcurrentDictionary<string, string> _noteContentCache;
        private readonly SemaphoreSlim _openAISemaphore;
        private readonly string _openAIApiKey;

        public MultiThreadedRAGService(HttpClient httpClient, INoteRepository noteRepository)
        {
            _httpClient = httpClient ?? throw new ArgumentNullException(nameof(httpClient));
            _noteRepository = noteRepository ?? throw new ArgumentNullException(nameof(noteRepository));
            _noteContentCache = new ConcurrentDictionary<string, string>();
            _openAISemaphore = new SemaphoreSlim(10, 10); // Allow 10 concurrent OpenAI calls
            _openAIApiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
        }

        /// <summary>
        /// Retrieve RAG context for multiple atoms simultaneously using true multi-threading
        /// </summary>
        public async Task<List<RAGContextResult>> RetrieveMultipleRAGContextsAsync(
            List<RAGContextRequest> requests,
            ILambdaContext context)
        {
            var stopwatch = Stopwatch.StartNew();
            context.Logger.LogInformation($"🚀 MULTI-THREADED RAG: Processing {requests.Count} context requests simultaneously");

            try
            {
                // Step 1: Pre-fetch all unique note contents in parallel
                await PreFetchNoteContentsAsync(requests, context);

                // Step 2: Process all RAG requests simultaneously
                var ragTasks = requests.Select(request => 
                    ProcessSingleRAGRequestAsync(request, context)
                ).ToList();

                var results = await Task.WhenAll(ragTasks);

                stopwatch.Stop();
                var parallelismEfficiency = (requests.Count * 5.0) / stopwatch.Elapsed.TotalSeconds; // 5s baseline per RAG request

                context.Logger.LogInformation($"⚡ MULTI-THREADED RAG COMPLETE: {results.Length}/{requests.Count} contexts in {stopwatch.Elapsed.TotalSeconds:F2}s");
                context.Logger.LogInformation($"🚀 RAG Parallelism Efficiency: {parallelismEfficiency:F1}x speedup");

                return results.Where(r => r != null).ToList();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Multi-threaded RAG processing failed: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Pre-fetch all unique note contents in parallel to optimize caching
        /// </summary>
        private async Task PreFetchNoteContentsAsync(List<RAGContextRequest> requests, ILambdaContext context)
        {
            // Get unique note IDs
            var uniqueNoteIds = requests.Select(r => r.NoteId).Distinct().ToList();
            context.Logger.LogInformation($"🔄 Pre-fetching {uniqueNoteIds.Count} unique notes for caching");

            // Fetch all notes in parallel
            var fetchTasks = uniqueNoteIds.Select(async noteId =>
            {
                try
                {
                    if (!_noteContentCache.ContainsKey(noteId))
                    {
                        var note = await _noteRepository.GetByIdAsync(noteId);
                        if (note != null && !string.IsNullOrEmpty(note.Content))
                        {
                            _noteContentCache.TryAdd(noteId, note.Content);
                            context.Logger.LogInformation($"✅ Cached note {noteId}: {note.Content.Length} chars");
                        }
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogWarning($"⚠️ Failed to cache note {noteId}: {ex.Message}");
                }
            });

            await Task.WhenAll(fetchTasks);
            context.Logger.LogInformation($"✅ Pre-fetch complete: {_noteContentCache.Count} notes cached");
        }

        /// <summary>
        /// Process a single RAG request with OpenAI analysis
        /// </summary>
        private async Task<RAGContextResult> ProcessSingleRAGRequestAsync(
            RAGContextRequest request,
            ILambdaContext context)
        {
            try
            {
                // Get note content from cache (already pre-fetched)
                if (!_noteContentCache.TryGetValue(request.NoteId, out var noteContent))
                {
                    context.Logger.LogWarning($"⚠️ Note content not found in cache for {request.NoteId}");
                    return CreateFallbackRAGContext(request.AtomContent, request.NoteId, request.AtomId);
                }

                // Use semaphore to control OpenAI API concurrency
                await _openAISemaphore.WaitAsync();
                try
                {
                    // Perform OpenAI context analysis with timeout
                    var analysisTask = PerformOpenAIContextAnalysisAsync(
                        request.AtomContent, 
                        noteContent, 
                        request.AtomId,
                        context
                    );

                    var timeoutTask = Task.Delay(TimeSpan.FromSeconds(15)); // 15s timeout per request
                    var completedTask = await Task.WhenAny(analysisTask, timeoutTask);

                    if (completedTask == timeoutTask)
                    {
                        context.Logger.LogWarning($"⚠️ OpenAI analysis timeout for atom {request.AtomId}");
                        return await PerformFallbackRAGAnalysisAsync(request.AtomContent, noteContent, request.NoteId, request.AtomId, context);
                    }

                    var openAIAnalysis = await analysisTask;
                    if (openAIAnalysis == null)
                    {
                        return await PerformFallbackRAGAnalysisAsync(request.AtomContent, noteContent, request.NoteId, request.AtomId, context);
                    }

                    // Build enhanced context from OpenAI analysis
                    var combinedContext = BuildEnhancedContext(request.AtomContent, openAIAnalysis, noteContent);

                    return new RAGContextResult
                    {
                        CombinedContext = combinedContext,
                        SourceNoteId = request.NoteId,
                        RelevanceScore = openAIAnalysis.RelevanceScore,
                        QualityScore = openAIAnalysis.QualityScore,
                        RetrievedChunks = openAIAnalysis.RelevantChunks,
                        RelatedAtomIds = new List<string>(),
                        Metadata = new Dictionary<string, object>
                        {
                            ["retrieval_method"] = "multi_threaded_openai",
                            ["atom_id"] = request.AtomId,
                            ["field_detected"] = openAIAnalysis.DetectedField,
                            ["key_concepts"] = openAIAnalysis.KeyConcepts,
                            ["processing_mode"] = "parallel",
                            ["cache_hit"] = true,
                            ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                        }
                    };
                }
                finally
                {
                    _openAISemaphore.Release();
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"RAG processing failed for atom {request.AtomId}: {ex.Message}");
                return CreateFallbackRAGContext(request.AtomContent, request.NoteId, request.AtomId);
            }
        }

        /// <summary>
        /// Perform OpenAI context analysis with async HTTP client
        /// </summary>
        private async Task<OpenAIRAGAnalysis> PerformOpenAIContextAnalysisAsync(
            string atomContent,
            string noteContent,
            string atomId,
            ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(_openAIApiKey))
                {
                    context.Logger.LogWarning($"OpenAI API key not configured for atom {atomId}");
                    return null;
                }

                // Create optimized prompt for RAG analysis
                var analysisPrompt = CreateOptimizedRAGAnalysisPrompt(atomContent, noteContent);

                var requestData = new
                {
                    model = "gpt-3.5-turbo",
                    messages = new[]
                    {
                        new { role = "system", content = "You are an expert at analyzing educational content and extracting relevant context for question generation. Respond with valid JSON only." },
                        new { role = "user", content = analysisPrompt }
                    },
                    max_tokens = 800,
                    temperature = 0.3,
                    timeout = 12 // Reduced timeout for faster processing
                };

                var jsonContent = JsonConvert.SerializeObject(requestData);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

                var response = await _httpClient.PostAsync("https://api.openai.com/v1/chat/completions", content);

                if (response.IsSuccessStatusCode)
                {
                    var responseContent = await response.Content.ReadAsStringAsync();
                    var openAIResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);
                    var aiResponseText = openAIResponse.choices[0].message.content.ToString().Trim();

                    // Parse the OpenAI response
                    var analysis = ParseOpenAIRAGResponse(aiResponseText, noteContent, atomId, context);
                    return analysis;
                }
                else
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    context.Logger.LogWarning($"OpenAI API error for atom {atomId}: {response.StatusCode} - {errorContent}");
                    return null;
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"OpenAI analysis error for atom {atomId}: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Create optimized RAG analysis prompt
        /// </summary>
        private string CreateOptimizedRAGAnalysisPrompt(string atomContent, string noteContent)
        {
            // Truncate note content if too long to avoid token limits
            var truncatedNoteContent = noteContent.Length > 3000 
                ? noteContent.Substring(0, 3000) + "..." 
                : noteContent;

            return $@"
Analyze this atom content and find the most relevant context from the note for generating Level 3 application questions.

ATOM CONTENT:
{atomContent}

FULL NOTE CONTENT:
{truncatedNoteContent}

Return JSON with this structure:
{{
    ""relevance_score"": 0.0-1.0,
    ""quality_score"": 0.0-1.0,
    ""detected_field"": ""field name"",
    ""key_concepts"": [""concept1"", ""concept2""],
    ""relevant_sections"": [""section1"", ""section2""],
    ""context_summary"": ""brief summary"",
    ""application_hints"": [""hint1"", ""hint2""]
}}

Focus on finding context that enables creating practical, application-based questions.";
        }

        /// <summary>
        /// Parse OpenAI RAG response into structured analysis
        /// </summary>
        private OpenAIRAGAnalysis ParseOpenAIRAGResponse(string aiResponse, string noteContent, string atomId, ILambdaContext context)
        {
            try
            {
                var analysisData = JsonConvert.DeserializeObject<dynamic>(aiResponse);

                return new OpenAIRAGAnalysis
                {
                    RelevanceScore = (double)(analysisData.relevance_score ?? 0.7),
                    QualityScore = (double)(analysisData.quality_score ?? 0.7),
                    DetectedField = analysisData.detected_field?.ToString() ?? "general",
                    KeyConcepts = analysisData.key_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    RelevantSections = analysisData.relevant_sections?.ToObject<List<string>>() ?? new List<string>(),
                    ContextSummary = analysisData.context_summary?.ToString() ?? "",
                    ApplicationHints = analysisData.application_hints?.ToObject<List<string>>() ?? new List<string>(),
                    RelevantChunks = new List<ContextChunk>()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Failed to parse OpenAI response for atom {atomId}: {ex.Message}");
                
                // Return default analysis
                return new OpenAIRAGAnalysis
                {
                    RelevanceScore = 0.6,
                    QualityScore = 0.6,
                    DetectedField = "general",
                    KeyConcepts = new List<string>(),
                    RelevantSections = new List<string>(),
                    ContextSummary = "Context analysis available",
                    ApplicationHints = new List<string>(),
                    RelevantChunks = new List<ContextChunk>()
                };
            }
        }

        /// <summary>
        /// Perform fallback RAG analysis when OpenAI is not available
        /// </summary>
        private async Task<RAGContextResult> PerformFallbackRAGAnalysisAsync(
            string atomContent,
            string noteContent,
            string noteId,
            string atomId,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"🔄 Performing fallback RAG analysis for atom {atomId}");

                // Extract key terms from atom content
                var keyTerms = ExtractKeyTerms(atomContent);

                // Find relevant sections using keyword matching
                var relevantSections = FindRelevantSections(atomContent, noteContent, keyTerms);

                // Build context from relevant sections
                var combinedContext = BuildFallbackContext(atomContent, relevantSections, noteContent);

                return new RAGContextResult
                {
                    CombinedContext = combinedContext,
                    SourceNoteId = noteId,
                    RelevanceScore = 0.6,
                    QualityScore = 0.6,
                    RetrievedChunks = new List<ContextChunk>(),
                    RelatedAtomIds = new List<string>(),
                    Metadata = new Dictionary<string, object>
                    {
                        ["retrieval_method"] = "fallback_keyword",
                        ["atom_id"] = atomId,
                        ["key_terms_count"] = keyTerms.Count,
                        ["processing_mode"] = "parallel_fallback",
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Fallback RAG analysis failed for atom {atomId}: {ex.Message}");
                return CreateFallbackRAGContext(atomContent, noteId, atomId);
            }
        }

        /// <summary>
        /// Extract key terms from atom content
        /// </summary>
        private List<string> ExtractKeyTerms(string content)
        {
            if (string.IsNullOrEmpty(content)) return new List<string>();

            var words = content.Split(new[] { ' ', '\n', '\r', '\t', '.', ',', ';', ':', '!', '?' },
                StringSplitOptions.RemoveEmptyEntries);

            return words
                .Where(word => word.Length > 3 && !IsStopWord(word.ToLower()))
                .Select(word => word.Trim().ToLower())
                .Distinct()
                .Take(10)
                .ToList();
        }

        /// <summary>
        /// Check if a word is a stop word
        /// </summary>
        private bool IsStopWord(string word)
        {
            var stopWords = new HashSet<string>
            {
                "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by",
                "this", "that", "these", "those", "is", "are", "was", "were", "be", "been",
                "have", "has", "had", "will", "would", "could", "should", "may", "might",
                "can", "do", "does", "did", "get", "got", "make", "made", "take", "took"
            };
            return stopWords.Contains(word);
        }

        /// <summary>
        /// Find relevant sections in note content using keyword matching
        /// </summary>
        private List<string> FindRelevantSections(string atomContent, string noteContent, List<string> keyTerms)
        {
            var sections = new List<string>();
            var sentences = noteContent.Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);

            foreach (var sentence in sentences)
            {
                var sentenceLower = sentence.ToLower();
                var matchCount = keyTerms.Count(term => sentenceLower.Contains(term));

                if (matchCount > 0)
                {
                    sections.Add(sentence.Trim());
                }
            }

            return sections.Take(5).ToList(); // Limit to top 5 relevant sections
        }

        /// <summary>
        /// Build enhanced context from OpenAI analysis
        /// </summary>
        private string BuildEnhancedContext(string atomContent, OpenAIRAGAnalysis analysis, string noteContent)
        {
            var contextBuilder = new StringBuilder();

            contextBuilder.AppendLine($"ATOM: {atomContent}");
            contextBuilder.AppendLine();

            if (!string.IsNullOrEmpty(analysis.ContextSummary))
            {
                contextBuilder.AppendLine($"CONTEXT SUMMARY: {analysis.ContextSummary}");
                contextBuilder.AppendLine();
            }

            if (analysis.RelevantSections?.Any() == true)
            {
                contextBuilder.AppendLine("RELEVANT SECTIONS:");
                foreach (var section in analysis.RelevantSections.Take(3))
                {
                    contextBuilder.AppendLine($"- {section}");
                }
                contextBuilder.AppendLine();
            }

            if (analysis.KeyConcepts?.Any() == true)
            {
                contextBuilder.AppendLine($"KEY CONCEPTS: {string.Join(", ", analysis.KeyConcepts)}");
                contextBuilder.AppendLine();
            }

            if (analysis.ApplicationHints?.Any() == true)
            {
                contextBuilder.AppendLine("APPLICATION HINTS:");
                foreach (var hint in analysis.ApplicationHints)
                {
                    contextBuilder.AppendLine($"- {hint}");
                }
            }

            return contextBuilder.ToString();
        }

        /// <summary>
        /// Build fallback context from keyword matching
        /// </summary>
        private string BuildFallbackContext(string atomContent, List<string> relevantSections, string noteContent)
        {
            var contextBuilder = new StringBuilder();

            contextBuilder.AppendLine($"ATOM: {atomContent}");
            contextBuilder.AppendLine();

            if (relevantSections.Any())
            {
                contextBuilder.AppendLine("RELEVANT CONTEXT:");
                foreach (var section in relevantSections)
                {
                    contextBuilder.AppendLine($"- {section}");
                }
            }
            else
            {
                // Use first part of note as fallback
                var fallbackContext = noteContent.Length > 500
                    ? noteContent.Substring(0, 500) + "..."
                    : noteContent;
                contextBuilder.AppendLine($"NOTE CONTEXT: {fallbackContext}");
            }

            return contextBuilder.ToString();
        }

        /// <summary>
        /// Create fallback RAG context when all else fails
        /// </summary>
        private RAGContextResult CreateFallbackRAGContext(string atomContent, string noteId, string atomId)
        {
            return new RAGContextResult
            {
                CombinedContext = $"ATOM: {atomContent}\n\nCONTEXT: This atom requires additional context for optimal question generation.",
                SourceNoteId = noteId,
                RelevanceScore = 0.3,
                QualityScore = 0.3,
                RetrievedChunks = new List<ContextChunk>(),
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>
                {
                    ["retrieval_method"] = "fallback_minimal",
                    ["atom_id"] = atomId,
                    ["fallback"] = true,
                    ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                }
            };
        }

        /// <summary>
        /// Clear the note content cache
        /// </summary>
        public void ClearCache()
        {
            _noteContentCache.Clear();
        }

        /// <summary>
        /// Get cache statistics
        /// </summary>
        public Dictionary<string, object> GetCacheStatistics()
        {
            return new Dictionary<string, object>
            {
                ["cached_notes_count"] = _noteContentCache.Count,
                ["cache_keys"] = _noteContentCache.Keys.ToList()
            };
        }
    }

    /// <summary>
    /// Request model for RAG context retrieval
    /// </summary>
    public class RAGContextRequest
    {
        public string AtomId { get; set; }
        public string AtomContent { get; set; }
        public string NoteId { get; set; }
    }

    /// <summary>
    /// OpenAI RAG analysis result
    /// </summary>
    public class OpenAIRAGAnalysis
    {
        public double RelevanceScore { get; set; }
        public double QualityScore { get; set; }
        public string DetectedField { get; set; }
        public List<string> KeyConcepts { get; set; }
        public List<string> RelevantSections { get; set; }
        public string ContextSummary { get; set; }
        public List<string> ApplicationHints { get; set; }
        public List<ContextChunk> RelevantChunks { get; set; }
    }
}
