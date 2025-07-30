using Amazon.Lambda.Core;
using Common.Models;
using Common.Responses;
using Common.Helpers;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{


    /// <summary>
    /// Unified question generation service that embeds all level-specific logic
    /// Copies and consolidates logic from Level1/2/3QuestionGenerationService
    /// </summary>
    public class UnifiedQuestionGenerationService : IUnifiedQuestionGenerationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level1QuestionGenerationApiUrl;
        private readonly string _level3QuestionGenerationApiUrl;

        public UnifiedQuestionGenerationService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            _level1QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_GENERATION_API_URL");
            _level3QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL");
        }

        /// <summary>
        /// Generate Level 1 question (Recognition) - embedded from Level1QuestionGenerationService
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredTypes,
            List<string> disabledTypes,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 1 question for atom: {atomId}");

            try
            {
                // Call Python Lambda function for question generation (copied from Level1OpenAIQuestionGenerationService)
                var question = await CallLevel1QuestionGenerationApiAsync(
                    atomId,
                    atomContent,
                    lastQuestionType,
                    preferredTypes,
                    context);

                // Convert to unified format
                var unifiedQuestion = new UnifiedQuestionData
                {
                    QuestionId = Guid.NewGuid().ToString(), // Generate new ID since LevelQuestionData doesn't have one
                    AtomId = atomId,
                    Level = 1,
                    QuestionType = question.QuestionType,
                    Question = question.Question,
                    Options = question.Options ?? new List<string>(),
                    CorrectAnswer = question.CorrectAnswer,
                    Hints = !string.IsNullOrEmpty(question.Hint) ? new List<string> { question.Hint } : new List<string>(),

                    // Level 1 specific fields
                    Pairs = question.Pairs ?? new List<QuestionPair>(), // Transfer matching pairs
                    Front = question.Front, // Transfer flashcard front
                    Back = question.Back,   // Transfer flashcard back

                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        ["difficulty"] = "medium", // Default since LevelQuestionData doesn't have Difficulty
                        ["explanation"] = question.Guidance ?? "", // Use Guidance as explanation
                        ["originalQuestionData"] = question, // Store original question data for access to Pairs, Front, Back, etc.
                        ["pythonLambdaResponse"] = new
                        {
                            atomId = atomId,
                            level = 1,
                            options = question.Options ?? new List<string>(),
                            pairs = question.Pairs?.Select(p => new { term = p.Term, description = p.Description }).Cast<object>().ToList() ?? new List<object>(),
                            front = question.Front,
                            back = question.Back,
                            metadata = new
                            {
                                difficulty = "medium",
                                explanation = question.Guidance ?? ""
                            },
                            generatedAt = DateTime.UtcNow
                        }
                    }
                };

                context.Logger.LogInformation($"[UnifiedQuestionGen] Generated Level 1 {question.QuestionType} question for atom {atomId}");
                return unifiedQuestion;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error generating Level 1 question: {ex.Message}");

                // Fallback to static question generation (copied from Level1QuestionGenerationService)
                return GenerateLevel1FallbackQuestion(atomId, atomContent, lastQuestionType, context);
            }
        }

        /// <summary>
        /// Generate Level 2 question (Expression) - embedded from Level2QuestionGenerationService
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateLevel2QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 2 question for atom: {atomId}");

            try
            {
                // Level 2 uses static generation (copied from Level2QuestionGenerationService)
                var question = GenerateStaticLevel2Question(atomId, atomContent, lastQuestionStyle, context);

                // Convert to unified format
                var unifiedQuestion = new UnifiedQuestionData
                {
                    QuestionId = question.QuestionId,
                    AtomId = atomId,
                    Level = 2,
                    QuestionType = question.QuestionType,
                    Question = question.QuestionText,
                    NoteParagraph = question.NoteParagraph,
                    KeyConcepts = question.KeyConcepts ?? new List<string>(),
                    QuestionStyle = question.QuestionType,
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        ["minWords"] = 50,
                        ["maxCharacters"] = 2000,
                        ["evaluationType"] = "nlp_analysis"
                    }
                };

                context.Logger.LogInformation($"[UnifiedQuestionGen] Generated Level 2 essay question for atom {atomId}");
                return unifiedQuestion;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error generating Level 2 question: {ex.Message}");
                return GenerateLevel2FallbackQuestion(atomId, atomContent, context);
            }
        }

        /// <summary>
        /// Generate Level 3 question (Application) - calls Python Lambda function with enhanced RAG context, parallel processing, and ultra-quality prompting
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateLevel3QuestionAsync(
            string atomId,
            string atomContent,
            string noteId,
            string questionType,
            string difficultyLevel,
            bool includeRealWorld,
            ILambdaContext context,
            string previousQuestion = null,
            bool forceUnique = false,
            string variationSeed = null)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 3 question for atom: {atomId}");

            try
            {
                // Step 1: Parallel RAG context retrieval and content analysis
                context.Logger.LogInformation($"[UnifiedQuestionGen] Starting parallel RAG context retrieval and content analysis for atom: {atomId}");

                var ragContextTask = RetrieveRAGContextAsync(atomContent, noteId, context);
                var contentAnalysisTask = AnalyzeContentForOptimization(atomContent, difficultyLevel, context);

                // Wait for both tasks to complete in parallel
                var ragContext = await ragContextTask;
                var contentAnalysis = await contentAnalysisTask;

                // Step 2: Enhanced content source determination with quality scoring
                string contentSource;
                string ragContextToSend = "";
                double contextQualityScore = 0.0;

                if (!string.IsNullOrEmpty(ragContext.CombinedContext) &&
                    ragContext.RelevanceScore > 0.3 &&
                    !ragContext.Metadata.ContainsKey("fallback"))
                {
                    // Enhanced RAG context available - use both atom content and RAG context
                    ragContextToSend = ragContext.CombinedContext;
                    contentSource = "enhanced_rag_context";
                    contextQualityScore = ragContext.RelevanceScore * ragContext.QualityScore;
                    context.Logger.LogInformation($"[UnifiedQuestionGen] Using enhanced RAG context: atom ({atomContent.Length} chars) + RAG ({ragContextToSend.Length} chars), quality: {contextQualityScore:F2}");
                }
                else
                {
                    // Use atom content with simulated enhanced context
                    ragContextToSend = GenerateEnhancedContextFallback(atomContent, contentAnalysis);
                    contentSource = "enhanced_atom_context";
                    contextQualityScore = 0.7; // Good quality for enhanced atom context
                    context.Logger.LogInformation($"[UnifiedQuestionGen] Using enhanced atom context: {atomContent.Length} chars + enhanced context {ragContextToSend.Length} chars");
                }

                // Step 3: Send both atom content and RAG context to Level3QuestionGenerationFunction with uniqueness parameters
                var pythonResult = await CallLevel3QuestionGenerationApiAsync(
                    atomContent, // Always send atom content
                    ragContextToSend, // Send RAG context if available
                    contentSource,
                    questionType,
                    difficultyLevel,
                    includeRealWorld,
                    context,
                    previousQuestion,
                    forceUnique,
                    variationSeed);

                // Step 4: Convert Python response to UnifiedQuestionData
                var questionData = ConvertPythonResponseToUnifiedQuestion(pythonResult, atomId, ragContext, difficultyLevel, context);

                context.Logger.LogInformation($"[UnifiedQuestionGen] Successfully generated Level 3 question using {contentSource}: {questionData.QuestionType}");
                return questionData;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error generating Level 3 question: {ex.Message}");

                // Return fallback question
                return CreateFallbackUnifiedLevel3Question(atomId, atomContent, questionType, difficultyLevel);
            }
        }

        /// <summary>
        /// Call Level 3 question generation Python Lambda function with uniqueness support
        /// </summary>
        private async Task<JsonElement> CallLevel3QuestionGenerationApiAsync(
            string atomContent,
            string ragContext,
            string contentSource,
            string questionType,
            string difficultyLevel,
            bool includeRealWorld,
            ILambdaContext context,
            string previousQuestion = null,
            bool forceUnique = false,
            string variationSeed = null)
        {
            if (string.IsNullOrEmpty(_level3QuestionGenerationApiUrl))
            {
                throw new InvalidOperationException("Level 3 question generation API URL not configured");
            }

            // Send both atom content and RAG context to Level3QuestionGenerationFunction
            context.Logger.LogInformation($"[UnifiedQuestionGen] Sending {contentSource} to Level3QuestionGenerationFunction: atom content {atomContent.Length} chars, RAG context {ragContext.Length} chars");

            // Prepare request data for Python Lambda function (using camelCase for consistency)
            var requestData = new
            {
                // Separate atom content and RAG context
                content = atomContent, // The atom content itself
                context = ragContext, // RAG-retrieved context from the note
                contentSource = contentSource, // Indicates whether RAG context is available

                // Question generation parameters
                questionType = questionType,
                difficultyLevel = difficultyLevel,
                industryFocus = "auto", // Let Python function determine from content
                includeRealWorld = includeRealWorld,
                multiStep = false,

                // NEW: Uniqueness parameters for ultra-fast generation
                previousQuestion = previousQuestion ?? "",
                forceUnique = forceUnique,
                variationSeed = variationSeed ?? $"cs_{DateTime.UtcNow.Ticks}_{Guid.NewGuid().ToString("N")[..8]}",

                // Backward compatibility - send content as multiple parameter names
                atomContent = atomContent,
                atom_content = atomContent,
                ragContext = ragContext,
                rag_context = ragContext,
                difficulty_level = difficultyLevel,
                question_type = questionType,
                industry_focus = "auto",
                include_real_world = includeRealWorld,
                multi_step = false
            };

            var jsonContent = JsonConvert.SerializeObject(requestData);
            var httpContent = new StringContent(jsonContent, Encoding.UTF8, "application/json");

            context.Logger.LogInformation($"[UnifiedQuestionGen] Calling Level 3 Python API: {_level3QuestionGenerationApiUrl}");
            context.Logger.LogInformation($"[UnifiedQuestionGen] Request payload: {jsonContent}");

            var response = await _httpClient.PostAsync(_level3QuestionGenerationApiUrl, httpContent);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Level 3 API error: {response.StatusCode} - {responseContent}");
                throw new HttpRequestException($"Level 3 API call failed: {response.StatusCode}");
            }

            // Parse the JSON response
            var apiResult = JsonHelper.Deserialize<JsonElement>(responseContent);
            return apiResult;
        }

        /// <summary>
        /// Convert Python Lambda response to UnifiedQuestionData
        /// </summary>
        private UnifiedQuestionData ConvertPythonResponseToUnifiedQuestion(JsonElement pythonResult, string atomId, RAGContextResult ragContext, string difficultyLevel, ILambdaContext context)
        {
            try
            {
                // Extract streamlined fields from Python Lambda response
                var questionId = GetStringProperty(pythonResult, "questionId") ?? Guid.NewGuid().ToString();
                var scenario = GetStringProperty(pythonResult, "scenario") ?? "";
                var primaryQuestion = GetStringProperty(pythonResult, "primaryQuestion") ?? "";
                var hints = GetStringArrayProperty(pythonResult, "hints") ?? new List<string>();

                // Build the main question text - use primaryQuestion or fallback to scenario
                var mainQuestionText = !string.IsNullOrEmpty(primaryQuestion) ? primaryQuestion : scenario;

                var questionData = new UnifiedQuestionData
                {
                    QuestionId = questionId,
                    AtomId = atomId,
                    Level = 3,
                    QuestionType = GetStringProperty(pythonResult, "questionType") ?? "application",
                    Question = mainQuestionText,

                    // Level 3 specific fields
                    Scenario = scenario,
                    Hints = hints,

                    // Common fields
                    GeneratedAt = DateTime.UtcNow,

                    Metadata = new Dictionary<string, object>
                    {
                        ["source"] = "Level3QuestionGenerationFunction",
                        ["generation_timestamp"] = DateTime.UtcNow.ToString("O"),
                        ["rag_context_relevance"] = ragContext?.RelevanceScore ?? 0.0,
                        ["rag_context_quality"] = ragContext?.QualityScore ?? 0.0,
                        ["rag_source_note"] = ragContext?.SourceNoteId ?? "",
                        ["rag_context_length"] = ragContext?.CombinedContext?.Length ?? 0,
                        ["difficultyLevel"] = difficultyLevel, // Store difficulty level for evaluation
                        ["selectedDifficulty"] = difficultyLevel, // Alternative key for compatibility
                        ["pythonLambdaResponse"] = pythonResult
                    }
                };

                // Simple validation
                context.Logger.LogInformation($"[UnifiedQuestionGen] Converted Python response to UnifiedQuestionData: {questionData.QuestionType}");
                context.Logger.LogInformation($"[UnifiedQuestionGen] Question ID: {questionData.QuestionId}");
                context.Logger.LogInformation($"[UnifiedQuestionGen] Primary question: {primaryQuestion?.Substring(0, Math.Min(100, primaryQuestion?.Length ?? 0))}...");
                context.Logger.LogInformation($"[UnifiedQuestionGen] Hints provided: {hints.Count}");

                return questionData;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error converting Python response: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Convert sample answers from Python response to demo answers
        /// </summary>
        private List<DemoAnswer> ConvertSampleAnswersToDemoAnswers(JsonElement pythonResult)
        {
            var demoAnswers = new List<DemoAnswer>();

            try
            {
                if (pythonResult.TryGetProperty("sampleAnswers", out var sampleAnswersElement) &&
                    sampleAnswersElement.ValueKind == JsonValueKind.Object)
                {
                    var scoreLevelMap = new Dictionary<string, (string level, int score)>
                    {
                        ["excellent_answer"] = ("Excellent", 90),
                        ["good_answer"] = ("Good", 75),
                        ["basic_answer"] = ("Fair", 60),
                        ["poor_answer"] = ("Poor", 40)
                    };

                    foreach (var property in sampleAnswersElement.EnumerateObject())
                    {
                        if (scoreLevelMap.TryGetValue(property.Name, out var mapping))
                        {
                            var answerData = property.Value;
                            var demoAnswer = new DemoAnswer
                            {
                                AnswerText = GetStringProperty(answerData, "response") ?? "",
                                ExpectedScore = mapping.score,
                                ScoreLevel = mapping.level,
                                Description = $"Example of {mapping.level.ToLower()} quality response"
                            };

                            demoAnswers.Add(demoAnswer);
                        }
                    }
                }
            }
            catch (Exception)
            {
                // Ignore errors in demo answer conversion
            }

            return demoAnswers;
        }

        /// <summary>
        /// Create fallback Level 3 question when Python API fails
        /// </summary>
        private UnifiedQuestionData CreateFallbackUnifiedLevel3Question(string atomId, string atomContent, string questionType, string difficultyLevel)
        {
            return new UnifiedQuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                Level = 3,
                QuestionType = questionType,
                Question = $"Consider a real-world scenario where you need to apply: {atomContent}. Develop a comprehensive solution that demonstrates your understanding of this concept.",

                // Level 3 specific fields
                Scenario = $"Consider a real-world scenario where you need to apply: {atomContent}",
                Hints = new List<string>
                {
                    "Think about practical applications and real-world constraints",
                    "Consider step-by-step implementation and potential challenges"
                },

                // Common fields
                GeneratedAt = DateTime.UtcNow,

                Metadata = new Dictionary<string, object>
                {
                    ["source"] = "fallback",
                    ["generation_timestamp"] = DateTime.UtcNow.ToString("O"),
                    ["difficultyLevel"] = difficultyLevel,
                    ["selectedDifficulty"] = difficultyLevel
                }
            };
        }

        /// <summary>
        /// Retrieve RAG context for Level 3 question generation
        /// </summary>
        private async Task<RAGContextResult> RetrieveRAGContextForAtom(string atomId, string atomContent, string noteId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedQuestionGen] Retrieving RAG context for atom: {atomId} from note: {noteId}");

                // Use the existing RAG context retrieval method
                var ragContext = await RetrieveRAGContextAsync(atomContent, noteId, context);

                // Enhance the context with additional metadata for Level 3
                ragContext.Metadata["atom_id"] = atomId;
                ragContext.Metadata["retrieval_purpose"] = "level3_question_generation";
                ragContext.Metadata["enhanced_for_application"] = true;

                context.Logger.LogInformation($"[UnifiedQuestionGen] RAG context retrieved: {ragContext.CombinedContext.Length} chars, relevance: {ragContext.RelevanceScore}");

                return ragContext;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error retrieving RAG context: {ex.Message}");

                // Return fallback context
                return new RAGContextResult
                {
                    CombinedContext = $"Atom Content: {atomContent}",
                    SourceNoteId = noteId,
                    RelevanceScore = 0.3,
                    QualityScore = 0.3,
                    RetrievedChunks = new List<ContextChunk>(),
                    RelatedAtomIds = new List<string>(),
                    Metadata = new Dictionary<string, object>
                    {
                        ["fallback"] = true,
                        ["atom_id"] = atomId,
                        ["retrieval_purpose"] = "level3_question_generation"
                    }
                };
            }
        }

        // Private helper methods - copied and embedded from individual level services

        #region Enhanced RAG Context System

        /// <summary>
        /// Enhanced RAG context result with semantic matching and quality scoring
        /// </summary>
        public class EnhancedRAGContextResult
        {
            public List<ContextChunk> RetrievedChunks { get; set; } = new List<ContextChunk>();
            public string CombinedContext { get; set; } = "";
            public double QualityScore { get; set; } // 0.0 to 1.0
            public double RelevanceScore { get; set; } // 0.0 to 1.0
            public string SourceNoteId { get; set; } = "";
            public List<string> RelatedAtomIds { get; set; } = new List<string>();
            public string DomainContext { get; set; } = "general"; // e.g., "technology", "business", "science"
            public Dictionary<string, double> ConceptRelevanceScores { get; set; } = new Dictionary<string, double>();
            public List<string> KeyTerms { get; set; } = new List<string>();
            public Dictionary<string, object> Metadata { get; set; } = new Dictionary<string, object>();
        }

        /// <summary>
        /// Content analysis result for better question generation
        /// </summary>
        public class ContentAnalysisResult
        {
            public double ComplexityScore { get; set; } // 0.0 to 1.0
            public List<string> KeyConcepts { get; set; } = new List<string>();
            public List<string> ActionableTerms { get; set; } = new List<string>();
            public string ContentType { get; set; } = "concept"; // concept, process, principle, fact
            public string DomainArea { get; set; } = "general";
            public bool RequiresMultiStepThinking { get; set; }
            public List<string> PotentialApplicationAreas { get; set; } = new List<string>();
        }

        /// <summary>
        /// Retrieve enhanced RAG context with semantic matching and quality scoring
        /// </summary>
        private async Task<EnhancedRAGContextResult> RetrieveEnhancedRAGContextAsync(
            string atomContent,
            string noteId,
            ILambdaContext context,
            int maxContextChunks = 3,
            double minRelevanceScore = 0.6)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedQuestionGen] Starting enhanced RAG context retrieval for noteId: {noteId}");

                // Step 1: Extract key terms from atom content
                var keyTerms = ExtractKeyTerms(atomContent);

                // Step 2: Perform semantic search (simplified for now - would use vector embeddings in production)
                var contextChunks = await PerformSemanticSearch(atomContent, noteId, keyTerms, maxContextChunks, context);

                // Step 3: Rank and filter by relevance
                var rankedChunks = RankContextChunks(contextChunks, atomContent, minRelevanceScore);

                // Step 4: Determine domain context
                var domainContext = DetermineDomainContext(atomContent, rankedChunks);

                // Step 5: Calculate quality metrics
                var qualityScore = CalculateContextQualityScore(rankedChunks, atomContent);
                var relevanceScore = rankedChunks.Any() ? rankedChunks.Average(c => c.RelevanceScore) : 0.0;

                // Step 6: Build combined context
                var combinedContext = BuildCombinedContext(rankedChunks, atomContent);

                var result = new EnhancedRAGContextResult
                {
                    RetrievedChunks = rankedChunks,
                    CombinedContext = combinedContext,
                    QualityScore = qualityScore,
                    RelevanceScore = relevanceScore,
                    SourceNoteId = noteId,
                    DomainContext = domainContext,
                    KeyTerms = keyTerms,
                    Metadata = new Dictionary<string, object>
                    {
                        ["retrieval_method"] = "enhanced_semantic",
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                        ["chunks_found"] = contextChunks.Count,
                        ["chunks_used"] = rankedChunks.Count,
                        ["min_relevance_threshold"] = minRelevanceScore
                    }
                };

                context.Logger.LogInformation($"[UnifiedQuestionGen] Enhanced RAG context retrieved - Quality: {qualityScore:F2}, Relevance: {relevanceScore:F2}, Chunks: {rankedChunks.Count}");
                return result;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedQuestionGen] Error retrieving enhanced RAG context: {ex.Message}");

                // Return basic context on error
                return new EnhancedRAGContextResult
                {
                    CombinedContext = $"Context for atom content: {atomContent}",
                    QualityScore = 0.3,
                    RelevanceScore = 0.5,
                    SourceNoteId = noteId,
                    DomainContext = "general",
                    Metadata = new Dictionary<string, object>
                    {
                        ["error"] = ex.Message,
                        ["fallback"] = true,
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };
            }
        }

        #endregion

        /// <summary>
        /// Create default evaluation criteria for Level 3 - copied from Level3QuestionGenerationService
        /// </summary>
        private List<EvaluationCriterion> CreateDefaultEvaluationCriteria()
        {
            return new List<EvaluationCriterion>
            {
                new EvaluationCriterion
                {
                    Name = "Understanding",
                    Description = "Demonstrates clear understanding of the concept",
                    MaxScore = 4,
                    Weight = 0.3
                },
                new EvaluationCriterion
                {
                    Name = "Application",
                    Description = "Shows practical application of the concept",
                    MaxScore = 4,
                    Weight = 0.3
                },
                new EvaluationCriterion
                {
                    Name = "Examples",
                    Description = "Provides relevant examples or scenarios",
                    MaxScore = 4,
                    Weight = 0.2
                },
                new EvaluationCriterion
                {
                    Name = "Clarity",
                    Description = "Clear and well-structured response",
                    MaxScore = 4,
                    Weight = 0.2
                }
            };
        }





        #region Enhanced RAG Helper Methods

        /// <summary>
        /// Extract key terms from atom content for semantic search
        /// </summary>
        private List<string> ExtractKeyTerms(string atomContent)
        {
            if (string.IsNullOrWhiteSpace(atomContent))
                return new List<string>();

            // Simple keyword extraction (in production, would use NLP libraries)
            var words = atomContent.Split(new[] { ' ', '\n', '\r', '\t', '.', ',', ';', ':', '!', '?' },
                StringSplitOptions.RemoveEmptyEntries);

            var keyTerms = words
                .Where(w => w.Length > 3) // Filter short words
                .Where(w => !IsStopWord(w.ToLower())) // Filter stop words
                .Select(w => w.Trim().ToLower())
                .Distinct()
                .Take(10) // Top 10 key terms
                .ToList();

            return keyTerms;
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
                "have", "has", "had", "will", "would", "could", "should", "may", "might"
            };
            return stopWords.Contains(word);
        }

        /// <summary>
        /// Perform semantic search for relevant context chunks
        /// </summary>
        private async Task<List<ContextChunk>> PerformSemanticSearch(
            string atomContent,
            string noteId,
            List<string> keyTerms,
            int maxChunks,
            ILambdaContext context)
        {
            // Simplified implementation - in production would use vector embeddings
            var chunks = new List<ContextChunk>();

            // Generate mock context chunks based on key terms
            for (int i = 0; i < Math.Min(maxChunks, keyTerms.Count); i++)
            {
                var keyTerm = keyTerms[i];
                chunks.Add(new ContextChunk
                {
                    ChunkId = $"chunk_{i + 1}",
                    Content = $"Related content about {keyTerm}: This section discusses {keyTerm} in the context of {atomContent.Substring(0, Math.Min(50, atomContent.Length))}...",
                    RelevanceScore = 0.8 - (i * 0.1), // Decreasing relevance
                    SourceNoteId = noteId,
                    ChunkType = "semantic",
                    StartPosition = i * 100,
                    EndPosition = (i + 1) * 100,
                    Metadata = new Dictionary<string, object>
                    {
                        ["source_note_id"] = noteId,
                        ["key_term"] = keyTerm,
                        ["chunk_index"] = i,
                        ["source_location"] = $"Note section {i + 1}"
                    }
                });
            }

            return chunks;
        }

        /// <summary>
        /// Rank context chunks by relevance to atom content
        /// </summary>
        private List<ContextChunk> RankContextChunks(
            List<ContextChunk> chunks,
            string atomContent,
            double minRelevanceScore)
        {
            return chunks
                .Where(c => c.RelevanceScore >= minRelevanceScore)
                .OrderByDescending(c => c.RelevanceScore)
                .ToList();
        }

        /// <summary>
        /// Determine domain context from content and chunks
        /// </summary>
        private string DetermineDomainContext(string atomContent, List<ContextChunk> chunks)
        {
            var content = atomContent.ToLower();

            // Simple domain classification
            if (content.Contains("algorithm") || content.Contains("programming") || content.Contains("software"))
                return "technology";
            else if (content.Contains("business") || content.Contains("management") || content.Contains("strategy"))
                return "business";
            else if (content.Contains("science") || content.Contains("research") || content.Contains("experiment"))
                return "science";
            else if (content.Contains("design") || content.Contains("creative") || content.Contains("art"))
                return "design";
            else
                return "general";
        }

        /// <summary>
        /// Calculate quality score for retrieved context
        /// </summary>
        private double CalculateContextQualityScore(List<ContextChunk> chunks, string atomContent)
        {
            if (!chunks.Any())
                return 0.0;

            var avgRelevance = chunks.Average(c => c.RelevanceScore);
            var diversityScore = chunks.Count >= 2 ? 0.2 : 0.0; // Bonus for multiple sources
            var lengthScore = chunks.Sum(c => c.Content.Length) > 200 ? 0.1 : 0.0; // Bonus for sufficient content

            return Math.Min(1.0, avgRelevance + diversityScore + lengthScore);
        }

        /// <summary>
        /// Build combined context from ranked chunks
        /// </summary>
        private string BuildCombinedContext(List<ContextChunk> chunks, string atomContent)
        {
            if (!chunks.Any())
                return $"Context for concept: {atomContent}";

            var contextBuilder = new StringBuilder();
            contextBuilder.AppendLine($"Relevant context for '{atomContent}':");
            contextBuilder.AppendLine();

            for (int i = 0; i < chunks.Count; i++)
            {
                var chunk = chunks[i];
                contextBuilder.AppendLine($"Context {i + 1} (Relevance: {chunk.RelevanceScore:F2}):");
                contextBuilder.AppendLine(chunk.Content);
                contextBuilder.AppendLine();
            }

            return contextBuilder.ToString();
        }

        #endregion
        #region Content Analysis and Question Generation Enhancement

        /// <summary>
        /// Analyze atom content for better question generation
        /// </summary>
        private ContentAnalysisResult AnalyzeAtomContent(string atomContent, ILambdaContext context)
        {
            var content = atomContent.ToLower();
            var words = content.Split(new[] { ' ', '\n', '\r', '\t', '.', ',', ';', ':', '!', '?' },
                StringSplitOptions.RemoveEmptyEntries);

            // Calculate complexity based on various factors
            var complexityScore = CalculateContentComplexity(content, words);

            // Extract key concepts
            var keyConcepts = ExtractKeyConcepts(content, words);

            // Identify actionable terms
            var actionableTerms = ExtractActionableTerms(content, words);

            // Determine content type
            var contentType = DetermineContentType(content);

            // Determine domain area
            var domainArea = DetermineDomainContext(atomContent, new List<ContextChunk>());

            // Check if requires multi-step thinking
            var requiresMultiStep = RequiresMultiStepThinking(content);

            // Identify potential application areas
            var applicationAreas = IdentifyApplicationAreas(content, domainArea);

            return new ContentAnalysisResult
            {
                ComplexityScore = complexityScore,
                KeyConcepts = keyConcepts,
                ActionableTerms = actionableTerms,
                ContentType = contentType,
                DomainArea = domainArea,
                RequiresMultiStepThinking = requiresMultiStep,
                PotentialApplicationAreas = applicationAreas
            };
        }

        /// <summary>
        /// Calculate content complexity score
        /// </summary>
        private double CalculateContentComplexity(string content, string[] words)
        {
            var baseScore = 0.3; // Base complexity

            // Length factor
            var lengthScore = Math.Min(0.3, words.Length / 100.0);

            // Technical terms factor
            var technicalTerms = new[] { "algorithm", "process", "method", "system", "framework", "principle", "theory" };
            var technicalScore = technicalTerms.Count(term => content.Contains(term)) * 0.1;

            // Abstract concepts factor
            var abstractTerms = new[] { "concept", "idea", "philosophy", "approach", "strategy", "methodology" };
            var abstractScore = abstractTerms.Count(term => content.Contains(term)) * 0.05;

            return Math.Min(1.0, baseScore + lengthScore + technicalScore + abstractScore);
        }

        /// <summary>
        /// Extract key concepts from content
        /// </summary>
        private List<string> ExtractKeyConcepts(string content, string[] words)
        {
            var concepts = new List<string>();

            // Look for concept indicators
            var conceptIndicators = new[] { "concept of", "principle of", "theory of", "method of", "approach to" };
            foreach (var indicator in conceptIndicators)
            {
                if (content.Contains(indicator))
                {
                    var index = content.IndexOf(indicator);
                    var afterIndicator = content.Substring(index + indicator.Length).Trim();
                    var conceptEnd = afterIndicator.IndexOfAny(new[] { '.', ',', ';', '\n' });
                    if (conceptEnd > 0)
                    {
                        concepts.Add(afterIndicator.Substring(0, conceptEnd).Trim());
                    }
                }
            }

            // If no explicit concepts found, use key terms
            if (!concepts.Any())
            {
                concepts = ExtractKeyTerms(content).Take(3).ToList();
            }

            return concepts;
        }

        /// <summary>
        /// Extract actionable terms that suggest practical application
        /// </summary>
        private List<string> ExtractActionableTerms(string content, string[] words)
        {
            var actionableWords = new[]
            {
                "implement", "apply", "use", "create", "build", "design", "develop", "execute",
                "manage", "optimize", "improve", "solve", "analyze", "evaluate", "assess"
            };

            return words
                .Where(w => actionableWords.Contains(w.ToLower()))
                .Distinct()
                .ToList();
        }

        /// <summary>
        /// Determine content type for better question generation
        /// </summary>
        private string DetermineContentType(string content)
        {
            if (content.Contains("step") || content.Contains("process") || content.Contains("procedure"))
                return "process";
            else if (content.Contains("principle") || content.Contains("rule") || content.Contains("law"))
                return "principle";
            else if (content.Contains("fact") || content.Contains("data") || content.Contains("information"))
                return "fact";
            else
                return "concept";
        }

        /// <summary>
        /// Check if content requires multi-step thinking
        /// </summary>
        private bool RequiresMultiStepThinking(string content)
        {
            var multiStepIndicators = new[]
            {
                "first", "second", "then", "next", "finally", "step", "phase", "stage",
                "process", "procedure", "workflow", "sequence"
            };

            return multiStepIndicators.Count(indicator => content.Contains(indicator)) >= 2;
        }

        /// <summary>
        /// Identify potential application areas
        /// </summary>
        private List<string> IdentifyApplicationAreas(string content, string domainArea)
        {
            var areas = new List<string>();

            switch (domainArea)
            {
                case "technology":
                    areas.AddRange(new[] { "Software Development", "System Design", "Data Analysis", "Automation" });
                    break;
                case "business":
                    areas.AddRange(new[] { "Strategic Planning", "Project Management", "Team Leadership", "Process Improvement" });
                    break;
                case "science":
                    areas.AddRange(new[] { "Research Design", "Experimental Analysis", "Data Interpretation", "Hypothesis Testing" });
                    break;
                case "design":
                    areas.AddRange(new[] { "User Experience", "Visual Design", "Product Development", "Creative Problem Solving" });
                    break;
                default:
                    areas.AddRange(new[] { "Problem Solving", "Decision Making", "Communication", "Analysis" });
                    break;
            }

            return areas.Take(3).ToList();
        }

        /// <summary>
        /// Determine optimal question type based on content analysis
        /// </summary>
        private string DetermineOptimalQuestionType(
            ContentAnalysisResult contentAnalysis,
            string lastQuestionType,
            string difficultyLevel,
            string domainContext,
            ILambdaContext context)
        {
            var availableTypes = new[] { "scenario", "problem_solving", "design", "analysis", "case_study" };

            // Filter out last question type to ensure variety
            var candidateTypes = availableTypes.Where(t => t != lastQuestionType).ToList();

            // Score each type based on content analysis
            var typeScores = new Dictionary<string, double>();

            foreach (var type in candidateTypes)
            {
                var score = CalculateQuestionTypeScore(type, contentAnalysis, difficultyLevel, domainContext);
                typeScores[type] = score;
            }

            // Select the highest scoring type
            var optimalType = typeScores.OrderByDescending(kvp => kvp.Value).First().Key;

            context.Logger.LogInformation($"[UnifiedQuestionGen] Selected optimal question type: {optimalType} (Score: {typeScores[optimalType]:F2})");

            return optimalType;
        }

        /// <summary>
        /// Calculate score for a question type based on content analysis
        /// </summary>
        private double CalculateQuestionTypeScore(
            string questionType,
            ContentAnalysisResult contentAnalysis,
            string difficultyLevel,
            string domainContext)
        {
            var baseScore = 0.5;

            switch (questionType)
            {
                case "scenario":
                    // Good for practical concepts with clear application areas
                    if (contentAnalysis.ActionableTerms.Any()) baseScore += 0.2;
                    if (contentAnalysis.PotentialApplicationAreas.Any()) baseScore += 0.2;
                    break;

                case "problem_solving":
                    // Good for complex content that requires multi-step thinking
                    if (contentAnalysis.RequiresMultiStepThinking) baseScore += 0.3;
                    if (contentAnalysis.ComplexityScore > 0.6) baseScore += 0.2;
                    break;

                case "design":
                    // Good for creative domains and process-oriented content
                    if (domainContext == "design" || domainContext == "technology") baseScore += 0.3;
                    if (contentAnalysis.ContentType == "process") baseScore += 0.2;
                    break;

                case "analysis":
                    // Good for principle-based content and high complexity
                    if (contentAnalysis.ContentType == "principle") baseScore += 0.3;
                    if (contentAnalysis.ComplexityScore > 0.7) baseScore += 0.2;
                    break;

                case "case_study":
                    // Good for business domain and fact-based content
                    if (domainContext == "business") baseScore += 0.3;
                    if (contentAnalysis.ContentType == "fact") baseScore += 0.2;
                    break;
            }

            // Difficulty level adjustment
            if (difficultyLevel == "advanced" && questionType == "analysis") baseScore += 0.1;
            if (difficultyLevel == "beginner" && questionType == "scenario") baseScore += 0.1;

            return Math.Min(1.0, baseScore);
        }

        #endregion
        /// <summary>
        /// Call Level 1 question generation API - copied from Level1OpenAIQuestionGenerationService
        /// </summary>
        private async Task<LevelQuestionData> CallLevel1QuestionGenerationApiAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredTypes,
            ILambdaContext context)
        {
            if (string.IsNullOrEmpty(_level1QuestionGenerationApiUrl))
            {
                throw new InvalidOperationException("Level 1 question generation API URL not configured");
            }

            var requestData = new
            {
                atomId = atomId,
                content = atomContent,
                lastQuestionType = lastQuestionType,
                preferredQuestionTypes = preferredTypes ?? new List<string>(),
                avoidRepetition = true
            };

            var jsonContent = JsonConvert.SerializeObject(requestData);
            var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

            context.Logger.LogInformation($"[UnifiedQuestionGen] Calling Level 1 API: {_level1QuestionGenerationApiUrl}");

            var response = await _httpClient.PostAsync(_level1QuestionGenerationApiUrl, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new Exception($"Level 1 API call failed: {response.StatusCode} - {responseContent}");
            }

            var apiResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);

            // Log the raw response for debugging
            context.Logger.LogInformation($"[UnifiedQuestionGen] Raw Python response: {responseContent}");

            // Extract the question data from the nested structure
            var questionResponse = apiResponse.question ?? apiResponse;

            context.Logger.LogInformation($"[UnifiedQuestionGen] Question type: {questionResponse.questionType}");
            context.Logger.LogInformation($"[UnifiedQuestionGen] Has pairs: {questionResponse.pairs != null}");

            var questionType = questionResponse.questionType?.ToString() ?? "multiple_choice";
            var correctAnswer = questionResponse.correctAnswer?.ToString() ?? "";

            // Special handling for flashcard questions - set correct answer to "correct"
            // so that when users click "Remembered" (which sends "correct"), it matches
            if (questionType == "flashcard")
            {
                correctAnswer = "correct";
                context.Logger.LogInformation($"[UnifiedQuestionGen] Setting flashcard correct answer to 'correct' for proper evaluation");
            }

            var questionData = new LevelQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = questionType,
                Question = questionResponse.questionText?.ToString() ?? "",
                Options = questionResponse.options?.ToObject<List<string>>() ?? new List<string>(),
                CorrectAnswer = correctAnswer,
                Hint = questionResponse.hint?.ToString() ?? "", // Python returns single hint as string
                Guidance = questionResponse.guidance?.ToString() ?? ""
            };

            // Handle matching questions - convert pairs to QuestionPair objects
            if (questionResponse.pairs != null)
            {
                context.Logger.LogInformation($"[UnifiedQuestionGen] Processing pairs: {questionResponse.pairs}");
                var pairs = questionResponse.pairs.ToObject<List<dynamic>>();
                var questionPairs = new List<QuestionPair>();
                foreach (var pair in pairs)
                {
                    var questionPair = new QuestionPair
                    {
                        Term = pair.term?.ToString() ?? "",
                        Description = pair.description?.ToString() ?? ""
                    };
                    questionPairs.Add(questionPair);
                    context.Logger.LogInformation($"[UnifiedQuestionGen] Added pair: {questionPair.Term} -> {questionPair.Description}");
                }
                questionData.Pairs = questionPairs;
                context.Logger.LogInformation($"[UnifiedQuestionGen] Total pairs added: {questionData.Pairs.Count}");
            }
            else
            {
                context.Logger.LogInformation($"[UnifiedQuestionGen] No pairs found in response");
            }

            // Handle flashcard questions
            if (questionResponse.front != null && questionResponse.back != null)
            {
                questionData.Front = questionResponse.front.ToString();
                questionData.Back = questionResponse.back.ToString();
                context.Logger.LogInformation($"[UnifiedQuestionGen] Set flashcard front: '{questionData.Front}' and back: '{questionData.Back}'");
            }

            return questionData;
        }

        /// <summary>
        /// Generate static Level 2 question - copied from Level2QuestionGenerationService
        /// </summary>
        private Level2QuestionResponse GenerateStaticLevel2Question(
            string atomId,
            string atomContent,
            string lastQuestionStyle,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating hardcoded Level 2 rephrase question for atom: {atomId}");

            // Level 2 always asks user to rephrase/explain the content in their own words
            // This is hardcoded as requested - no complex logic needed
            var question = $"In your own words, explain what you understand about: {atomContent}";

            // Extract key concepts from atom content for evaluation purposes
            var keyConcepts = ExtractKeyConceptsFromAtom(atomContent);

            return new Level2QuestionResponse
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                QuestionText = question,
                QuestionType = "expression", // Always expression type for Level 2
                NoteParagraph = atomContent,
                KeyConcepts = keyConcepts,
                MinWords = 50,
                MaxCharacters = 2000
            };
        }

        /// <summary>
        /// Extract key concepts from atom content - copied from Level2QuestionGenerationService
        /// </summary>
        private List<string> ExtractKeyConceptsFromAtom(string atomContent)
        {
            if (string.IsNullOrEmpty(atomContent))
                return new List<string>();

            // Simple keyword extraction (can be enhanced with NLP)
            var words = atomContent.Split(new[] { ' ', '.', ',', ';', ':', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(w => w.Length > 3)
                .Select(w => w.Trim().ToLower())
                .Distinct()
                .Take(5)
                .ToList();

            return words;
        }

        /// <summary>
        /// Retrieve RAG context using OpenAI-powered semantic analysis for any field/domain
        /// </summary>
        private async Task<RAGContextResult> RetrieveRAGContextAsync(
            string atomContent,
            string noteId,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[RAG] Starting OpenAI-powered context retrieval for noteId: {noteId}");

                // Step 1: Get the full note content from database
                var noteContent = await GetNoteContentAsync(noteId, context);
                if (string.IsNullOrEmpty(noteContent))
                {
                    context.Logger.LogWarning($"[RAG] No note content found for noteId: {noteId}");
                    return CreateFallbackRAGContext(atomContent, noteId);
                }

                // Step 2: Use OpenAI to analyze content and extract relevant context
                var openAIAnalysis = await PerformOpenAIContextAnalysis(atomContent, noteContent, context);

                if (openAIAnalysis == null)
                {
                    context.Logger.LogWarning($"[RAG] OpenAI analysis failed, using fallback");
                    return await PerformFallbackRAGAnalysis(atomContent, noteContent, noteId, context);
                }

                // Step 3: Build enhanced context from OpenAI analysis
                var combinedContext = BuildEnhancedContext(atomContent, openAIAnalysis, noteContent);

                context.Logger.LogInformation($"[RAG] OpenAI-enhanced context: {combinedContext.Length} chars, relevance: {openAIAnalysis.RelevanceScore:F2}");

                return new RAGContextResult
                {
                    CombinedContext = combinedContext,
                    SourceNoteId = noteId,
                    RelevanceScore = openAIAnalysis.RelevanceScore,
                    QualityScore = openAIAnalysis.QualityScore,
                    RetrievedChunks = openAIAnalysis.RelevantChunks,
                    RelatedAtomIds = new List<string>(),
                    Metadata = new Dictionary<string, object>
                    {
                        ["retrieval_method"] = "openai_semantic",
                        ["field_detected"] = openAIAnalysis.DetectedField,
                        ["key_concepts"] = openAIAnalysis.KeyConcepts,
                        ["relevant_sections"] = openAIAnalysis.RelevantSections?.Count ?? 0,
                        ["note_content_length"] = noteContent.Length,
                        ["openai_model"] = "gpt-4",
                        ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error in OpenAI context retrieval: {ex.Message}");
                return CreateFallbackRAGContext(atomContent, noteId);
            }
        }

        /// <summary>
        /// Get note content from database
        /// </summary>
        private async Task<string> GetNoteContentAsync(string noteId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[RAG] Retrieving note content for noteId: {noteId}");

                // Use the existing note repository to get note content
                var dynamoDbClient = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
                var noteRepository = new Common.Repositories.NoteRepository(dynamoDbClient);
                var note = await noteRepository.GetByIdAsync(noteId);

                if (note != null && !string.IsNullOrEmpty(note.Content))
                {
                    context.Logger.LogInformation($"[RAG] Retrieved note content: {note.Content.Length} characters");
                    return note.Content;
                }
                else
                {
                    context.Logger.LogWarning($"[RAG] Note not found or has no content for noteId: {noteId}");
                    return "";
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error retrieving note content: {ex.Message}");
                return "";
            }
        }

        /// <summary>
        /// Perform OpenAI-powered context analysis for any field/domain
        /// </summary>
        private async Task<OpenAIRAGAnalysis> PerformOpenAIContextAnalysis(
            string atomContent,
            string noteContent,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[RAG] Starting OpenAI context analysis");

                // Get OpenAI API key from environment
                var openAIApiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
                if (string.IsNullOrEmpty(openAIApiKey))
                {
                    context.Logger.LogWarning($"[RAG] OpenAI API key not configured");
                    return null;
                }

                // Prepare OpenAI prompt for context analysis
                var analysisPrompt = CreateRAGAnalysisPrompt(atomContent, noteContent);

                // Call OpenAI API
                var openAIResponse = await CallOpenAIForRAGAnalysis(analysisPrompt, openAIApiKey, context);

                if (openAIResponse == null)
                {
                    context.Logger.LogWarning($"[RAG] OpenAI API call failed");
                    return null;
                }

                // Parse OpenAI response into structured analysis
                var analysis = ParseOpenAIRAGResponse(openAIResponse, noteContent, context);

                context.Logger.LogInformation($"[RAG] OpenAI detected field: {analysis?.DetectedField}, concepts: {analysis?.KeyConcepts?.Count ?? 0}");

                return analysis;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error in OpenAI context analysis: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Create OpenAI prompt for RAG context analysis
        /// </summary>
        private string CreateRAGAnalysisPrompt(string atomContent, string noteContent)
        {
            return $@"
You are an expert content analyst. Analyze the relationship between a specific learning concept (atom) and a larger note content to extract the most relevant context for educational question generation.

ATOM CONTENT (specific concept):
{atomContent}

NOTE CONTENT (full context):
{noteContent}

Please analyze and provide a JSON response with the following structure:
{{
  ""detectedField"": ""The academic/professional field (e.g., biology, computer science, medicine, business, etc.)"",
  ""keyConcepts"": [""list"", ""of"", ""key"", ""concepts"", ""related"", ""to"", ""the"", ""atom""],
  ""relevantSections"": [""Most relevant sections from the note that relate to the atom""],
  ""relevanceScore"": 0.95,
  ""qualityScore"": 0.88,
  ""summary"": ""Brief summary of how the atom relates to the broader note context"",
  ""fieldSpecificTerms"": [""domain-specific"", ""terminology"", ""found""]
}}

ANALYSIS REQUIREMENTS:
1. Identify the academic/professional field automatically
2. Extract key concepts that are semantically related to the atom
3. Find the most relevant sections from the note that provide context for the atom
4. Score relevance (0-1) based on how well the note content relates to the atom
5. Score quality (0-1) based on the richness and educational value of the context
6. Identify field-specific terminology that would enhance question generation

Focus on finding content that would help create better educational questions about the atom concept.
";
        }

        /// <summary>
        /// Call OpenAI API for RAG analysis
        /// </summary>
        private async Task<string> CallOpenAIForRAGAnalysis(string prompt, string apiKey, ILambdaContext context)
        {
            try
            {
                var requestBody = new
                {
                    model = "gpt-4",
                    messages = new[]
                    {
                        new { role = "system", content = "You are an expert educational content analyst specializing in extracting relevant context for learning materials across all academic and professional fields." },
                        new { role = "user", content = prompt }
                    },
                    max_tokens = 1500,
                    temperature = 0.3
                };

                var jsonContent = JsonConvert.SerializeObject(requestBody);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {apiKey}");

                var response = await _httpClient.PostAsync("https://api.openai.com/v1/chat/completions", content);

                if (response.IsSuccessStatusCode)
                {
                    var responseContent = await response.Content.ReadAsStringAsync();
                    var responseJson = JObject.Parse(responseContent);
                    var messageContent = responseJson["choices"]?[0]?["message"]?["content"]?.ToString();

                    context.Logger.LogInformation($"[RAG] OpenAI API call successful");
                    return messageContent;
                }
                else
                {
                    context.Logger.LogError($"[RAG] OpenAI API error: {response.StatusCode} - {await response.Content.ReadAsStringAsync()}");
                    return null;
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] OpenAI API call failed: {ex.Message}");
                return null;
            }
        }



        /// <summary>
        /// Parse OpenAI response into structured RAG analysis
        /// </summary>
        private OpenAIRAGAnalysis ParseOpenAIRAGResponse(string openAIResponse, string noteContent, ILambdaContext context)
        {
            try
            {
                // Extract JSON from OpenAI response (it might be wrapped in markdown)
                var jsonStart = openAIResponse.IndexOf('{');
                var jsonEnd = openAIResponse.LastIndexOf('}');

                if (jsonStart == -1 || jsonEnd == -1)
                {
                    context.Logger.LogWarning($"[RAG] Could not find JSON in OpenAI response");
                    return null;
                }

                var jsonContent = openAIResponse.Substring(jsonStart, jsonEnd - jsonStart + 1);
                var analysisData = JObject.Parse(jsonContent);

                var analysis = new OpenAIRAGAnalysis
                {
                    DetectedField = analysisData["detectedField"]?.ToString() ?? "general",
                    KeyConcepts = analysisData["keyConcepts"]?.ToObject<List<string>>() ?? new List<string>(),
                    RelevantSections = analysisData["relevantSections"]?.ToObject<List<string>>() ?? new List<string>(),
                    RelevanceScore = analysisData["relevanceScore"]?.ToObject<double>() ?? 0.5,
                    QualityScore = analysisData["qualityScore"]?.ToObject<double>() ?? 0.5,
                    ContextSummary = analysisData["summary"]?.ToString() ?? "",
                    ApplicationHints = new List<string>()
                };

                // Convert relevant sections to context chunks
                analysis.RelevantChunks = CreateContextChunksFromSections(analysis.RelevantSections, noteContent);

                // Add application hints if available
                var fieldTerms = analysisData["fieldSpecificTerms"]?.ToObject<List<string>>();
                if (fieldTerms != null)
                {
                    analysis.ApplicationHints = fieldTerms;
                }

                context.Logger.LogInformation($"[RAG] Parsed OpenAI analysis: {analysis.DetectedField} field, {analysis.KeyConcepts.Count} concepts");
                return analysis;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error parsing OpenAI response: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Create context chunks from relevant sections identified by OpenAI
        /// </summary>
        private List<ContextChunk> CreateContextChunksFromSections(List<string> relevantSections, string noteContent)
        {
            var chunks = new List<ContextChunk>();

            for (int i = 0; i < relevantSections.Count; i++)
            {
                var section = relevantSections[i];
                if (string.IsNullOrWhiteSpace(section)) continue;

                chunks.Add(new ContextChunk
                {
                    ChunkId = $"openai_section_{i}",
                    Content = section.Trim(),
                    RelevanceScore = 1.0 - (i * 0.1), // Decrease relevance for later sections
                    SourceNoteId = "",
                    ChunkType = "openai_identified",
                    StartPosition = 0,
                    EndPosition = section.Length,
                    Metadata = new Dictionary<string, object>
                    {
                        ["source"] = "openai_analysis",
                        ["section_index"] = i,
                        ["word_count"] = section.Split(' ').Length
                    }
                });
            }

            return chunks;
        }

        /// <summary>
        /// Build enhanced context from OpenAI analysis
        /// </summary>
        private string BuildEnhancedContext(string atomContent, OpenAIRAGAnalysis analysis, string noteContent)
        {
            var contextBuilder = new List<string>();

            // Start with the atom content
            contextBuilder.Add($"Primary Concept: {atomContent}");

            // Add field context
            if (!string.IsNullOrEmpty(analysis.DetectedField))
            {
                contextBuilder.Add($"\nField: {analysis.DetectedField}");
            }

            // Add key concepts
            if (analysis.KeyConcepts?.Any() == true)
            {
                contextBuilder.Add($"\nKey Concepts: {string.Join(", ", analysis.KeyConcepts)}");
            }

            // Add relevant sections
            if (analysis.RelevantSections?.Any() == true)
            {
                contextBuilder.Add("\nRelevant Context from Note:");
                for (int i = 0; i < analysis.RelevantSections.Count; i++)
                {
                    contextBuilder.Add($"\n{i + 1}. {analysis.RelevantSections[i]}");
                }
            }

            // Add summary if available
            if (!string.IsNullOrEmpty(analysis.ContextSummary))
            {
                contextBuilder.Add($"\nContext Summary: {analysis.ContextSummary}");
            }

            var combinedContext = string.Join("\n", contextBuilder);

            // Ensure context is not too long (limit to ~2500 characters for API efficiency)
            if (combinedContext.Length > 2500)
            {
                combinedContext = combinedContext.Substring(0, 2497) + "...";
            }

            return combinedContext;
        }

        /// <summary>
        /// Perform fallback RAG analysis when OpenAI is not available
        /// </summary>
        private async Task<RAGContextResult> PerformFallbackRAGAnalysis(
            string atomContent,
            string noteContent,
            string noteId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[RAG] Performing fallback analysis");

            // Use simple keyword matching as fallback
            var keyTerms = ExtractKeyTerms(atomContent);
            var contextChunks = await PerformEnhancedSemanticSearch(atomContent, noteContent, noteId, keyTerms, context);
            var rankedChunks = RankContextChunks(contextChunks, atomContent, keyTerms);
            var combinedContext = CombineContextChunks(rankedChunks, atomContent, noteContent);

            var relevanceScore = CalculateRelevanceScore(combinedContext, atomContent, keyTerms);
            var qualityScore = CalculateQualityScore(combinedContext, contextChunks.Count, noteContent.Length);

            return new RAGContextResult
            {
                CombinedContext = combinedContext,
                SourceNoteId = noteId,
                RelevanceScore = relevanceScore,
                QualityScore = qualityScore,
                RetrievedChunks = rankedChunks,
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>
                {
                    ["retrieval_method"] = "fallback_semantic",
                    ["fallback_reason"] = "openai_unavailable",
                    ["key_terms"] = keyTerms,
                    ["chunks_found"] = contextChunks.Count,
                    ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                }
            };
        }



        /// <summary>
        /// Perform enhanced semantic search to find relevant context chunks
        /// </summary>
        private async Task<List<ContextChunk>> PerformEnhancedSemanticSearch(
            string atomContent,
            string noteContent,
            string noteId,
            List<string> keyTerms,
            ILambdaContext context)
        {
            var chunks = new List<ContextChunk>();

            try
            {
                context.Logger.LogInformation($"[RAG] Performing semantic search with {keyTerms.Count} key terms");

                // Split note content into paragraphs/sections
                var sections = SplitNoteIntoSections(noteContent);

                // Score each section based on relevance to atom content and key terms
                for (int i = 0; i < sections.Count; i++)
                {
                    var section = sections[i];
                    if (string.IsNullOrWhiteSpace(section) || section.Length < 50) continue;

                    var relevanceScore = CalculateSectionRelevance(section, atomContent, keyTerms);

                    if (relevanceScore > 0.3) // Only include relevant sections
                    {
                        chunks.Add(new ContextChunk
                        {
                            ChunkId = $"section_{i}",
                            Content = section.Trim(),
                            RelevanceScore = relevanceScore,
                            SourceNoteId = noteId,
                            ChunkType = "paragraph",
                            StartPosition = i * 100,
                            EndPosition = (i + 1) * 100,
                            Metadata = new Dictionary<string, object>
                            {
                                ["section_index"] = i,
                                ["word_count"] = section.Split(' ').Length,
                                ["contains_key_terms"] = GetMatchingKeyTerms(section, keyTerms)
                            }
                        });
                    }
                }

                context.Logger.LogInformation($"[RAG] Found {chunks.Count} relevant sections");
                return chunks.OrderByDescending(c => c.RelevanceScore).ToList();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[RAG] Error in semantic search: {ex.Message}");
                return chunks;
            }
        }

        /// <summary>
        /// Call Level 3 question generation API - copied from Level3QuestionGenerationService
        /// </summary>
        /// <summary>
        /// Split note content into logical sections for analysis
        /// </summary>
        private List<string> SplitNoteIntoSections(string noteContent)
        {
            var sections = new List<string>();

            // Split by headers (## or #) and paragraphs
            var lines = noteContent.Split('\n', StringSplitOptions.RemoveEmptyEntries);
            var currentSection = new List<string>();

            foreach (var line in lines)
            {
                var trimmedLine = line.Trim();

                // Start new section on headers
                if (trimmedLine.StartsWith("#") && currentSection.Count > 0)
                {
                    sections.Add(string.Join("\n", currentSection));
                    currentSection.Clear();
                }

                if (!string.IsNullOrWhiteSpace(trimmedLine))
                {
                    currentSection.Add(trimmedLine);
                }

                // Also split on empty lines for paragraph breaks
                if (string.IsNullOrWhiteSpace(trimmedLine) && currentSection.Count > 3)
                {
                    sections.Add(string.Join("\n", currentSection));
                    currentSection.Clear();
                }
            }

            // Add final section
            if (currentSection.Count > 0)
            {
                sections.Add(string.Join("\n", currentSection));
            }

            return sections.Where(s => s.Length > 50).ToList(); // Filter out very short sections
        }

        /// <summary>
        /// Calculate relevance score between a section and atom content
        /// </summary>
        private double CalculateSectionRelevance(string section, string atomContent, List<string> keyTerms)
        {
            var sectionLower = section.ToLower();
            var atomLower = atomContent.ToLower();

            double score = 0.0;

            // 1. Direct text similarity (simple word overlap)
            var atomWords = atomLower.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var sectionWords = sectionLower.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var commonWords = atomWords.Intersect(sectionWords).Count();
            var wordSimilarity = (double)commonWords / Math.Max(atomWords.Length, 1);
            score += wordSimilarity * 0.4;

            // 2. Key term matches
            var matchingTerms = keyTerms.Count(term => sectionLower.Contains(term.ToLower()));
            var termScore = (double)matchingTerms / Math.Max(keyTerms.Count, 1);
            score += termScore * 0.6;

            // 3. Bonus for exact phrase matches
            if (sectionLower.Contains(atomLower))
            {
                score += 0.3;
            }

            return Math.Min(1.0, score);
        }

        /// <summary>
        /// Get matching key terms in a section
        /// </summary>
        private List<string> GetMatchingKeyTerms(string section, List<string> keyTerms)
        {
            var sectionLower = section.ToLower();
            return keyTerms.Where(term => sectionLower.Contains(term.ToLower())).ToList();
        }

        /// <summary>
        /// Rank context chunks by relevance and quality
        /// </summary>
        private List<ContextChunk> RankContextChunks(List<ContextChunk> chunks, string atomContent, List<string> keyTerms)
        {
            return chunks
                .OrderByDescending(c => c.RelevanceScore)
                .ThenByDescending(c => c.Content.Length)
                .Take(5) // Limit to top 5 chunks
                .ToList();
        }

        /// <summary>
        /// Combine context chunks into a coherent context string
        /// </summary>
        private string CombineContextChunks(List<ContextChunk> chunks, string atomContent, string fullNoteContent)
        {
            if (!chunks.Any())
            {
                return atomContent; // Fallback to atom content
            }

            var contextBuilder = new List<string>();

            // Add atom content as primary context
            contextBuilder.Add($"Primary Concept: {atomContent}");

            // Add relevant sections from note
            contextBuilder.Add("\nRelated Information from Note:");

            for (int i = 0; i < chunks.Count; i++)
            {
                var chunk = chunks[i];
                contextBuilder.Add($"\n{i + 1}. {chunk.Content}");
            }

            var combinedContext = string.Join("\n", contextBuilder);

            // Ensure context is not too long (limit to ~2000 characters for API efficiency)
            if (combinedContext.Length > 2000)
            {
                combinedContext = combinedContext.Substring(0, 1997) + "...";
            }

            return combinedContext;
        }

        /// <summary>
        /// Calculate overall relevance score for the combined context
        /// </summary>
        private double CalculateRelevanceScore(string combinedContext, string atomContent, List<string> keyTerms)
        {
            var contextLower = combinedContext.ToLower();
            var atomLower = atomContent.ToLower();

            // Base score from key term coverage
            var matchingTerms = keyTerms.Count(term => contextLower.Contains(term.ToLower()));
            var baseScore = (double)matchingTerms / Math.Max(keyTerms.Count, 1);

            // Bonus for context length (more context generally better)
            var lengthBonus = Math.Min(0.2, combinedContext.Length / 10000.0);

            // Bonus if context contains atom content
            var atomBonus = contextLower.Contains(atomLower) ? 0.1 : 0.0;

            return Math.Min(1.0, baseScore + lengthBonus + atomBonus);
        }

        /// <summary>
        /// Calculate quality score based on context richness and diversity
        /// </summary>
        private double CalculateQualityScore(string combinedContext, int chunksUsed, int originalNoteLength)
        {
            // Base quality from context length relative to original
            var lengthRatio = (double)combinedContext.Length / Math.Max(originalNoteLength, 1);
            var lengthScore = Math.Min(0.5, lengthRatio * 2); // Cap at 0.5

            // Quality from number of chunks (diversity)
            var diversityScore = Math.Min(0.3, chunksUsed * 0.1);

            // Quality from word variety
            var words = combinedContext.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var uniqueWords = words.Distinct().Count();
            var varietyScore = Math.Min(0.2, (double)uniqueWords / Math.Max(words.Length, 1));

            return lengthScore + diversityScore + varietyScore;
        }

        /// <summary>
        /// Create fallback RAG context when enhanced retrieval fails
        /// </summary>
        private RAGContextResult CreateFallbackRAGContext(string atomContent, string noteId)
        {
            return new RAGContextResult
            {
                CombinedContext = $"Primary Concept: {atomContent}\n\nNote: Enhanced context retrieval was not available. The system will generate questions based on the atom content alone. For richer questions, ensure note content is properly indexed and accessible.",
                SourceNoteId = noteId,
                RelevanceScore = 0.3,
                QualityScore = 0.2,
                RetrievedChunks = new List<ContextChunk>(),
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>
                {
                    ["fallback"] = true,
                    ["fallback_reason"] = "note_content_unavailable",
                    ["retrieval_method"] = "atom_only",
                    ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                }
            };
        }

        private async Task<Level3QuestionData> CallLevel3QuestionGenerationApiAsync(
            string atomContent,
            RAGContextResult ragContext,
            string lastQuestionType,
            string difficultyLevel,
            ILambdaContext context)
        {
            // Simplified implementation - would call actual Level 3 API
            var selectedType = "application"; // Level 3 only uses application type

            return new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = selectedType,
                Scenario = $"Consider a real-world scenario where you need to apply: {atomContent}",
                EvaluationCriteria = new List<EvaluationCriterion>
                {
                    new EvaluationCriterion { Name = "Understanding", Description = "Shows clear understanding", MaxScore = 4, Weight = 0.3 },
                    new EvaluationCriterion { Name = "Application", Description = "Practical application", MaxScore = 4, Weight = 0.3 },
                    new EvaluationCriterion { Name = "Examples", Description = "Relevant examples", MaxScore = 4, Weight = 0.2 },
                    new EvaluationCriterion { Name = "Clarity", Description = "Clear communication", MaxScore = 4, Weight = 0.2 }
                },

                UsedContext = ragContext
            };
        }

        // Fallback question generation methods
        private UnifiedQuestionData GenerateLevel1FallbackQuestion(string atomId, string atomContent, string lastQuestionType, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating Level 1 fallback flashcard question");

            var atomSummary = atomContent.Split('.')[0];
            return new UnifiedQuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                Level = 1,
                QuestionType = "flashcard",
                Question = $"What is the main concept in: {atomContent}?",
                CorrectAnswer = "correct", // Set to "correct" for flashcard evaluation
                Front = "What is the main concept?",
                Back = atomSummary,
                GeneratedAt = DateTime.UtcNow
            };
        }

        private UnifiedQuestionData GenerateLevel2FallbackQuestion(string atomId, string atomContent, ILambdaContext context)
        {
            return new UnifiedQuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                Level = 2,
                QuestionType = "free_text",
                Question = $"Explain in your own words: {atomContent}",
                NoteParagraph = atomContent,
                GeneratedAt = DateTime.UtcNow
            };
        }

        // Level 3 API call methods removed - must use Python function exclusively

        // All Level 3 fallback methods removed - must use Python function exclusively

        #region Enhanced Fallback Generation Helpers

        private string GenerateAdaptiveScenario(string atomContent, ContentAnalysisResult contentAnalysis, EnhancedRAGContextResult ragContext)
        {
            var domain = contentAnalysis.DomainArea;
            var applicationArea = contentAnalysis.PotentialApplicationAreas.FirstOrDefault() ?? "Problem Solving";
            var complexity = contentAnalysis.ComplexityScore;
            var hasContext = ragContext != null && ragContext.QualityScore > 0.5;

            // Enhanced scenario templates with complexity and context awareness
            var scenarioTemplates = new Dictionary<string, ScenarioTemplate[]>
            {
                ["technology"] = new[]
                {
                    new ScenarioTemplate
                    {
                        Template = "You are leading a development team at a {company_type} company. The team needs to implement {concept} to {objective}. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["company_type"] = new[] { "fintech", "e-commerce", "healthcare tech", "AI startup", "enterprise software" },
                            ["objective"] = new[] { "improve system performance", "enhance user experience", "solve scalability issues", "reduce technical debt", "enable new features" }
                        },
                        ComplexityLevel = "intermediate"
                    },
                    new ScenarioTemplate
                    {
                        Template = "As a senior architect, you're designing a new system where {concept} plays a crucial role. The stakeholders need to understand {focus_area}. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["focus_area"] = new[] { "the technical trade-offs", "implementation challenges", "performance implications", "security considerations", "maintenance requirements" }
                        },
                        ComplexityLevel = "advanced"
                    },
                    new ScenarioTemplate
                    {
                        Template = "Your team is building a prototype that demonstrates {concept}. You need to show {stakeholder_type} how this works in practice. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["stakeholder_type"] = new[] { "potential investors", "product managers", "end users", "technical reviewers", "client representatives" }
                        },
                        ComplexityLevel = "beginner"
                    }
                },
                ["business"] = new[]
                {
                    new ScenarioTemplate
                    {
                        Template = "You're consulting for a {industry} company that wants to implement {concept} to {business_goal}. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["industry"] = new[] { "manufacturing", "retail", "healthcare", "financial services", "logistics" },
                            ["business_goal"] = new[] { "increase operational efficiency", "improve customer satisfaction", "reduce costs", "accelerate growth", "enhance competitiveness" }
                        },
                        ComplexityLevel = "intermediate"
                    },
                    new ScenarioTemplate
                    {
                        Template = "As a strategy consultant, you need to present {concept} to the C-suite as a solution for {challenge}. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["challenge"] = new[] { "market disruption", "operational inefficiencies", "competitive pressure", "digital transformation", "organizational change" }
                        },
                        ComplexityLevel = "advanced"
                    }
                },
                ["science"] = new[]
                {
                    new ScenarioTemplate
                    {
                        Template = "You're designing a research study in {field} where {concept} is a key methodology. Your research committee needs to understand {aspect}. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["field"] = new[] { "psychology", "biology", "physics", "environmental science", "data science" },
                            ["aspect"] = new[] { "the experimental design", "potential limitations", "expected outcomes", "ethical considerations", "resource requirements" }
                        },
                        ComplexityLevel = "advanced"
                    }
                },
                ["general"] = new[]
                {
                    new ScenarioTemplate
                    {
                        Template = "You're teaching {concept} to {audience}. They need to understand how to apply this in {application_context}. {context_integration}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["audience"] = new[] { "junior colleagues", "students", "cross-functional team members", "industry professionals", "community members" },
                            ["application_context"] = new[] { "their daily work", "real-world projects", "problem-solving situations", "decision-making processes", "collaborative efforts" }
                        },
                        ComplexityLevel = "intermediate"
                    }
                }
            };

            // Select appropriate templates for the domain
            var templates = scenarioTemplates.ContainsKey(domain) ? scenarioTemplates[domain] : scenarioTemplates["general"];

            // Filter by complexity if needed
            var complexityLevel = complexity > 0.7 ? "advanced" : complexity > 0.4 ? "intermediate" : "beginner";
            var suitableTemplates = templates.Where(t => t.ComplexityLevel == complexityLevel || t.ComplexityLevel == "intermediate").ToArray();

            if (!suitableTemplates.Any())
                suitableTemplates = templates;

            // Select random template
            var selectedTemplate = suitableTemplates[new Random().Next(suitableTemplates.Length)];

            // Generate scenario
            var scenario = selectedTemplate.Template.Replace("{concept}", atomContent);

            // Replace variables
            foreach (var variable in selectedTemplate.Variables)
            {
                var placeholder = "{" + variable.Key + "}";
                if (scenario.Contains(placeholder))
                {
                    var randomValue = variable.Value[new Random().Next(variable.Value.Length)];
                    scenario = scenario.Replace(placeholder, randomValue);
                }
            }

            // Add context integration if available
            var contextIntegration = hasContext
                ? $"Based on your previous work with {ragContext.KeyTerms.FirstOrDefault() ?? "related concepts"}, consider how this builds upon existing knowledge."
                : "Draw from your experience and knowledge to provide a comprehensive approach.";

            scenario = scenario.Replace("{context_integration}", contextIntegration);

            return scenario;
        }

        /// <summary>
        /// Scenario template for enhanced question generation
        /// </summary>
        private class ScenarioTemplate
        {
            public string Template { get; set; } = "";
            public Dictionary<string, string[]> Variables { get; set; } = new Dictionary<string, string[]>();
            public string ComplexityLevel { get; set; } = "intermediate";
        }

        private string GenerateAdaptiveTask(string atomContent, ContentAnalysisResult contentAnalysis, string questionType)
        {
            var complexity = contentAnalysis.ComplexityScore;
            var requiresMultiStep = contentAnalysis.RequiresMultiStepThinking;
            var actionableTerms = contentAnalysis.ActionableTerms;

            var taskTemplates = new Dictionary<string, TaskTemplate[]>
            {
                ["scenario"] = new[]
                {
                    new TaskTemplate
                    {
                        Template = "Develop a comprehensive {deliverable} that demonstrates your mastery of {concept}. {requirements}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["deliverable"] = new[] { "implementation plan", "solution framework", "strategic approach", "practical guide", "action plan" },
                            ["requirements"] = new[] {
                                "Include specific steps, potential challenges, and success metrics.",
                                "Address both immediate actions and long-term considerations.",
                                "Provide concrete examples and justify your approach.",
                                "Consider stakeholder perspectives and resource constraints."
                            }
                        },
                        ComplexityLevel = "intermediate"
                    },
                    new TaskTemplate
                    {
                        Template = "Create a detailed {output_type} showing how {concept} can be applied in this context. {depth_requirement}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["output_type"] = new[] { "case study analysis", "implementation roadmap", "best practices guide", "decision framework", "evaluation matrix" },
                            ["depth_requirement"] = new[] {
                                "Include trade-offs, alternatives, and risk mitigation strategies.",
                                "Demonstrate understanding of underlying principles and practical constraints.",
                                "Provide evidence-based recommendations with clear rationale."
                            }
                        },
                        ComplexityLevel = "advanced"
                    }
                },
                ["problem_solving"] = new[]
                {
                    new TaskTemplate
                    {
                        Template = "Design a {approach_type} to address this challenge using {concept}. {methodology_focus}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["approach_type"] = new[] { "systematic methodology", "step-by-step process", "structured framework", "problem-solving strategy", "analytical approach" },
                            ["methodology_focus"] = new[] {
                                "Break down the problem, identify key factors, and propose solutions with clear reasoning.",
                                "Address root causes, consider multiple perspectives, and validate your approach.",
                                "Include contingency planning and success measurement criteria."
                            }
                        },
                        ComplexityLevel = "intermediate"
                    }
                },
                ["design"] = new[]
                {
                    new TaskTemplate
                    {
                        Template = "Architect a {design_type} that effectively incorporates {concept}. {design_focus}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["design_type"] = new[] { "comprehensive solution", "system design", "process framework", "organizational structure", "workflow design" },
                            ["design_focus"] = new[] {
                                "Justify design decisions, consider scalability, and address potential limitations.",
                                "Balance competing requirements and explain trade-offs in your design choices.",
                                "Include implementation considerations and maintenance requirements."
                            }
                        },
                        ComplexityLevel = "advanced"
                    }
                },
                ["analysis"] = new[]
                {
                    new TaskTemplate
                    {
                        Template = "Conduct a {analysis_type} examining how {concept} applies to this situation. {analytical_depth}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["analysis_type"] = new[] { "comprehensive analysis", "critical evaluation", "systematic assessment", "detailed examination", "strategic review" },
                            ["analytical_depth"] = new[] {
                                "Provide actionable insights, identify patterns, and recommend specific actions.",
                                "Consider multiple dimensions, evaluate effectiveness, and suggest improvements.",
                                "Support conclusions with evidence and address potential counterarguments."
                            }
                        },
                        ComplexityLevel = "advanced"
                    }
                },
                ["case_study"] = new[]
                {
                    new TaskTemplate
                    {
                        Template = "Analyze this case and develop {recommendation_type} for implementing {concept}. {evidence_requirement}",
                        Variables = new Dictionary<string, string[]>
                        {
                            ["recommendation_type"] = new[] { "strategic recommendations", "implementation guidelines", "best practice suggestions", "action-oriented proposals", "evidence-based solutions" },
                            ["evidence_requirement"] = new[] {
                                "Support recommendations with data, precedents, and logical reasoning.",
                                "Address potential obstacles and provide mitigation strategies.",
                                "Include success metrics and evaluation criteria for your recommendations."
                            }
                        },
                        ComplexityLevel = "intermediate"
                    }
                }
            };

            // Select appropriate templates
            var templates = taskTemplates.ContainsKey(questionType) ? taskTemplates[questionType] : taskTemplates["scenario"];

            // Filter by complexity
            var complexityLevel = complexity > 0.7 ? "advanced" : "intermediate";
            var suitableTemplates = templates.Where(t => t.ComplexityLevel == complexityLevel).ToArray();

            if (!suitableTemplates.Any())
                suitableTemplates = templates;

            // Select template
            var selectedTemplate = suitableTemplates[new Random().Next(suitableTemplates.Length)];

            // Generate task
            var task = selectedTemplate.Template.Replace("{concept}", atomContent);

            // Replace variables
            foreach (var variable in selectedTemplate.Variables)
            {
                var placeholder = "{" + variable.Key + "}";
                if (task.Contains(placeholder))
                {
                    var randomValue = variable.Value[new Random().Next(variable.Value.Length)];
                    task = task.Replace(placeholder, randomValue);
                }
            }

            // Add multi-step emphasis if needed
            if (requiresMultiStep && !task.Contains("step"))
            {
                task += " Organize your response in clear, logical phases.";
            }

            // Add actionable emphasis if relevant
            if (actionableTerms.Any())
            {
                task += $" Focus on actionable elements such as {string.Join(", ", actionableTerms.Take(2))}.";
            }

            return task;
        }

        /// <summary>
        /// Task template for enhanced question generation
        /// </summary>
        private class TaskTemplate
        {
            public string Template { get; set; } = "";
            public Dictionary<string, string[]> Variables { get; set; } = new Dictionary<string, string[]>();
            public string ComplexityLevel { get; set; } = "intermediate";
        }

        private List<string> GenerateAdaptiveConstraints(ContentAnalysisResult contentAnalysis, string difficultyLevel)
        {
            var constraints = new List<string>();
            var complexity = contentAnalysis.ComplexityScore;
            var domain = contentAnalysis.DomainArea;
            var requiresMultiStep = contentAnalysis.RequiresMultiStepThinking;
            var hasActionableTerms = contentAnalysis.ActionableTerms.Any();

            // Core constraints based on complexity
            if (complexity > 0.8)
            {
                constraints.AddRange(new[]
                {
                    "Address multiple perspectives and stakeholder concerns",
                    "Consider long-term implications and sustainability",
                    "Identify and mitigate potential risks or challenges"
                });
            }
            else if (complexity > 0.5)
            {
                constraints.AddRange(new[]
                {
                    "Provide practical, actionable recommendations",
                    "Include specific examples or case studies",
                    "Justify your approach with clear reasoning"
                });
            }
            else
            {
                constraints.AddRange(new[]
                {
                    "Focus on clear, practical applications",
                    "Use concrete examples to illustrate your points",
                    "Keep explanations accessible and well-structured"
                });
            }

            // Multi-step thinking constraints
            if (requiresMultiStep)
            {
                constraints.Add("Organize your response in logical, sequential phases");
                constraints.Add("Show clear connections between different steps or stages");
            }

            // Domain-specific constraints
            switch (domain)
            {
                case "technology":
                    constraints.Add("Consider technical feasibility and implementation challenges");
                    if (complexity > 0.6)
                        constraints.Add("Address scalability, security, and maintenance considerations");
                    break;

                case "business":
                    constraints.Add("Consider resource requirements and budget implications");
                    if (complexity > 0.6)
                        constraints.Add("Address organizational change management and stakeholder buy-in");
                    break;

                case "science":
                    constraints.Add("Support recommendations with evidence or theoretical foundations");
                    if (complexity > 0.6)
                        constraints.Add("Consider ethical implications and research limitations");
                    break;

                default:
                    constraints.Add("Ground your response in real-world applicability");
                    break;
            }

            // Difficulty-based constraints
            switch (difficultyLevel?.ToLower())
            {
                case "advanced":
                    constraints.Add("Demonstrate deep understanding by addressing edge cases and exceptions");
                    constraints.Add("Compare and contrast with alternative approaches or solutions");
                    break;

                case "intermediate":
                    constraints.Add("Balance theoretical understanding with practical application");
                    break;

                case "beginner":
                    constraints.Add("Explain key concepts clearly before applying them");
                    break;
            }

            // Actionable terms emphasis
            if (hasActionableTerms)
            {
                constraints.Add($"Emphasize actionable elements: {string.Join(", ", contentAnalysis.ActionableTerms.Take(3))}");
            }

            // Response structure constraints
            constraints.Add("Structure your response with clear headings or sections");

            if (complexity > 0.7 || requiresMultiStep)
            {
                constraints.Add("Provide a brief summary or conclusion that ties everything together");
            }

            // Limit to most relevant constraints (5-7 is optimal)
            return constraints.Take(7).ToList();
        }

        private string GenerateAdaptiveExpectedOutput(ContentAnalysisResult contentAnalysis, string questionType)
        {
            if (contentAnalysis.RequiresMultiStepThinking)
                return "A structured, multi-phase response with clear reasoning and practical implementation steps";
            else
                return "A detailed explanation with practical application examples and clear reasoning";
        }



        private List<string> GenerateAdaptiveHints(ContentAnalysisResult contentAnalysis)
        {
            var hints = new List<string>();
            var complexity = contentAnalysis.ComplexityScore;
            var domain = contentAnalysis.DomainArea;
            var requiresMultiStep = contentAnalysis.RequiresMultiStepThinking;
            var keyConcepts = contentAnalysis.KeyConcepts;
            var actionableTerms = contentAnalysis.ActionableTerms;
            var applicationAreas = contentAnalysis.PotentialApplicationAreas;

            // Complexity-based hints
            if (complexity > 0.8)
            {
                hints.Add("Start by breaking down the problem into manageable components");
                hints.Add("Consider both immediate and long-term implications of your approach");
                hints.Add("Think about how different stakeholders might be affected");
            }
            else if (complexity > 0.5)
            {
                hints.Add("Begin with the core concept and build outward to applications");
                hints.Add("Use concrete examples to illustrate abstract ideas");
                hints.Add("Consider the 'why' behind each recommendation you make");
            }
            else
            {
                hints.Add("Focus on practical, real-world applications");
                hints.Add("Use simple, clear examples to demonstrate your understanding");
                hints.Add("Think about how you would explain this to someone new to the topic");
            }

            // Multi-step thinking hints
            if (requiresMultiStep)
            {
                hints.Add("Organize your thinking: What comes first? What depends on what?");
                hints.Add("Consider the sequence: preparation → execution → evaluation");
                hints.Add("Think about potential bottlenecks or decision points in your process");
            }

            // Domain-specific hints
            switch (domain)
            {
                case "technology":
                    hints.Add("Consider the technical architecture: How would this actually be built?");
                    hints.Add("Think about performance, scalability, and maintainability");
                    if (complexity > 0.6)
                        hints.Add("What could go wrong? How would you handle edge cases?");
                    break;

                case "business":
                    hints.Add("Think like a consultant: What would you recommend and why?");
                    hints.Add("Consider the business impact: costs, benefits, and ROI");
                    if (complexity > 0.6)
                        hints.Add("How would you get stakeholder buy-in for your approach?");
                    break;

                case "science":
                    hints.Add("Ground your approach in established principles or evidence");
                    hints.Add("Consider methodology: How would you test or validate this?");
                    if (complexity > 0.6)
                        hints.Add("What are the limitations or assumptions in your approach?");
                    break;

                default:
                    hints.Add("Think about real-world constraints and practical limitations");
                    hints.Add("Consider different contexts where this might apply");
                    break;
            }

            // Key concepts hints
            if (keyConcepts.Any())
            {
                hints.Add($"Key concepts to consider: {string.Join(", ", keyConcepts.Take(3))}");
            }

            // Actionable terms hints
            if (actionableTerms.Any())
            {
                hints.Add($"Focus on actionable elements: {string.Join(", ", actionableTerms.Take(3))}");
                hints.Add("For each action, ask: Who does what, when, and how?");
            }

            // Application areas hints
            if (applicationAreas.Any())
            {
                hints.Add($"Consider applications in: {string.Join(", ", applicationAreas.Take(2))}");
                hints.Add("Think about how the approach might differ across these contexts");
            }

            // Structure and presentation hints
            hints.Add("Structure your response: Introduction → Analysis → Recommendations → Conclusion");

            if (complexity > 0.6)
            {
                hints.Add("Use frameworks or models to organize your thinking");
                hints.Add("Consider creating a visual representation (diagram, flowchart, matrix)");
            }

            // Meta-cognitive hints
            hints.Add("Ask yourself: 'What would an expert in this field focus on?'");
            hints.Add("Consider: 'What questions would someone ask about my approach?'");

            // Return most relevant hints (6-8 is optimal for not overwhelming)
            return hints.Take(8).ToList();
        }

        private string GenerateAdaptiveSampleOutline(ContentAnalysisResult contentAnalysis, string questionType)
        {
            if (contentAnalysis.RequiresMultiStepThinking)
            {
                return "1. Analyze the situation\n2. Identify key components\n3. Develop step-by-step approach\n4. Consider implementation challenges\n5. Provide specific examples";
            }
            else
            {
                return "1. Understand the core concept\n2. Identify practical applications\n3. Provide specific examples\n4. Address potential challenges";
            }
        }

        private List<EvaluationCriterion> CreateEnhancedEvaluationCriteria(ContentAnalysisResult contentAnalysis)
        {
            var criteria = new List<EvaluationCriterion>
            {
                new EvaluationCriterion
                {
                    Name = "Conceptual Understanding",
                    Description = "Demonstrates clear understanding of the core concept",
                    MaxScore = 4,
                    Weight = 0.25
                },
                new EvaluationCriterion
                {
                    Name = "Practical Application",
                    Description = "Shows effective practical application",
                    MaxScore = 4,
                    Weight = 0.30
                }
            };

            if (contentAnalysis.RequiresMultiStepThinking)
            {
                criteria.Add(new EvaluationCriterion
                {
                    Name = "Systematic Approach",
                    Description = "Uses a logical, step-by-step approach",
                    MaxScore = 4,
                    Weight = 0.25
                });
            }
            else
            {
                criteria.Add(new EvaluationCriterion
                {
                    Name = "Examples and Evidence",
                    Description = "Provides relevant examples and supporting evidence",
                    MaxScore = 4,
                    Weight = 0.25
                });
            }

            criteria.Add(new EvaluationCriterion
            {
                Name = "Communication Clarity",
                Description = "Clear, well-structured communication",
                MaxScore = 4,
                Weight = 0.20
            });

            return criteria;
        }



        /// <summary>
        /// Convert Python Lambda response to enhanced Level3QuestionData
        /// </summary>
        private Level3QuestionData ConvertPythonResponseToEnhancedLevel3Question(
            JsonElement pythonResult,
            EnhancedRAGContextResult ragContext,
            ContentAnalysisResult contentAnalysis,
            ILambdaContext context)
        {
            var questionData = new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = GetStringProperty(pythonResult, "questionType") ?? "application",
                Scenario = GetStringProperty(pythonResult, "scenario") ?? "",

                SampleAnswers = ConvertSampleAnswers(pythonResult),
                EvaluationCriteria = ConvertEvaluationCriteria(pythonResult) ?? CreateEnhancedEvaluationCriteria(contentAnalysis),
                UsedContext = ConvertToRAGContextResult(ragContext)
            };

            context.Logger.LogInformation($"[UnifiedQuestionGen] Converted enhanced Python response to Level3QuestionData: {questionData.QuestionType}");
            return questionData;
        }

        /// <summary>
        /// Convert evaluation criteria from Python response with fallback to enhanced criteria
        /// </summary>
        private List<EvaluationCriterion> ConvertEvaluationCriteria(JsonElement pythonResult)
        {
            Console.WriteLine($"[ConvertEvaluationCriteria] Attempting to convert evaluation criteria from Python response");

            if (!pythonResult.TryGetProperty("evaluationCriteria", out var criteriaElement))
            {
                var availableProperties = string.Join(", ", pythonResult.EnumerateObject().Select(p => p.Name));
                var errorMessage = $"No 'evaluationCriteria' property found in Python response. Available properties: {availableProperties}";
                Console.WriteLine($"[ConvertEvaluationCriteria] ERROR: {errorMessage}");
                throw new InvalidOperationException($"Level 3 question generation failed: {errorMessage}");
            }

            if (criteriaElement.ValueKind != JsonValueKind.Array)
            {
                var errorMessage = $"'evaluationCriteria' property is not an array. Found: {criteriaElement.ValueKind}";
                Console.WriteLine($"[ConvertEvaluationCriteria] ERROR: {errorMessage}");
                throw new InvalidOperationException($"Level 3 question generation failed: {errorMessage}");
            }

            var criteriaCount = criteriaElement.GetArrayLength();
            if (criteriaCount == 0)
            {
                var errorMessage = "evaluationCriteria array is empty";
                Console.WriteLine($"[ConvertEvaluationCriteria] ERROR: {errorMessage}");
                throw new InvalidOperationException($"Level 3 question generation failed: {errorMessage}");
            }

            Console.WriteLine($"[ConvertEvaluationCriteria] Found evaluationCriteria array with {criteriaCount} items");

            var criteria = new List<EvaluationCriterion>();
            var defaultWeight = 1.0 / criteriaCount; // Equal weights if not specified

            for (int i = 0; i < criteriaCount; i++)
            {
                var item = criteriaElement[i];

                var name = GetStringProperty(item, "name");
                if (string.IsNullOrEmpty(name))
                {
                    var errorMessage = $"Evaluation criterion {i + 1} is missing 'name' property";
                    Console.WriteLine($"[ConvertEvaluationCriteria] ERROR: {errorMessage}");
                    throw new InvalidOperationException($"Level 3 question generation failed: {errorMessage}");
                }

                var description = GetStringProperty(item, "description");
                if (string.IsNullOrEmpty(description))
                {
                    var errorMessage = $"Evaluation criterion '{name}' is missing 'description' property";
                    Console.WriteLine($"[ConvertEvaluationCriteria] ERROR: {errorMessage}");
                    throw new InvalidOperationException($"Level 3 question generation failed: {errorMessage}");
                }

                var maxScore = GetIntProperty(item, "maxScore") ?? 4;
                var weight = GetDoubleProperty(item, "weight") ?? defaultWeight;

                var criterion = new EvaluationCriterion
                {
                    Name = name,
                    Description = description,
                    MaxScore = maxScore,
                    Weight = weight
                };

                criteria.Add(criterion);
                Console.WriteLine($"[ConvertEvaluationCriteria] Converted criterion: {name} (MaxScore: {maxScore}, Weight: {weight:F2})");
            }

            Console.WriteLine($"[ConvertEvaluationCriteria] Successfully converted {criteria.Count} evaluation criteria");
            return criteria;
        }

        /// <summary>
        /// Convert sample answers from Python response
        /// </summary>
        private List<SampleAnswer> ConvertSampleAnswers(JsonElement pythonResult)
        {
            var sampleAnswers = new List<SampleAnswer>();

            try
            {
                if (pythonResult.TryGetProperty("sampleAnswers", out var sampleAnswersElement) &&
                    sampleAnswersElement.ValueKind == JsonValueKind.Object)
                {
                    foreach (var property in sampleAnswersElement.EnumerateObject())
                    {
                        var answerData = property.Value;
                        var sampleAnswer = new SampleAnswer
                        {
                            Score = GetIntProperty(answerData, "score") ?? 0,
                            Response = GetStringProperty(answerData, "response") ?? "",
                            Strengths = GetStringArrayProperty(answerData, "strengths") ?? new List<string>(),
                            Weaknesses = GetStringArrayProperty(answerData, "weaknesses") ?? new List<string>(),
                            ScoreBreakdown = ConvertScoreBreakdown(answerData)
                        };

                        sampleAnswers.Add(sampleAnswer);
                    }
                }
            }
            catch (Exception ex)
            {
                // Log error but don't fail the entire question generation
                // Sample answers are for developer testing, not critical for functionality
                Console.WriteLine($"Error converting sample answers: {ex.Message}");
            }

            return sampleAnswers;
        }

        /// <summary>
        /// Convert score breakdown from Python response
        /// </summary>
        private Dictionary<string, object> ConvertScoreBreakdown(JsonElement answerData)
        {
            var scoreBreakdown = new Dictionary<string, object>();

            try
            {
                if (answerData.TryGetProperty("scoreBreakdown", out var breakdownElement) &&
                    breakdownElement.ValueKind == JsonValueKind.Object)
                {
                    foreach (var property in breakdownElement.EnumerateObject())
                    {
                        if (property.Value.TryGetInt32(out var score))
                        {
                            scoreBreakdown[property.Name] = score;
                        }
                    }
                }
            }
            catch (Exception)
            {
                // Ignore errors in score breakdown conversion
            }

            return scoreBreakdown;
        }

        // Helper methods for JSON property extraction - enhanced versions
        private static string? GetStringProperty(JsonElement element, string propertyName)
        {
            if (element.TryGetProperty(propertyName, out var property))
            {
                return property.GetString();
            }
            return null;
        }

        private static int? GetIntProperty(JsonElement element, string propertyName)
        {
            if (element.TryGetProperty(propertyName, out var property) && property.TryGetInt32(out var value))
            {
                return value;
            }
            return null;
        }

        private static double? GetDoubleProperty(JsonElement element, string propertyName)
        {
            if (element.TryGetProperty(propertyName, out var property) && property.TryGetDouble(out var value))
            {
                return value;
            }
            return null;
        }

        private static List<string>? GetStringArrayProperty(JsonElement element, string propertyName)
        {
            if (element.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.Array)
            {
                var list = new List<string>();
                foreach (var item in property.EnumerateArray())
                {
                    if (item.ValueKind == JsonValueKind.String)
                    {
                        list.Add(item.GetString() ?? "");
                    }
                }
                return list;
            }
            return null;
        }

        /// <summary>
        /// Convert EnhancedRAGContextResult to RAGContextResult for compatibility
        /// </summary>
        private RAGContextResult ConvertToRAGContextResult(EnhancedRAGContextResult enhancedContext)
        {
            if (enhancedContext == null)
                return null;

            return new RAGContextResult
            {
                RetrievedChunks = enhancedContext.RetrievedChunks,
                CombinedContext = enhancedContext.CombinedContext,
                RelevanceScore = enhancedContext.RelevanceScore,
                QualityScore = enhancedContext.QualityScore, // Map the quality score directly
                SourceNoteId = enhancedContext.SourceNoteId,
                RelatedAtomIds = enhancedContext.RelatedAtomIds,
                Metadata = new Dictionary<string, object>(enhancedContext.Metadata)
                {
                    ["domain_context"] = enhancedContext.DomainContext,
                    ["key_terms"] = enhancedContext.KeyTerms,
                    ["concept_relevance_scores"] = enhancedContext.ConceptRelevanceScores
                }
            };
        }

        #endregion

        #region Demo Answer Generation

        /// <summary>
        /// Generate demo answers with different score levels for testing the evaluation system
        /// </summary>
        private List<DemoAnswer> GenerateDemoAnswers(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedQuestionGen] Generating demo answers for question type: {question.QuestionType}");

            var demoAnswers = new List<DemoAnswer>();

            // Generate 4 demo answers with different quality levels
            demoAnswers.Add(GenerateExcellentDemoAnswer(question, contentAnalysis));
            demoAnswers.Add(GenerateGoodDemoAnswer(question, contentAnalysis));
            demoAnswers.Add(GenerateFairDemoAnswer(question, contentAnalysis));
            demoAnswers.Add(GeneratePoorDemoAnswer(question, contentAnalysis));

            context.Logger.LogInformation($"[UnifiedQuestionGen] Generated {demoAnswers.Count} demo answers");
            return demoAnswers;
        }

        /// <summary>
        /// Generate an excellent demo answer (85-100 score)
        /// </summary>
        private DemoAnswer GenerateExcellentDemoAnswer(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var answerText = GenerateExcellentAnswerText(question, contentAnalysis);

            return new DemoAnswer
            {
                AnswerText = answerText,
                ExpectedScore = 92,
                ScoreLevel = "Excellent",
                Description = "Demonstrates comprehensive understanding with detailed analysis, practical examples, and clear implementation steps.",
                KeyStrengths = new List<string>
                {
                    "Shows deep conceptual understanding",
                    "Provides specific, actionable examples",
                    "Demonstrates critical thinking and analysis",
                    "Well-structured and clearly communicated",
                    "Addresses all evaluation criteria thoroughly",
                    "Shows awareness of potential challenges and solutions"
                },
                KeyWeaknesses = new List<string>
                {
                    "Could include more diverse perspectives (minor)"
                }
            };
        }

        /// <summary>
        /// Generate a good demo answer (75-84 score)
        /// </summary>
        private DemoAnswer GenerateGoodDemoAnswer(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var answerText = GenerateGoodAnswerText(question, contentAnalysis);

            return new DemoAnswer
            {
                AnswerText = answerText,
                ExpectedScore = 78,
                ScoreLevel = "Good",
                Description = "Shows solid understanding with good practical application, but lacks some depth in analysis.",
                KeyStrengths = new List<string>
                {
                    "Demonstrates good understanding of core concepts",
                    "Provides practical examples",
                    "Clear communication and structure",
                    "Addresses most evaluation criteria"
                },
                KeyWeaknesses = new List<string>
                {
                    "Could provide more detailed analysis",
                    "Missing some advanced considerations",
                    "Limited discussion of potential challenges"
                }
            };
        }

        /// <summary>
        /// Generate a fair demo answer (60-74 score)
        /// </summary>
        private DemoAnswer GenerateFairDemoAnswer(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var answerText = GenerateFairAnswerText(question, contentAnalysis);

            return new DemoAnswer
            {
                AnswerText = answerText,
                ExpectedScore = 65,
                ScoreLevel = "Fair",
                Description = "Shows basic understanding but lacks depth, examples, and comprehensive analysis.",
                KeyStrengths = new List<string>
                {
                    "Demonstrates basic understanding",
                    "Attempts to address the main task",
                    "Shows some practical thinking"
                },
                KeyWeaknesses = new List<string>
                {
                    "Lacks detailed analysis and depth",
                    "Missing specific examples",
                    "Limited consideration of implementation challenges",
                    "Could be better structured",
                    "Doesn't fully address all evaluation criteria"
                }
            };
        }

        /// <summary>
        /// Generate a poor demo answer (0-59 score)
        /// </summary>
        private DemoAnswer GeneratePoorDemoAnswer(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var answerText = GeneratePoorAnswerText(question, contentAnalysis);

            return new DemoAnswer
            {
                AnswerText = answerText,
                ExpectedScore = 45,
                ScoreLevel = "Poor",
                Description = "Shows minimal understanding with vague responses and no concrete examples or implementation details.",
                KeyStrengths = new List<string>
                {
                    "Attempts to respond to the question",
                    "Shows some awareness of the topic"
                },
                KeyWeaknesses = new List<string>
                {
                    "Very limited understanding demonstrated",
                    "No specific examples or details",
                    "Vague and generic responses",
                    "Poor structure and organization",
                    "Fails to address most evaluation criteria",
                    "No consideration of practical implementation"
                }
            };
        }

        /// <summary>
        /// Generate excellent quality answer text
        /// </summary>
        private string GenerateExcellentAnswerText(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var questionType = question.QuestionType?.ToLower() ?? "scenario";
            var domain = contentAnalysis.DomainArea;
            var task = question.Scenario ?? question.Question ?? "Address the given scenario";

            return questionType switch
            {
                "scenario" => GenerateExcellentScenarioAnswer(task, domain),
                "problem_solving" => GenerateExcellentProblemSolvingAnswer(task, domain),
                "design" => GenerateExcellentDesignAnswer(task, domain),
                "analysis" => GenerateExcellentAnalysisAnswer(task, domain),
                "case_study" => GenerateExcellentCaseStudyAnswer(task, domain),
                _ => GenerateExcellentGenericAnswer(task, domain)
            };
        }

        /// <summary>
        /// Generate good quality answer text
        /// </summary>
        private string GenerateGoodAnswerText(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var questionType = question.QuestionType?.ToLower() ?? "scenario";
            var domain = contentAnalysis.DomainArea;
            var task = question.Scenario ?? question.Question ?? "Address the given scenario";

            return questionType switch
            {
                "scenario" => GenerateGoodScenarioAnswer(task, domain),
                "problem_solving" => GenerateGoodProblemSolvingAnswer(task, domain),
                "design" => GenerateGoodDesignAnswer(task, domain),
                "analysis" => GenerateGoodAnalysisAnswer(task, domain),
                "case_study" => GenerateGoodCaseStudyAnswer(task, domain),
                _ => GenerateGoodGenericAnswer(task, domain)
            };
        }

        /// <summary>
        /// Generate fair quality answer text
        /// </summary>
        private string GenerateFairAnswerText(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var questionType = question.QuestionType?.ToLower() ?? "scenario";
            var domain = contentAnalysis.DomainArea;
            var task = question.Scenario ?? question.Question ?? "Address the given scenario";

            return questionType switch
            {
                "scenario" => GenerateFairScenarioAnswer(task, domain),
                "problem_solving" => GenerateFairProblemSolvingAnswer(task, domain),
                "design" => GenerateFairDesignAnswer(task, domain),
                "analysis" => GenerateFairAnalysisAnswer(task, domain),
                "case_study" => GenerateFairCaseStudyAnswer(task, domain),
                _ => GenerateFairGenericAnswer(task, domain)
            };
        }

        /// <summary>
        /// Generate poor quality answer text
        /// </summary>
        private string GeneratePoorAnswerText(UnifiedQuestionData question, ContentAnalysisResult contentAnalysis)
        {
            var questionType = question.QuestionType?.ToLower() ?? "scenario";
            var domain = contentAnalysis.DomainArea;
            var task = question.Scenario ?? question.Question ?? "Address the given scenario";

            return questionType switch
            {
                "scenario" => GeneratePoorScenarioAnswer(task, domain),
                "problem_solving" => GeneratePoorProblemSolvingAnswer(task, domain),
                "design" => GeneratePoorDesignAnswer(task, domain),
                "analysis" => GeneratePoorAnalysisAnswer(task, domain),
                "case_study" => GeneratePoorCaseStudyAnswer(task, domain),
                _ => GeneratePoorGenericAnswer(task, domain)
            };
        }

        #endregion

        #region Demo Answer Templates

        private string GenerateExcellentScenarioAnswer(string task, string domain)
        {
            return $@"**Comprehensive Solution Analysis**

**Understanding the Challenge:**
I recognize this scenario requires a multi-faceted approach that addresses both immediate needs and long-term sustainability. The core challenge involves balancing technical requirements with practical constraints while ensuring stakeholder alignment.

**Strategic Approach:**
1. **Assessment Phase**: First, I would conduct a thorough analysis of current state, identifying key stakeholders, resource constraints, and success metrics.

2. **Solution Design**: Based on the assessment, I would develop a phased implementation plan that includes:
   - Short-term quick wins to demonstrate value
   - Medium-term improvements for scalability
   - Long-term strategic enhancements

3. **Implementation Strategy**:
   - Establish clear governance and communication protocols
   - Implement robust monitoring and feedback mechanisms
   - Create contingency plans for potential risks

**Specific Example:**
For instance, if implementing a new system, I would start with a pilot program involving 10-15% of users, gather feedback, iterate on the solution, and then scale gradually while monitoring performance metrics.

**Risk Mitigation:**
I would identify potential challenges such as user adoption, technical integration issues, and resource constraints. For each risk, I'd develop specific mitigation strategies and establish early warning indicators.

**Expected Outcomes:**
This approach should result in improved efficiency, better user satisfaction, and sustainable long-term benefits while minimizing disruption during the transition period.

**Continuous Improvement:**
Finally, I would establish regular review cycles to assess performance against objectives and make data-driven adjustments to optimize results.";
        }

        private string GenerateGoodScenarioAnswer(string task, string domain)
        {
            return $@"**Solution Overview**

To address this scenario, I would take a structured approach focusing on the key requirements and stakeholder needs.

**Main Strategy:**
1. **Analysis**: Start by understanding the current situation and identifying the main challenges
2. **Planning**: Develop a clear plan with specific steps and timelines
3. **Implementation**: Execute the plan with proper monitoring and adjustments

**Key Considerations:**
- Ensure all stakeholders are informed and engaged
- Focus on practical solutions that can be implemented effectively
- Monitor progress and make adjustments as needed

**Example Approach:**
For example, I would begin with a small-scale test to validate the approach before full implementation. This helps identify potential issues early and allows for refinements.

**Expected Results:**
This approach should lead to successful implementation while minimizing risks and ensuring stakeholder satisfaction.

The solution addresses the main requirements while being practical and achievable within typical resource constraints.";
        }

        private string GenerateFairScenarioAnswer(string task, string domain)
        {
            return $@"**Basic Approach**

I would handle this scenario by following these general steps:

1. Look at what needs to be done
2. Make a plan to address the requirements
3. Implement the solution
4. Check if it's working

**Main Points:**
- Need to understand the problem first
- Should involve the right people
- Make sure the solution works

**Implementation:**
I would start by gathering information and then work on implementing a solution that meets the basic requirements.

This should help address the main issues in the scenario.";
        }

        private string GeneratePoorScenarioAnswer(string task, string domain)
        {
            return $@"I think this scenario needs a solution. I would try to fix the problem by doing what seems right.

The main thing is to make sure everything works out okay. I would probably start by looking at what's wrong and then try to make it better.

This should help solve the issue.";
        }

        // Similar methods for other question types (problem_solving, design, analysis, case_study)
        private string GenerateExcellentProblemSolvingAnswer(string task, string domain) => GenerateExcellentScenarioAnswer(task, domain);
        private string GenerateGoodProblemSolvingAnswer(string task, string domain) => GenerateGoodScenarioAnswer(task, domain);
        private string GenerateFairProblemSolvingAnswer(string task, string domain) => GenerateFairScenarioAnswer(task, domain);
        private string GeneratePoorProblemSolvingAnswer(string task, string domain) => GeneratePoorScenarioAnswer(task, domain);

        private string GenerateExcellentDesignAnswer(string task, string domain) => GenerateExcellentScenarioAnswer(task, domain);
        private string GenerateGoodDesignAnswer(string task, string domain) => GenerateGoodScenarioAnswer(task, domain);
        private string GenerateFairDesignAnswer(string task, string domain) => GenerateFairScenarioAnswer(task, domain);
        private string GeneratePoorDesignAnswer(string task, string domain) => GeneratePoorScenarioAnswer(task, domain);

        private string GenerateExcellentAnalysisAnswer(string task, string domain) => GenerateExcellentScenarioAnswer(task, domain);
        private string GenerateGoodAnalysisAnswer(string task, string domain) => GenerateGoodScenarioAnswer(task, domain);
        private string GenerateFairAnalysisAnswer(string task, string domain) => GenerateFairScenarioAnswer(task, domain);
        private string GeneratePoorAnalysisAnswer(string task, string domain) => GeneratePoorScenarioAnswer(task, domain);

        private string GenerateExcellentCaseStudyAnswer(string task, string domain) => GenerateExcellentScenarioAnswer(task, domain);
        private string GenerateGoodCaseStudyAnswer(string task, string domain) => GenerateGoodScenarioAnswer(task, domain);
        private string GenerateFairCaseStudyAnswer(string task, string domain) => GenerateFairScenarioAnswer(task, domain);
        private string GeneratePoorCaseStudyAnswer(string task, string domain) => GeneratePoorScenarioAnswer(task, domain);

        private string GenerateExcellentGenericAnswer(string task, string domain) => GenerateExcellentScenarioAnswer(task, domain);
        private string GenerateGoodGenericAnswer(string task, string domain) => GenerateGoodScenarioAnswer(task, domain);
        private string GenerateFairGenericAnswer(string task, string domain) => GenerateFairScenarioAnswer(task, domain);
        private string GeneratePoorGenericAnswer(string task, string domain) => GeneratePoorScenarioAnswer(task, domain);

        #endregion

        #region Enhanced Content Analysis and Optimization

        /// <summary>
        /// Analyze content for optimization opportunities
        /// </summary>
        private async Task<ContentOptimizationResult> AnalyzeContentForOptimization(string atomContent, string difficultyLevel, ILambdaContext context)
        {
            return await Task.Run(() =>
            {
                var words = atomContent.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                var complexity = CalculateContentComplexity(atomContent, words);
                var domain = DetermineDomainContext(atomContent, new List<ContextChunk>());
                var keyConcepts = ExtractKeyConcepts(atomContent, words);

                return new ContentOptimizationResult
                {
                    Complexity = complexity,
                    Domain = domain,
                    KeyConcepts = keyConcepts,
                    WordCount = words.Length,
                    RecommendedQuestionType = DetermineOptimalQuestionType(complexity, domain, difficultyLevel),
                    InterdisciplinaryPotential = CalculateInterdisciplinaryPotential(atomContent, domain)
                };
            });
        }

        /// <summary>
        /// Generate enhanced context fallback when RAG is not available
        /// </summary>
        private string GenerateEnhancedContextFallback(string atomContent, ContentOptimizationResult analysis)
        {
            var enhancedContext = $@"
Enhanced Context Analysis:

Primary Domain: {analysis.Domain}
Content Complexity: {analysis.Complexity:F2}
Key Concepts: {string.Join(", ", analysis.KeyConcepts)}

Interdisciplinary Connections:
- Technology Integration: How this concept applies in digital transformation and automation
- Business Applications: Strategic implications for organizational decision-making and competitive advantage
- Social Impact: Broader societal implications, ethical considerations, and community effects
- Innovation Opportunities: Potential for creative problem-solving and breakthrough solutions

Cross-Domain Thinking Prompts:
- Systems Perspective: How does this concept interact with larger systems and ecosystems?
- Stakeholder Analysis: What different perspectives and interests are involved?
- Future Implications: How might this concept evolve and impact future developments?
- Scalability Considerations: How does implementation vary across different scales and contexts?

Real-World Application Scenarios:
- Industry Implementation: Practical applications across different sectors and use cases
- Problem-Solving Framework: Structured approach to applying this concept to complex challenges
- Innovation Catalyst: How this concept can drive innovation and creative solutions
- Strategic Decision-Making: Using this concept to inform high-level strategic choices
";

            return enhancedContext.Trim();
        }

        /// <summary>
        /// Calculate interdisciplinary potential of content
        /// </summary>
        private double CalculateInterdisciplinaryPotential(string content, string domain)
        {
            var basePotential = 0.5;

            // Check for cross-domain keywords
            var crossDomainKeywords = new[]
            {
                "system", "process", "strategy", "innovation", "analysis", "design", "implementation",
                "optimization", "integration", "transformation", "collaboration", "communication"
            };

            var crossDomainScore = crossDomainKeywords.Count(keyword =>
                content.ToLower().Contains(keyword)) * 0.1;

            // Bonus for interdisciplinary domain
            var domainBonus = domain == "interdisciplinary" ? 0.3 : 0.0;

            return Math.Min(1.0, basePotential + crossDomainScore + domainBonus);
        }

        /// <summary>
        /// Determine optimal question type based on analysis
        /// </summary>
        private string DetermineOptimalQuestionType(double complexity, string domain, string difficultyLevel)
        {
            if (complexity > 0.7 && difficultyLevel == "hard")
                return "systems_analysis";
            else if (domain == "technology" && complexity > 0.5)
                return "design_challenge";
            else if (domain == "business")
                return "strategic_scenario";
            else if (complexity > 0.6)
                return "problem_solving";
            else
                return "application";
        }

        /// <summary>
        /// Content optimization result
        /// </summary>
        public class ContentOptimizationResult
        {
            public double Complexity { get; set; }
            public string Domain { get; set; }
            public List<string> KeyConcepts { get; set; } = new List<string>();
            public int WordCount { get; set; }
            public string RecommendedQuestionType { get; set; }
            public double InterdisciplinaryPotential { get; set; }
        }

        #endregion

    }
}
