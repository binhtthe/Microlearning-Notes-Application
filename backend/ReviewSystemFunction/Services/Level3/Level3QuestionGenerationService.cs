using Common.Responses;
using Common.Models;
using Common.Helpers;
using Amazon.Lambda.Core;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Net.Http;
using System.Text;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Implementation of Level 3 question generation service
    /// Uses RAG-based context retrieval and dynamic question generation
    /// </summary>
    public class Level3QuestionGenerationService : ILevel3QuestionGenerationService
    {
        private readonly IRAGContextService _ragContextService;
        private readonly HttpClient _httpClient;
        private readonly string _level3QuestionGenerationApiUrl;

        public Level3QuestionGenerationService(
            IRAGContextService ragContextService,
            HttpClient httpClient = null)
        {
            _ragContextService = ragContextService;
            _httpClient = httpClient ?? new HttpClient();
            _level3QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL")
                ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level3/generate-question";
        }

        public async Task<Level3QuestionData> GenerateLevel3QuestionAsync(
            string atomId,
            string atomContent,
            string noteId,
            string userId,
            Level3QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3QuestionGen] Generating Level 3 question for atom: {atomId}");
            context.Logger.LogInformation($"[Level3QuestionGen] Input parameters - atomContent: {atomContent?.Substring(0, Math.Min(100, atomContent?.Length ?? 0))}..., noteId: {noteId}, userId: {userId}");

            try
            {
                // Validate input parameters
                if (string.IsNullOrWhiteSpace(atomId))
                {
                    throw new ArgumentException("AtomId cannot be null or empty", nameof(atomId));
                }
                if (string.IsNullOrWhiteSpace(atomContent))
                {
                    throw new ArgumentException("AtomContent cannot be null or empty", nameof(atomContent));
                }
                if (string.IsNullOrWhiteSpace(noteId))
                {
                    throw new ArgumentException("NoteId cannot be null or empty", nameof(noteId));
                }
                if (string.IsNullOrWhiteSpace(userId))
                {
                    throw new ArgumentException("UserId cannot be null or empty", nameof(userId));
                }

                // Step 1: Retrieve relevant context using RAG
                context.Logger.LogInformation($"[Level3QuestionGen] Retrieving RAG context for userId: {userId}");
                var ragContext = await RetrieveContextAsync(atomContent, noteId, userId, context);
                context.Logger.LogInformation($"[Level3QuestionGen] RAG context retrieved - chunks: {ragContext?.RetrievedChunks?.Count ?? 0}, relevance: {ragContext?.RelevanceScore ?? 0:F3}");

                // Step 2: Try to call dedicated Level3QuestionGenerationFunction Lambda
                Level3QuestionData question;
                try
                {
                    context.Logger.LogInformation($"[Level3QuestionGen] Calling Level3QuestionGenerationFunction Lambda");
                    question = await CallLevel3QuestionGenerationLambdaAsync(atomContent, ragContext, preferences, context);
                    context.Logger.LogInformation($"[Level3QuestionGen] Successfully called Python API for question generation");

                    // Generate demo answers for testing purposes
                    Level3DemoAnswerGenerator.GenerateDemoAnswers(question, atomContent, context);
                }
                catch (Exception apiEx)
                {
                    context.Logger.LogError($"[Level3QuestionGen] Python API call failed: {apiEx.Message}");
                    context.Logger.LogError($"[Level3QuestionGen] This indicates the Level3QuestionGenerationFunction is not deployed or configured properly");
                    context.Logger.LogWarning($"[Level3QuestionGen] Falling back to template-based question generation - DEPLOY PYTHON FUNCTION FOR PROPER RAG-BASED QUESTIONS");

                    // Fallback to template-based generation (emergency only)
                    question = GenerateTemplateBasedQuestion(atomContent, ragContext, preferences);
                    context.Logger.LogInformation($"[Level3QuestionGen] Generated emergency fallback question - quality will be limited without Python API");
                }

                // Step 3: Enhance question with metadata
                question.AtomId = atomId;
                question.QuestionId = Guid.NewGuid().ToString();
                question.UsedContext = ragContext;

                context.Logger.LogInformation($"[Level3QuestionGen] Generated {question.QuestionType} question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3QuestionGen] Error generating Level 3 question: {ex.Message}");
                context.Logger.LogError($"[Level3QuestionGen] Full exception details: {ex}");

                // Last resort fallback
                context.Logger.LogInformation($"[Level3QuestionGen] Creating emergency fallback question");
                return CreateEmergencyFallbackQuestion(atomId, atomContent, preferences);
            }
        }

        /// <summary>
        /// Convert Python Lambda response to Level3QuestionData (following Level 1 pattern)
        /// </summary>
        private Level3QuestionData ConvertPythonResponseToLevel3Question(JsonElement pythonResult, RAGContextResult ragContext, ILambdaContext context)
        {
            var questionData = new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = GetStringProperty(pythonResult, "questionType") ?? "scenario",
                Scenario = GetStringProperty(pythonResult, "scenario") ?? "",
                Task = GetStringProperty(pythonResult, "task") ?? "",
                ExpectedOutput = GetStringProperty(pythonResult, "expectedOutput") ?? "",
                DifficultyLevel = GetStringProperty(pythonResult, "difficultyLevel") ?? "intermediate",
                EstimatedTimeMinutes = GetIntProperty(pythonResult, "estimatedTimeMinutes") ?? 20,
                SampleAnswerOutline = GetStringProperty(pythonResult, "sampleAnswerOutline") ?? "",
                UsedContext = ragContext,
                Metadata = new Dictionary<string, object>
                {
                    ["generation_method"] = "python_lambda",
                    ["generation_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    ["source_lambda"] = "Level3QuestionGenerationFunction"
                }
            };

            // Handle constraints array
            questionData.Constraints = GetStringArrayProperty(pythonResult, "constraints") ?? new List<string>();

            // Handle hints array
            questionData.Hints = GetStringArrayProperty(pythonResult, "hints") ?? new List<string>();

            // Handle evaluation criteria array - Python returns objects, not strings
            try
            {
                var criteriaArray = GetArrayProperty(pythonResult, "evaluationCriteria");
                if (criteriaArray != null)
                {
                    questionData.EvaluationCriteria = JsonHelper.Deserialize<List<EvaluationCriterion>>(criteriaArray) ?? new List<EvaluationCriterion>();
                }
                else
                {
                    questionData.EvaluationCriteria = new List<EvaluationCriterion>();
                }
            }
            catch (Exception ex)
            {
                // Fallback: if deserialization fails, create default criteria
                context.Logger.LogWarning($"[Level3QuestionGen] Failed to deserialize evaluation criteria: {ex.Message}");
                questionData.EvaluationCriteria = CreateDefaultEvaluationCriteria(questionData.QuestionType);
            }

            return questionData;
        }

        /// <summary>
        /// Convert Python evaluation criteria to .NET format
        /// </summary>
        private List<EvaluationCriterion> ConvertEvaluationCriteria(List<string> pythonCriteria)
        {
            if (pythonCriteria == null) return new List<EvaluationCriterion>();

            return pythonCriteria.Select((criterion, index) => new EvaluationCriterion
            {
                Name = criterion,
                Weight = 1.0 / pythonCriteria.Count, // Equal weight distribution
                Description = criterion,
                MaxScore = 4
            }).ToList();
        }

        public async Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3QuestionGen] Retrieving RAG context for atom content");
            context.Logger.LogInformation($"[Level3QuestionGen] RAG parameters - noteId: {noteId}, userId: {userId}");

            try
            {
                // Use enhanced timeout for comprehensive RAG context retrieval
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(60));

                var options = new RAGRetrievalOptions
                {
                    MaxChunks = 4, // Increased for better context for scenario generation
                    MaxContextLength = 1200, // Increased for richer context for scenarios
                    MinRelevanceScore = 0.3, // Lowered to capture more diverse context
                    QueryTypes = new List<string> { "application", "scenarios", "examples", "problems" }, // Enhanced for Level 3 scenarios
                    IncludeRelatedAtoms = true, // Enabled for better contextual understanding
                    UseHybridSearch = true, // Enabled for better semantic understanding
                    ReRankResults = true // Enabled for better quality context
                };

                context.Logger.LogInformation($"[Level3QuestionGen] Starting enhanced RAG context retrieval with 60-second timeout");

                var ragTask = _ragContextService.RetrieveContextAsync(atomContent, noteId, userId, options, context);
                var timeoutTask = Task.Delay(60000, cts.Token);

                var completedTask = await Task.WhenAny(ragTask, timeoutTask);

                if (completedTask == ragTask)
                {
                    var result = await ragTask;
                    context.Logger.LogInformation($"[Level3QuestionGen] RAG context result - chunks: {result?.RetrievedChunks?.Count ?? 0}, " +
                                                $"relevance: {result?.RelevanceScore ?? 0:F3}, " +
                                                $"context length: {result?.CombinedContext?.Length ?? 0}");

                    if (result?.Metadata?.ContainsKey("error") == true)
                    {
                        context.Logger.LogWarning($"[Level3QuestionGen] RAG context service reported error: {result.Metadata["error"]}");
                    }

                    return result;
                }
                else
                {
                    context.Logger.LogWarning($"[Level3QuestionGen] RAG context retrieval timed out after 60 seconds, using fallback");
                    cts.Cancel();

                    // Return simplified context as fallback
                    return CreateFallbackContext(atomContent, noteId);
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3QuestionGen] Error retrieving RAG context: {ex.Message}");
                context.Logger.LogError($"[Level3QuestionGen] RAG context exception details: {ex}");

                // Return fallback context on error
                return CreateFallbackContext(atomContent, noteId);
            }
        }

        private RAGContextResult CreateFallbackContext(string atomContent, string noteId)
        {
            return new RAGContextResult
            {
                RetrievedChunks = new List<ContextChunk>(),
                CombinedContext = atomContent,
                RelevanceScore = 0.5,
                SourceNoteId = noteId,
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>
                {
                    ["fallback_used"] = true,
                    ["retrieval_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    ["fallback_reason"] = "RAG timeout or error - using atom content only"
                }
            };
        }

        /// <summary>
        /// Create an emergency fallback question when all other methods fail
        /// </summary>
        private Level3QuestionData CreateEmergencyFallbackQuestion(string atomId, string atomContent, Level3QuestionPreferences preferences)
        {
            var questionType = preferences.PreferredQuestionTypes?.FirstOrDefault() ?? "scenario";

            return new Level3QuestionData
            {
                AtomId = atomId,
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = questionType,
                Scenario = $"You are working on a project that requires applying the concept: {atomContent}",
                Task = "Analyze this concept and explain how you would apply it in a real-world situation. Provide a detailed explanation of your approach.",
                Constraints = new List<string>
                {
                    "Consider practical limitations",
                    "Ensure your solution is feasible",
                    "Address potential challenges"
                },
                ExpectedOutput = "A comprehensive analysis and application strategy (minimum 150 words)",
                EvaluationCriteria = new List<EvaluationCriterion>
                {
                    new EvaluationCriterion
                    {
                        Name = "Understanding of the concept",
                        Description = "Demonstrates clear understanding of the core concept",
                        Weight = 0.25,
                        MaxScore = 4,
                        Required = true
                    },
                    new EvaluationCriterion
                    {
                        Name = "Practical application approach",
                        Description = "Shows how to apply the concept in practice",
                        Weight = 0.25,
                        MaxScore = 4,
                        Required = true
                    },
                    new EvaluationCriterion
                    {
                        Name = "Consideration of real-world constraints",
                        Description = "Acknowledges practical limitations and challenges",
                        Weight = 0.25,
                        MaxScore = 4,
                        Required = false
                    },
                    new EvaluationCriterion
                    {
                        Name = "Clarity of explanation",
                        Description = "Presents ideas clearly and coherently",
                        Weight = 0.25,
                        MaxScore = 4,
                        Required = false
                    }
                },
                DifficultyLevel = preferences.DifficultyLevel ?? "intermediate",
                EstimatedTimeMinutes = 15,
                Hints = new List<string>
                {
                    "Think about real-world applications",
                    "Consider different scenarios where this concept applies",
                    "Include specific examples if possible"
                },
                SampleAnswerOutline = "1. Concept explanation 2. Real-world application 3. Implementation approach 4. Potential challenges",
                UsedContext = CreateFallbackContext(atomContent, ""),
                Metadata = new Dictionary<string, object>
                {
                    ["generation_method"] = "emergency_fallback",
                    ["fallback_reason"] = "All generation methods failed",
                    ["generation_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                }
            };
        }

        /// <summary>
        /// Call the dedicated Level3QuestionGenerationFunction Lambda to generate questions
        /// This follows the same pattern as Level 1 and Level 2 services
        /// </summary>
        private async Task<Level3QuestionData> CallLevel3QuestionGenerationLambdaAsync(
            string atomContent,
            RAGContextResult ragContext,
            Level3QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3QuestionGen] Calling Level3QuestionGenerationFunction Lambda with {ragContext.RetrievedChunks.Count} context chunks");

            try
            {
                // Prepare request payload matching the Python Lambda function's expected format
                var requestPayload = new
                {
                    atom_content = atomContent,
                    context = ragContext.CombinedContext,
                    question_type = SelectQuestionType(preferences),
                    difficulty_level = preferences.DifficultyLevel ?? "intermediate",
                    industry_focus = preferences.IndustryFocus ?? "general",
                    include_real_world = preferences.IncludeRealWorldContext,
                    multi_step = preferences.RequireMultiStepSolution
                };

                var jsonPayload = JsonHelper.Serialize(requestPayload);
                var httpContent = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"[Level3QuestionGen] API URL: {_level3QuestionGenerationApiUrl}");
                context.Logger.LogInformation($"[Level3QuestionGen] Request payload: {jsonPayload}");

                // Call Python Lambda function (following Level 1 pattern)
                var response = await _httpClient.PostAsync(_level3QuestionGenerationApiUrl, httpContent);
                var responseContent = await response.Content.ReadAsStringAsync();

                context.Logger.LogInformation($"[Level3QuestionGen] Response status: {response.StatusCode}");
                context.Logger.LogInformation($"[Level3QuestionGen] Response content: {responseContent}");

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[Level3QuestionGen] Python API error: {response.StatusCode} - {responseContent}");
                    throw new HttpRequestException($"Level3QuestionGenerationFunction returned error: {response.StatusCode} - {responseContent}");
                }

                // Parse response from Python Lambda using JsonHelper
                var pythonResult = JsonHelper.Deserialize<JsonElement>(responseContent);

                // Convert Python response to Level3QuestionData format
                return ConvertPythonResponseToLevel3Question(pythonResult, ragContext, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3QuestionGen] Error calling Python API: {ex.Message}");
                context.Logger.LogError($"[Level3QuestionGen] Full exception: {ex}");
                throw;
            }
        }



        private string SelectQuestionType(Level3QuestionPreferences preferences)
        {
            var availableTypes = preferences.PreferredQuestionTypes
                .Where(t => !preferences.DisabledQuestionTypes.Contains(t))
                .ToList();

            if (!availableTypes.Any())
            {
                availableTypes = new List<string> { "scenario", "problem_solving", "analysis" };
            }

            // Avoid repeating the same question type
            if (!string.IsNullOrEmpty(preferences.LastQuestionType) && availableTypes.Count > 1)
            {
                availableTypes = availableTypes.Where(t => t != preferences.LastQuestionType).ToList();
            }

            var random = new Random();
            return availableTypes[random.Next(availableTypes.Count)];
        }

        private Level3QuestionData GenerateTemplateBasedQuestion(
            string atomContent,
            RAGContextResult ragContext,
            Level3QuestionPreferences preferences)
        {
            var questionType = SelectQuestionType(preferences);
            var template = GetQuestionTemplate(questionType);

            // Enhance the question with RAG context if available
            var enhancedScenario = template.Scenario.Replace("{atom_content}", atomContent);
            var enhancedTask = template.Task.Replace("{atom_content}", atomContent);

            // If we have good RAG context, incorporate it into the question
            if (ragContext.RetrievedChunks.Any() && ragContext.RelevanceScore > 0.3)
            {
                var contextSummary = CreateContextSummary(ragContext);
                enhancedScenario += $" Based on the following context: {contextSummary}";
                enhancedTask += " Make sure to reference the provided context in your solution.";
            }
            else if (!string.IsNullOrEmpty(ragContext.CombinedContext))
            {
                // Even if chunks are empty, we might have some context
                var shortContext = ragContext.CombinedContext.Length > 200
                    ? ragContext.CombinedContext.Substring(0, 200) + "..."
                    : ragContext.CombinedContext;
                enhancedScenario += $" Consider this background information: {shortContext}";
            }

            return new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = questionType,
                Scenario = enhancedScenario,
                Task = enhancedTask,
                Constraints = template.Constraints.Select(c => c.Replace("{atom_content}", atomContent)).ToList(),
                ExpectedOutput = template.ExpectedOutput.Replace("{atom_content}", atomContent),
                EvaluationCriteria = CreateDefaultEvaluationCriteria(questionType),
                DifficultyLevel = preferences.DifficultyLevel,
                EstimatedTimeMinutes = GetEstimatedTime(questionType, preferences.DifficultyLevel),
                Hints = template.Hints.Select(h => h.Replace("{atom_content}", atomContent)).ToList(),
                SampleAnswerOutline = template.SampleAnswerOutline.Replace("{atom_content}", atomContent),
                UsedContext = ragContext,
                Metadata = new Dictionary<string, object>
                {
                    ["generation_method"] = "template_based_fallback",
                    ["template_type"] = questionType,
                    ["rag_context_used"] = ragContext.RetrievedChunks.Any(),
                    ["context_relevance_score"] = ragContext.RelevanceScore,
                    ["generation_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                    ["fallback_reason"] = "AI service unavailable or timeout"
                }
            };
        }

        private string CreateContextSummary(RAGContextResult ragContext)
        {
            if (!ragContext.RetrievedChunks.Any())
                return string.Empty;

            // Take the most relevant chunks and create a summary
            var topChunks = ragContext.RetrievedChunks
                .OrderByDescending(c => c.RelevanceScore)
                .Take(2)
                .ToList();

            var summary = string.Join(" ", topChunks.Select(c =>
                c.Content.Length > 150 ? c.Content.Substring(0, 150) + "..." : c.Content));

            return summary.Length > 300 ? summary.Substring(0, 300) + "..." : summary;
        }

        private QuestionTemplate GetQuestionTemplate(string questionType)
        {
            return questionType.ToLower() switch
            {
                "scenario" => new QuestionTemplate
                {
                    Scenario = "You are working as a consultant for a technology company. A client approaches you with a challenge related to {atom_content}.",
                    Task = "Analyze the situation and provide a comprehensive solution that demonstrates your understanding of {atom_content}.",
                    Constraints = new List<string>
                    {
                        "Consider budget limitations",
                        "Ensure scalability",
                        "Address potential risks"
                    },
                    ExpectedOutput = "A detailed analysis and solution proposal (minimum 150 words)",
                    Hints = new List<string>
                    {
                        "Think about real-world applications",
                        "Consider multiple stakeholders",
                        "Include implementation steps"
                    },
                    SampleAnswerOutline = "1. Problem analysis 2. Solution approach 3. Implementation plan 4. Risk assessment"
                },
                "problem_solving" => new QuestionTemplate
                {
                    Scenario = "A team is facing a complex problem that requires applying {atom_content} principles.",
                    Task = "Design a step-by-step solution to address this problem effectively.",
                    Constraints = new List<string>
                    {
                        "Limited time and resources",
                        "Must be practical and implementable",
                        "Consider team capabilities"
                    },
                    ExpectedOutput = "A structured problem-solving approach with clear steps",
                    Hints = new List<string>
                    {
                        "Break down the problem into smaller parts",
                        "Consider alternative approaches",
                        "Think about validation methods"
                    },
                    SampleAnswerOutline = "1. Problem definition 2. Root cause analysis 3. Solution options 4. Implementation strategy"
                },
                "design" => new QuestionTemplate
                {
                    Scenario = "You need to design a system or process that incorporates {atom_content}.",
                    Task = "Create a comprehensive design that addresses the requirements and constraints.",
                    Constraints = new List<string>
                    {
                        "Must be user-friendly",
                        "Consider maintenance requirements",
                        "Ensure reliability and performance"
                    },
                    ExpectedOutput = "A detailed design document with rationale",
                    Hints = new List<string>
                    {
                        "Consider user needs and requirements",
                        "Think about system architecture",
                        "Include design trade-offs"
                    },
                    SampleAnswerOutline = "1. Requirements analysis 2. Design approach 3. Architecture overview 4. Implementation considerations"
                },
                "analysis" => new QuestionTemplate
                {
                    Scenario = "You are asked to analyze a situation involving {atom_content} and provide insights.",
                    Task = "Conduct a thorough analysis and present your findings with recommendations.",
                    Constraints = new List<string>
                    {
                        "Use data-driven approach",
                        "Consider multiple perspectives",
                        "Provide actionable insights"
                    },
                    ExpectedOutput = "A comprehensive analysis report with recommendations",
                    Hints = new List<string>
                    {
                        "Gather relevant information",
                        "Apply analytical frameworks",
                        "Consider implications and consequences"
                    },
                    SampleAnswerOutline = "1. Situation overview 2. Analysis methodology 3. Key findings 4. Recommendations"
                },
                _ => new QuestionTemplate
                {
                    Scenario = "Apply your knowledge of {atom_content} to solve a real-world challenge.",
                    Task = "Demonstrate your understanding through practical application.",
                    Constraints = new List<string> { "Be specific and practical" },
                    ExpectedOutput = "A detailed response showing application of the concept",
                    Hints = new List<string> { "Think about practical examples" },
                    SampleAnswerOutline = "1. Concept explanation 2. Application approach 3. Expected outcomes"
                }
            };
        }

        private List<EvaluationCriterion> CreateDefaultEvaluationCriteria(string questionType)
        {
            var baseCriteria = new List<EvaluationCriterion>
            {
                new EvaluationCriterion
                {
                    Name = "Conceptual Understanding",
                    Description = "Demonstrates clear understanding of the core concept",
                    Weight = 0.25,
                    MaxScore = 4,
                    RubricLevels = new Dictionary<int, string>
                    {
                        [4] = "Demonstrates deep, nuanced understanding with accurate use of terminology",
                        [3] = "Shows good understanding with minor gaps or imprecision",
                        [2] = "Basic understanding with some misconceptions",
                        [1] = "Limited understanding with significant errors"
                    },
                    Required = true
                },
                new EvaluationCriterion
                {
                    Name = "Practical Application",
                    Description = "Effectively applies the concept to the given scenario",
                    Weight = 0.30,
                    MaxScore = 4,
                    RubricLevels = new Dictionary<int, string>
                    {
                        [4] = "Excellent application with creative and effective solutions",
                        [3] = "Good application with practical solutions",
                        [2] = "Basic application with some practical elements",
                        [1] = "Poor application with limited practical value"
                    },
                    Required = true
                }
            };

            // Add question-type specific criteria
            switch (questionType.ToLower())
            {
                case "problem_solving":
                    baseCriteria.Add(new EvaluationCriterion
                    {
                        Name = "Problem Analysis",
                        Description = "Identifies and analyzes the problem systematically",
                        Weight = 0.20,
                        MaxScore = 4,
                        Required = false
                    });
                    break;
                case "design":
                    baseCriteria.Add(new EvaluationCriterion
                    {
                        Name = "Design Quality",
                        Description = "Creates well-structured and feasible design",
                        Weight = 0.25,
                        MaxScore = 4,
                        Required = false
                    });
                    break;
            }

            return baseCriteria;
        }

        private int GetEstimatedTime(string questionType, string difficultyLevel)
        {
            var baseTime = questionType.ToLower() switch
            {
                "scenario" => 15,
                "problem_solving" => 20,
                "design" => 25,
                "analysis" => 18,
                _ => 15
            };

            var difficultyMultiplier = difficultyLevel.ToLower() switch
            {
                "beginner" => 0.8,
                "intermediate" => 1.0,
                "advanced" => 1.3,
                _ => 1.0
            };

            return (int)(baseTime * difficultyMultiplier);
        }

        private LevelQuestionData ConvertToLevelQuestionData(Level3QuestionData level3Question)
        {
            return new LevelQuestionData
            {
                Level = 3,
                AtomId = level3Question.AtomId,
                Question = $"{level3Question.Scenario}\n\n{level3Question.Task}",
                QuestionType = level3Question.QuestionType,
                Guidance = level3Question.ExpectedOutput,
                Hint = level3Question.Hints.FirstOrDefault() ?? "",
                ShowHint = false,
                AttemptNumber = 1,
                MaxAttempts = 2 // Level 3 allows fewer attempts due to complexity
            };
        }






        // Helper methods for JsonElement property access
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

        private static string? GetArrayProperty(JsonElement element, string propertyName)
        {
            if (element.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.Array)
            {
                return property.GetRawText();
            }
            return null;
        }
    }

    // Supporting classes
    public class QuestionTemplate
    {
        public string Scenario { get; set; }
        public string Task { get; set; }
        public List<string> Constraints { get; set; } = new();
        public string ExpectedOutput { get; set; }
        public List<string> Hints { get; set; } = new();
        public string SampleAnswerOutline { get; set; }
    }

    public class AIQuestionGenerationResponse
    {
        public string QuestionType { get; set; }
        public string Scenario { get; set; }
        public string Task { get; set; }
        public List<string> Constraints { get; set; } = new();
        public string ExpectedOutput { get; set; }
        public List<EvaluationCriterion> EvaluationCriteria { get; set; } = new();
        public string DifficultyLevel { get; set; }
        public int EstimatedTimeMinutes { get; set; }
        public List<string> Hints { get; set; } = new();
        public string SampleAnswerOutline { get; set; }
    }
}

