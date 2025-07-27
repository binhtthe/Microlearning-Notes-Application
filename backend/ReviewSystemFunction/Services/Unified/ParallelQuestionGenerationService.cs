using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Newtonsoft.Json;
using Common.Models;
using Common.Responses;
using System.Diagnostics;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Service for parallel question generation across multiple Lambda functions
    /// Optimizes performance by processing multiple questions simultaneously
    /// </summary>
    public class ParallelQuestionGenerationService
    {
        private readonly HttpClient _httpClient;
        private readonly MultiThreadedRAGService _ragService;
        private readonly string _level1QuestionGenerationApiUrl;
        private readonly string _level3QuestionGenerationApiUrl;

        public ParallelQuestionGenerationService(HttpClient httpClient, MultiThreadedRAGService ragService)
        {
            _httpClient = httpClient ?? throw new ArgumentNullException(nameof(httpClient));
            _ragService = ragService ?? throw new ArgumentNullException(nameof(ragService));
            _level1QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_GENERATION_API_URL");
            _level3QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL");
        }

        /// <summary>
        /// Generate multiple questions in parallel using batch processing
        /// </summary>
        public async Task<List<UnifiedQuestionData>> GenerateQuestionsInParallelAsync(
            List<QuestionGenerationRequest> requests,
            ILambdaContext context)
        {
            var stopwatch = Stopwatch.StartNew();
            context.Logger.LogInformation($"🚀 PARALLEL PROCESSING: Starting {requests.Count} questions simultaneously");

            try
            {
                // Group requests by level for batch processing
                var level1Requests = requests.Where(r => r.Level == 1).ToList();
                var level3Requests = requests.Where(r => r.Level == 3).ToList();

                var tasks = new List<Task<List<UnifiedQuestionData>>>();

                // Process Level 1 questions in batch if any
                if (level1Requests.Any())
                {
                    tasks.Add(ProcessLevel1BatchAsync(level1Requests, context));
                }

                // Process Level 3 questions in batch if any
                if (level3Requests.Any())
                {
                    tasks.Add(ProcessLevel3BatchAsync(level3Requests, context));
                }

                // Wait for all batches to complete simultaneously
                var results = await Task.WhenAll(tasks);

                // Flatten results
                var allQuestions = results.SelectMany(r => r).ToList();

                stopwatch.Stop();
                var parallelismEfficiency = (requests.Count * 5.0) / stopwatch.Elapsed.TotalSeconds; // 5s baseline per question

                context.Logger.LogInformation($"⚡ PARALLEL PROCESSING COMPLETE: {allQuestions.Count}/{requests.Count} questions in {stopwatch.Elapsed.TotalSeconds:F2}s");
                context.Logger.LogInformation($"🚀 Parallelism Efficiency: {parallelismEfficiency:F1}x speedup");

                return allQuestions;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Parallel question generation failed: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Process Level 1 questions in batch using the Python function's batch endpoint
        /// </summary>
        private async Task<List<UnifiedQuestionData>> ProcessLevel1BatchAsync(
            List<QuestionGenerationRequest> requests,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"🚀 Processing {requests.Count} Level 1 questions in batch");

            try
            {
                // Prepare batch request for Level 1 Python function
                var batchRequests = requests.Select(r => new
                {
                    atom_id = r.AtomId,
                    content = r.Content,
                    question_type = r.QuestionType ?? "multiple_choice",
                    last_question_type = r.LastQuestionType
                }).ToList();

                var requestData = new
                {
                    requests = batchRequests
                };

                var jsonContent = JsonConvert.SerializeObject(requestData);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"[ParallelGen] Calling Level 1 batch API: {_level1QuestionGenerationApiUrl}");

                var response = await _httpClient.PostAsync(_level1QuestionGenerationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    throw new Exception($"Level 1 batch API call failed: {response.StatusCode} - {responseContent}");
                }

                var apiResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);
                var questions = new List<UnifiedQuestionData>();

                // Process batch response
                if (apiResponse.questions != null)
                {
                    foreach (var questionData in apiResponse.questions)
                    {
                        var unifiedQuestion = ConvertLevel1ResponseToUnified(questionData, context);
                        questions.Add(unifiedQuestion);
                    }
                }

                context.Logger.LogInformation($"✅ Level 1 batch complete: {questions.Count} questions generated");
                return questions;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Level 1 batch processing failed: {ex.Message}");
                
                // Fallback to individual processing
                return await ProcessLevel1IndividuallyAsync(requests, context);
            }
        }

        /// <summary>
        /// Process Level 3 questions in batch using multi-threaded RAG + Python function's batch endpoint
        /// </summary>
        private async Task<List<UnifiedQuestionData>> ProcessLevel3BatchAsync(
            List<QuestionGenerationRequest> requests,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"🚀 Processing {requests.Count} Level 3 questions with multi-threaded RAG");

            try
            {
                // Step 1: Retrieve RAG contexts for all atoms simultaneously
                var ragRequests = requests.Select(r => new RAGContextRequest
                {
                    AtomId = r.AtomId,
                    AtomContent = r.Content,
                    NoteId = r.NoteId ?? "unknown"
                }).ToList();

                context.Logger.LogInformation($"🔄 Retrieving RAG contexts for {ragRequests.Count} atoms simultaneously");
                var ragContexts = await _ragService.RetrieveMultipleRAGContextsAsync(ragRequests, context);

                // Step 2: Prepare batch request with enhanced RAG contexts
                var batchRequests = new List<object>();
                for (int i = 0; i < requests.Count; i++)
                {
                    var request = requests[i];
                    var ragContext = ragContexts.FirstOrDefault(rc =>
                        rc.Metadata.ContainsKey("atom_id") &&
                        rc.Metadata["atom_id"].ToString() == request.AtomId);

                    // Send both atom content and RAG context separately
                    var ragContextContent = ragContext?.CombinedContext ?? "";
                    var contentSource = !string.IsNullOrEmpty(ragContextContent) ? "rag_context" : "atom_only";

                    batchRequests.Add(new
                    {
                        content = request.Content, // Always send atom content
                        context = ragContextContent, // Send RAG context if available
                        contentSource = contentSource,
                        content_source = contentSource, // Backward compatibility
                        difficulty_level = request.Difficulty ?? "medium",
                        question_type = request.QuestionType ?? "application",
                        industry_focus = "auto",
                        include_real_world = true,
                        multi_step = false,
                        atom_id = request.AtomId,
                        rag_quality_score = ragContext?.QualityScore ?? 0.3,
                        rag_relevance_score = ragContext?.RelevanceScore ?? 0.3
                    });
                }

                var requestData = new
                {
                    requests = batchRequests
                };

                var jsonContent = JsonConvert.SerializeObject(requestData);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"[ParallelGen] Calling Level 3 batch API: {_level3QuestionGenerationApiUrl}");

                var response = await _httpClient.PostAsync(_level3QuestionGenerationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    throw new Exception($"Level 3 batch API call failed: {response.StatusCode} - {responseContent}");
                }

                var apiResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);
                var questions = new List<UnifiedQuestionData>();

                // Process batch response
                if (apiResponse.questions != null)
                {
                    for (int i = 0; i < apiResponse.questions.Count && i < requests.Count; i++)
                    {
                        var questionData = apiResponse.questions[i];
                        var originalRequest = requests[i];
                        var unifiedQuestion = ConvertLevel3ResponseToUnified(questionData, originalRequest.AtomId, context);
                        questions.Add(unifiedQuestion);
                    }
                }

                context.Logger.LogInformation($"✅ Level 3 batch complete: {questions.Count} questions generated");
                return questions;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Level 3 batch processing failed: {ex.Message}");
                
                // Fallback to individual processing
                return await ProcessLevel3IndividuallyAsync(requests, context);
            }
        }

        /// <summary>
        /// Fallback: Process Level 1 questions individually if batch fails
        /// </summary>
        private async Task<List<UnifiedQuestionData>> ProcessLevel1IndividuallyAsync(
            List<QuestionGenerationRequest> requests,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"⚠️ Falling back to individual Level 1 processing for {requests.Count} questions");

            var tasks = requests.Select(async request =>
            {
                try
                {
                    // Individual API call logic here (simplified)
                    var requestData = new
                    {
                        atomId = request.AtomId,
                        content = request.Content,
                        lastQuestionType = request.LastQuestionType,
                        preferredQuestionTypes = new List<string> { request.QuestionType ?? "multiple_choice" }
                    };

                    var jsonContent = JsonConvert.SerializeObject(requestData);
                    var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                    var response = await _httpClient.PostAsync(_level1QuestionGenerationApiUrl, content);
                    var responseContent = await response.Content.ReadAsStringAsync();

                    if (response.IsSuccessStatusCode)
                    {
                        var apiResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);
                        return ConvertLevel1ResponseToUnified(apiResponse, context);
                    }
                    else
                    {
                        context.Logger.LogError($"Individual Level 1 call failed for atom {request.AtomId}: {response.StatusCode}");
                        return CreateFallbackLevel1Question(request.AtomId, request.Content);
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"Individual Level 1 processing failed for atom {request.AtomId}: {ex.Message}");
                    return CreateFallbackLevel1Question(request.AtomId, request.Content);
                }
            }).ToArray();

            var results = await Task.WhenAll(tasks);
            return results.Where(r => r != null).Cast<UnifiedQuestionData>().ToList();
        }

        /// <summary>
        /// Fallback: Process Level 3 questions individually if batch fails
        /// </summary>
        private async Task<List<UnifiedQuestionData>> ProcessLevel3IndividuallyAsync(
            List<QuestionGenerationRequest> requests,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"⚠️ Falling back to individual Level 3 processing for {requests.Count} questions");

            var tasks = requests.Select(async request =>
            {
                try
                {
                    // Individual API call logic here (simplified)
                    var requestData = new
                    {
                        content = request.Content, // Atom content
                        context = "", // No RAG context for individual calls
                        contentSource = "atom_only",
                        questionType = request.QuestionType ?? "application",
                        difficultyLevel = request.Difficulty ?? "medium",
                        industryFocus = "auto",
                        includeRealWorld = true,
                        multiStep = false
                    };

                    var jsonContent = JsonConvert.SerializeObject(requestData);
                    var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                    var response = await _httpClient.PostAsync(_level3QuestionGenerationApiUrl, content);
                    var responseContent = await response.Content.ReadAsStringAsync();

                    if (response.IsSuccessStatusCode)
                    {
                        var apiResponse = JsonConvert.DeserializeObject<dynamic>(responseContent);
                        return ConvertLevel3ResponseToUnified(apiResponse, request.AtomId, context);
                    }
                    else
                    {
                        context.Logger.LogError($"Individual Level 3 call failed for atom {request.AtomId}: {response.StatusCode}");
                        return CreateFallbackLevel3Question(request.AtomId, request.Content);
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"Individual Level 3 processing failed for atom {request.AtomId}: {ex.Message}");
                    return CreateFallbackLevel3Question(request.AtomId, request.Content);
                }
            }).ToArray();

            var results = await Task.WhenAll(tasks);
            return results.Where(r => r != null).Cast<UnifiedQuestionData>().ToList();
        }

        /// <summary>
        /// Convert Level 1 Python response to UnifiedQuestionData
        /// </summary>
        private UnifiedQuestionData ConvertLevel1ResponseToUnified(dynamic apiResponse, ILambdaContext context)
        {
            try
            {
                var questionData = new UnifiedQuestionData
                {
                    Level = 1,
                    AtomId = apiResponse.atomId?.ToString() ?? "",
                    QuestionType = apiResponse.questionType?.ToString() ?? "multiple_choice",
                    Question = apiResponse.questionText?.ToString() ?? "",
                    Options = apiResponse.options?.ToObject<List<string>>() ?? new List<string>(),
                    CorrectAnswer = apiResponse.correctAnswer?.ToString() ?? "",
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        ["explanation"] = apiResponse.guidance?.ToString() ?? "",
                        ["difficulty"] = "basic",
                        ["keywords"] = new List<string>()
                    }
                };

                // Handle matching questions
                if (apiResponse.pairs != null)
                {
                    var pairs = apiResponse.pairs.ToObject<List<dynamic>>();
                    var questionPairs = new List<QuestionPair>();
                    foreach (var pair in pairs)
                    {
                        questionPairs.Add(new QuestionPair
                        {
                            Term = pair.term?.ToString() ?? "",
                            Description = pair.description?.ToString() ?? ""
                        });
                    }
                    questionData.Pairs = questionPairs;
                }

                return questionData;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error converting Level 1 response: {ex.Message}");
                return CreateFallbackLevel1Question("unknown", "content");
            }
        }

        /// <summary>
        /// Convert Level 3 Python response to UnifiedQuestionData
        /// </summary>
        private UnifiedQuestionData ConvertLevel3ResponseToUnified(dynamic apiResponse, string atomId, ILambdaContext context)
        {
            try
            {
                var questionData = new UnifiedQuestionData
                {
                    Level = 3,
                    AtomId = atomId,
                    QuestionType = apiResponse.questionType?.ToString() ?? "application",
                    Question = apiResponse.primaryQuestion?.ToString() ?? "",
                    Scenario = apiResponse.scenario?.ToString() ?? "",
                    Options = new List<string>(),
                    CorrectAnswer = "",
                    Metadata = new Dictionary<string, object>
                    {
                        ["difficulty"] = apiResponse.difficultyLevel?.ToString() ?? "medium",
                        ["keywords"] = new List<string>()
                    },
                    GeneratedAt = DateTime.UtcNow
                };

                // Extract hints as explanation
                if (apiResponse.hints != null)
                {
                    var hints = apiResponse.hints.ToObject<List<string>>();
                    questionData.Metadata["explanation"] = string.Join(" ", hints);
                }

                return questionData;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error converting Level 3 response: {ex.Message}");
                return CreateFallbackLevel3Question(atomId, "content");
            }
        }

        /// <summary>
        /// Create fallback Level 1 question
        /// </summary>
        private UnifiedQuestionData CreateFallbackLevel1Question(string atomId, string content)
        {
            return new UnifiedQuestionData
            {
                Level = 1,
                AtomId = atomId,
                QuestionType = "multiple_choice",
                Question = "What is the main concept discussed in this content?",
                Options = new List<string> { "Concept A", "Concept B", "Concept C", "Concept D" },
                CorrectAnswer = "Concept A",
                Metadata = new Dictionary<string, object>
                {
                    ["explanation"] = "This is a fallback question generated when the API call failed.",
                    ["difficulty"] = "basic",
                    ["keywords"] = new List<string>()
                },
                GeneratedAt = DateTime.UtcNow
            };
        }

        /// <summary>
        /// Create fallback Level 3 question
        /// </summary>
        private UnifiedQuestionData CreateFallbackLevel3Question(string atomId, string content)
        {
            return new UnifiedQuestionData
            {
                Level = 3,
                AtomId = atomId,
                QuestionType = "application",
                Question = "How would you apply the concepts from this content in a real-world scenario?",
                Scenario = "Consider a professional situation where you need to implement these concepts.",
                Options = new List<string>(),
                CorrectAnswer = "",
                Metadata = new Dictionary<string, object>
                {
                    ["explanation"] = "This is a fallback question generated when the API call failed.",
                    ["difficulty"] = "medium",
                    ["keywords"] = new List<string>()
                },
                GeneratedAt = DateTime.UtcNow
            };
        }
    }

    /// <summary>
    /// Request model for parallel question generation
    /// </summary>
    public class QuestionGenerationRequest
    {
        public string AtomId { get; set; }
        public string Content { get; set; }
        public string NoteId { get; set; }  // Added for RAG context retrieval
        public int Level { get; set; }
        public string QuestionType { get; set; }
        public string LastQuestionType { get; set; }
        public string Difficulty { get; set; }
    }
}