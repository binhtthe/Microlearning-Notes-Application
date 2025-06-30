using Common.Responses;
using Common.Models;
using Amazon.Lambda.Core;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;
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
                ?? "https://your-level3-question-api.amazonaws.com/generate";
        }

        public async Task<Level3QuestionData> GenerateLevel3QuestionAsync(
            string atomId,
            string atomContent,
            string noteId,
            Level3QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3QuestionGen] Generating Level 3 question for atom: {atomId}");

            try
            {
                // Step 1: Retrieve relevant context using RAG
                var ragContext = await RetrieveContextAsync(atomContent, noteId, "user", context);

                // Step 2: Generate question based on context and preferences
                var question = await GenerateQuestionFromContextAsync(atomContent, ragContext, preferences, context);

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
                
                // Return fallback question
                return CreateFallbackQuestion(atomId, atomContent, preferences);
            }
        }

        public async Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3QuestionGen] Retrieving RAG context for atom content");

            var options = new RAGRetrievalOptions
            {
                MaxChunks = 5,
                MaxContextLength = 1500,
                MinRelevanceScore = 0.3,
                QueryTypes = new List<string> { "application", "examples", "scenarios", "problems" },
                IncludeRelatedAtoms = true,
                UseHybridSearch = true,
                ReRankResults = true
            };

            return await _ragContextService.RetrieveContextAsync(atomContent, noteId, userId, options, context);
        }

        public async Task<Level3QuestionData> GenerateQuestionFromContextAsync(
            string atomContent,
            RAGContextResult ragContext,
            Level3QuestionPreferences preferences,
            ILambdaContext lambdaContext)
        {
            lambdaContext.Logger.LogInformation($"[Level3QuestionGen] Generating question from context with {ragContext.RetrievedChunks.Count} chunks, relevance score: {ragContext.RelevanceScore}");

            try
            {
                // Call external AI service for question generation
                lambdaContext.Logger.LogInformation($"[Level3QuestionGen] Attempting AI service call for enhanced question generation");

                var aiQuestion = await CallLevel3QuestionGenerationApiAsync(
                    atomContent,
                    ragContext.CombinedContext,
                    preferences,
                    lambdaContext);

                // Set the RAG context on the AI-generated question
                aiQuestion.UsedContext = ragContext;

                lambdaContext.Logger.LogInformation($"[Level3QuestionGen] Successfully generated AI-powered question");
                return aiQuestion;
            }
            catch (Exception ex)
            {
                lambdaContext.Logger.LogWarning($"[Level3QuestionGen] AI service failed ({ex.Message}), falling back to template-based generation");

                // Generate fallback question using enhanced templates
                var fallbackQuestion = GenerateTemplateBasedQuestion(atomContent, ragContext, preferences);

                lambdaContext.Logger.LogInformation($"[Level3QuestionGen] Successfully generated fallback question using template: {fallbackQuestion.QuestionType}");

                return fallbackQuestion;
            }
        }

        private async Task<Level3QuestionData> CallLevel3QuestionGenerationApiAsync(
            string atomContent,
            string retrievedContext,
            Level3QuestionPreferences preferences,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3QuestionGen] Calling external AI service for question generation");

            try
            {
                var requestPayload = new
                {
                    atom_content = atomContent,
                    context = retrievedContext,
                    question_type = SelectQuestionType(preferences),
                    difficulty_level = preferences.DifficultyLevel,
                    industry_focus = preferences.IndustryFocus,
                    include_real_world = preferences.IncludeRealWorldContext,
                    multi_step = preferences.RequireMultiStepSolution,
                    max_context_length = preferences.MaxContextLength
                };

                var jsonContent = JsonSerializer.Serialize(requestPayload);
                var httpContent = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                // Set a timeout for the HTTP request (10 seconds)
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(10));

                var response = await _httpClient.PostAsync(_level3QuestionGenerationApiUrl, httpContent, cts.Token);

                if (response.IsSuccessStatusCode)
                {
                    var responseContent = await response.Content.ReadAsStringAsync();
                    var aiResponse = JsonSerializer.Deserialize<AIQuestionGenerationResponse>(responseContent);

                    context.Logger.LogInformation($"[Level3QuestionGen] Successfully received AI-generated question");
                    return ConvertAIResponseToQuestion(aiResponse);
                }
                else
                {
                    context.Logger.LogWarning($"[Level3QuestionGen] AI service returned status code: {response.StatusCode}");
                    throw new Exception($"AI service returned status code: {response.StatusCode}");
                }
            }
            catch (TaskCanceledException ex) when (ex.InnerException is TimeoutException || ex.CancellationToken.IsCancellationRequested)
            {
                context.Logger.LogWarning($"[Level3QuestionGen] AI service call timed out after 10 seconds");
                throw new Exception("AI service call timed out");
            }
            catch (HttpRequestException ex)
            {
                context.Logger.LogWarning($"[Level3QuestionGen] HTTP request failed: {ex.Message}");
                throw new Exception($"HTTP request failed: {ex.Message}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3QuestionGen] Unexpected error calling AI service: {ex.Message}");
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

        private Level3QuestionData ConvertAIResponseToQuestion(AIQuestionGenerationResponse aiResponse)
        {
            return new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                QuestionType = aiResponse.QuestionType,
                Scenario = aiResponse.Scenario,
                Task = aiResponse.Task,
                Constraints = aiResponse.Constraints ?? new List<string>(),
                ExpectedOutput = aiResponse.ExpectedOutput,
                EvaluationCriteria = aiResponse.EvaluationCriteria ?? new List<EvaluationCriterion>(),
                DifficultyLevel = aiResponse.DifficultyLevel,
                EstimatedTimeMinutes = aiResponse.EstimatedTimeMinutes,
                Hints = aiResponse.Hints ?? new List<string>(),
                SampleAnswerOutline = aiResponse.SampleAnswerOutline,
                Metadata = new Dictionary<string, object>
                {
                    ["generation_method"] = "ai_powered",
                    ["generation_timestamp"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")
                }
            };
        }

        private Level3QuestionData CreateFallbackQuestion(string atomId, string atomContent, Level3QuestionPreferences preferences)
        {
            return new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = atomId,
                QuestionType = "scenario",
                Scenario = "You are working on a project where you need to apply this concept in practice.",
                Task = $"How would you apply the concept of '{atomContent}' in a real-world scenario? Provide a detailed example with implementation steps.",
                ExpectedOutput = "A comprehensive response that demonstrates practical understanding with specific examples and implementation details.",
                DifficultyLevel = "intermediate",
                EstimatedTimeMinutes = 15,
                Hints = new List<string> { "Think about specific use cases and implementation details", "Consider both benefits and challenges" },
                SampleAnswerOutline = "1. Identify the scenario, 2. Explain the application, 3. Provide implementation steps, 4. Discuss potential challenges"
            };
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