public static class Level3DemoAnswerGenerator
{
    /// <summary>
    /// Generates demo answers for testing Level 3 questions without manual writing
    /// </summary>
    public static void GenerateDemoAnswers(Level3QuestionData question, string atomContent, ILambdaContext context)
    {
        try
        {
            context.Logger.LogInformation($"[Level3Demo] ========================================");
            context.Logger.LogInformation($"[Level3Demo] DEMO ANSWERS FOR TESTING");
            context.Logger.LogInformation($"[Level3Demo] Question: {question.Scenario}");
            context.Logger.LogInformation($"[Level3Demo] Task: {question.Task}");
            context.Logger.LogInformation($"[Level3Demo] ========================================");

            // Generate weak answer
            var weakAnswer = GenerateWeakAnswer(question, atomContent);
            context.Logger.LogInformation($"[Level3Demo] 🔴 WEAK ANSWER (Score: 1-2/4):");
            context.Logger.LogInformation($"[Level3Demo] {weakAnswer}");
            context.Logger.LogInformation($"[Level3Demo] ----------------------------------------");

            // Generate average answer
            var averageAnswer = GenerateAverageAnswer(question, atomContent);
            context.Logger.LogInformation($"[Level3Demo] 🟡 AVERAGE ANSWER (Score: 2-3/4):");
            context.Logger.LogInformation($"[Level3Demo] {averageAnswer}");
            context.Logger.LogInformation($"[Level3Demo] ----------------------------------------");

            // Generate good answer
            var goodAnswer = GenerateGoodAnswer(question, atomContent);
            context.Logger.LogInformation($"[Level3Demo] 🟢 GOOD ANSWER (Score: 3-4/4):");
            context.Logger.LogInformation($"[Level3Demo] {goodAnswer}");
            context.Logger.LogInformation($"[Level3Demo] ========================================");
        }
        catch (Exception ex)
        {
            context.Logger.LogWarning($"[Level3Demo] Error generating demo answers: {ex.Message}");
        }
    }

    private static string GenerateWeakAnswer(Level3QuestionData question, string atomContent)
    {
        // Extract key concept from atom content
        var concept = ExtractKeyConcept(atomContent);

        return $"I think {concept} could be useful here. The main thing is to implement it properly. " +
               $"You need to consider the requirements and make sure it works. " +
               $"There might be some challenges but they can probably be solved. " +
               $"Overall, {concept} seems like a good approach for this situation.";
    }

    private static string GenerateAverageAnswer(Level3QuestionData question, string atomContent)
    {
        var concept = ExtractKeyConcept(atomContent);

        return $"To address this challenge, I would implement {concept} as the core solution. " +
               $"First, I would analyze the current situation and identify the key requirements. " +
               $"{concept} provides several benefits including security and reliability. " +
               $"The implementation would involve setting up the necessary infrastructure and " +
               $"ensuring proper configuration. I would also consider potential risks such as " +
               $"performance issues and security vulnerabilities. The solution should be tested " +
               $"thoroughly before deployment to ensure it meets all requirements.";
    }

    private static string GenerateGoodAnswer(Level3QuestionData question, string atomContent)
    {
        var concept = ExtractKeyConcept(atomContent);

        return $"To solve this challenge, I would implement a comprehensive {concept}-based solution with the following approach:\n\n" +
               $"**Analysis:** The core issue requires {concept} because it provides secure, stateless authentication " +
               $"that scales well with distributed systems. This addresses the specific constraints mentioned.\n\n" +
               $"**Implementation Strategy:**\n" +
               $"1. Set up {concept} generation with proper secret management and rotation policies\n" +
               $"2. Implement token validation middleware with appropriate error handling\n" +
               $"3. Configure expiration times based on security requirements vs user experience\n" +
               $"4. Add refresh token mechanism for seamless user sessions\n\n" +
               $"**Risk Mitigation:**\n" +
               $"- Secret key security through environment variables and key rotation\n" +
               $"- Rate limiting to prevent brute force attacks\n" +
               $"- Proper error handling to avoid information leakage\n" +
               $"- Monitoring and logging for security audit trails\n\n" +
               $"**Expected Outcomes:** This solution provides scalable authentication, maintains security best practices, " +
               $"and can be easily integrated with existing systems while meeting all specified constraints.";
    }

    private static string ExtractKeyConcept(string atomContent)
    {
        // Simple extraction of key concept from atom content
        if (atomContent.Contains("JWT") || atomContent.Contains("JSON Web Token"))
            return "JWT (JSON Web Tokens)";
        if (atomContent.Contains("API"))
            return "API authentication";
        if (atomContent.Contains("database") || atomContent.Contains("Database"))
            return "database management";
        if (atomContent.Contains("security") || atomContent.Contains("Security"))
            return "security protocols";
        if (atomContent.Contains("algorithm") || atomContent.Contains("Algorithm"))
            return "algorithmic solutions";

        // Default fallback
        return "the core concept";
    }

}
