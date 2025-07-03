using Amazon.DynamoDBv2;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda;
using ReviewSystemFunction.Handlers;
using ReviewSystemFunction.Handlers.Level1;
using ReviewSystemFunction.Handlers.Level2;
using ReviewSystemFunction.Handlers.Level3;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Services.Level1;
using ReviewSystemFunction.Services.Level2;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Text;
using System.Net.Http;
using Common.Responses; // For ApiResponse
using Common.Helpers;
using Common.Repositories;
using Common.Requests; // For request types
using Newtonsoft.Json;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace ReviewSystemFunction
{




    public class Function
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IThreeLevelReviewService _threeLevelReviewService;
        private readonly ILevel1ReviewSessionService _level1ReviewSessionService;
        private readonly ILevel1EvaluationService _level1EvaluationService;
        private readonly ILevel1QuestionGenerationService _level1QuestionGenerationService;
        private readonly ILevel2ReviewSessionService _level2ReviewSessionService;
        private readonly ILevel2EvaluationService _level2EvaluationService;
        private readonly ILevel2QuestionGenerationService _level2QuestionGenerationService;
        private readonly ILevel3ReviewSessionService _level3ReviewSessionService;
        private readonly ILevel3EvaluationService _level3EvaluationService;
        private readonly ILevel3QuestionGenerationService _level3QuestionGenerationService;
        private readonly IRAGContextService _ragContextService;
        private readonly GetDueReviewsHandler _getDueReviewsHandler;
        private readonly Level1ReviewSessionHandler _level1ReviewSessionHandler;
        private readonly Level2ReviewSessionHandler _level2ReviewSessionHandler;
        private readonly Level3ReviewSessionHandler _level3ReviewSessionHandler;

        // New unified services
        private readonly IAtomLevelProgressionService _atomLevelProgressionService;
        private readonly IUnifiedReviewOrchestrationService _unifiedReviewOrchestrationService;

        /// <summary>
        /// Constructor that initializes the dependency chain:
        /// DynamoDBClient -> Services -> Handlers
        ///
        /// REFACTORING NOTE: We're transitioning to Level-specific services.
        /// Level 1 and Level 2 now have dedicated services for better maintainability.
        /// Level 3 services will be added when needed.
        /// </summary>
        public Function()
        {
            // Initialize the DynamoDB client
            _dynamoDbClient = new AmazonDynamoDBClient();

            // Initialize the new priority-based services
            var priorityCalculationService = new PriorityCalculationService();
            var reviewQuotaService = new ReviewQuotaService();

            // Initialize the Services with new priority-based logic
            _threeLevelReviewService = new ThreeLevelReviewService(_dynamoDbClient, priorityCalculationService, reviewQuotaService);
            var threeLevelSuperMemoService = new ThreeLevelSuperMemoService(); // Used by Level1/Level2 services for spaced repetition

            // Initialize repositories
            var atomRepository = new AtomRepository(_dynamoDbClient);
            var noteRepository = new NoteRepository(_dynamoDbClient);
            var reviewSessionRepository = new ReviewSessionRepository(_dynamoDbClient);

            // Initialize Level 1 specific services
            _level1EvaluationService = new Level1EvaluationService();
            _level1QuestionGenerationService = new Level1OpenAIQuestionGenerationService(); // Use OpenAI service instead of fallback
            _level1ReviewSessionService = new Level1ReviewSessionService(_dynamoDbClient, _level1EvaluationService, _level1QuestionGenerationService, _threeLevelReviewService);

            // Initialize Level 2 specific services
            _level2EvaluationService = new Level2OpenAIEvaluationService();
            _level2QuestionGenerationService = new Level2QuestionGenerationService();
            _level2ReviewSessionService = new Level2ReviewSessionService(_dynamoDbClient, _level2EvaluationService, _level2QuestionGenerationService, atomRepository, reviewSessionRepository);

            // Initialize Level 3 specific services
            _ragContextService = new RAGContextService(noteRepository, atomRepository);
            _level3EvaluationService = new Level3EvaluationService();
            _level3QuestionGenerationService = new Level3QuestionGenerationService(_ragContextService);
            _level3ReviewSessionService = new Level3ReviewSessionService(_dynamoDbClient, _level3QuestionGenerationService, _level3EvaluationService, _ragContextService);

            // Initialize the Handlers with their dependencies FIRST (before unified services that depend on them)
            _getDueReviewsHandler = new GetDueReviewsHandler(_threeLevelReviewService);
            _level1ReviewSessionHandler = new Level1ReviewSessionHandler(_level1ReviewSessionService, _level1QuestionGenerationService, atomRepository, reviewSessionRepository, _dynamoDbClient);
            _level2ReviewSessionHandler = new Level2ReviewSessionHandler(_level2ReviewSessionService, _level2QuestionGenerationService, _level2EvaluationService, atomRepository, reviewSessionRepository, _dynamoDbClient);
            _level3ReviewSessionHandler = new Level3ReviewSessionHandler(_level3ReviewSessionService);

            // Initialize new unified services AFTER handlers are initialized
            _atomLevelProgressionService = new AtomLevelProgressionService(atomRepository);
            _unifiedReviewOrchestrationService = new UnifiedReviewOrchestrationService(
                _atomLevelProgressionService,
                _level1ReviewSessionService,
                _level2ReviewSessionService,
                _level3ReviewSessionService,
                _level1ReviewSessionHandler,
                atomRepository,
                _dynamoDbClient
            );
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"Processing {method} {path}");

                // Debug logging for Level 3 routing
                if (method == "POST" && path.Contains("/reviews/level3/sessions/") && path.Contains("/questions"))
                {
                    context.Logger.LogInformation($"[DEBUG] Level 3 session question pattern matched for path: {path}");
                }

                // Route based on HTTP method and path
                return method switch
                {
                    // Individual endpoints
                    "GET" when path == "/reviews/due" => await _getDueReviewsHandler.HandleAsync(request, context),

                    // Level 1 specific review session endpoints
                    "POST" when path == "/reviews/level1/sessions" => await HandleStartLevel1Session(request, context),
                    "GET" when path.StartsWith("/reviews/level1/sessions/") => await HandleGetLevel1Session(path, context),
                    "POST" when path.Contains("/reviews/level1/sessions/") && path.Contains("/questions") && !path.Contains("/regenerate") =>
                        await HandleGenerateLevel1Question(path, request, context),
                    "POST" when path.Contains("/reviews/level1/sessions/") && path.Contains("/responses") =>
                        await HandleSubmitLevel1Response(path, request, context),
                    "POST" when path.Contains("/reviews/level1/sessions/") && path.Contains("/questions/regenerate") =>
                        await HandleRegenerateLevel1Question(path, request, context),
                    "POST" when path.Contains("/reviews/level1/sessions/") && path.Contains("/continue-choice") =>
                        await HandleLevel1ContinueChoice(path, request, context),
                    "POST" when path.Contains("/reviews/level1/sessions/") && path.Contains("/end") =>
                        await HandleEndLevel1Session(path, context),

                    // Level 2 specific review session endpoints
                    "POST" when path == "/reviews/level2/sessions" => await HandleStartLevel2Session(request, context),
                    "GET" when path.StartsWith("/reviews/level2/sessions/") => await HandleGetLevel2Session(path, context),
                    "POST" when path.Contains("/reviews/level2/sessions/") && path.Contains("/responses") =>
                        await HandleSubmitLevel2Response(path, request, context),
                    "POST" when path.Contains("/reviews/level2/sessions/") && path.Contains("/questions/next") =>
                        await HandleGetNextLevel2Question(path, request, context),
                    "POST" when path.Contains("/reviews/level2/sessions/") && path.Contains("/questions/regenerate") =>
                        await HandleRegenerateLevel2Question(path, request, context),
                    "GET" when path.Contains("/reviews/level2/sessions/") && path.Contains("/analytics") =>
                        await HandleGetLevel2Analytics(path, request, context),
                    "PUT" when path.Contains("/reviews/level2/sessions/") && path.Contains("/end") =>
                        await HandleEndLevel2Session(path, context),

                    // Level 3 specific review session endpoints
                    "POST" when path == "/reviews/level3/sessions" => await HandleStartLevel3Session(request, context),
                    "GET" when path.StartsWith("/reviews/level3/sessions/") => await HandleGetLevel3Session(path, context),
                    "POST" when path.Contains("/reviews/level3/sessions/") && path.Contains("/responses") =>
                        await HandleSubmitLevel3Response(path, request, context),
                    "POST" when path.Contains("/reviews/level3/sessions/") && path.Contains("/questions") =>
                        await HandleGetLevel3Question(path, request, context),
                    "PUT" when path.Contains("/reviews/level3/sessions/") && path.Contains("/end") =>
                        await HandleEndLevel3Session(path, context),

                    // Level 3 Python function endpoints
                    "POST" when path == "/level3/evaluate" => await HandleLevel3Evaluate(request, context),

                    // Level 3 direct endpoints (for frontend compatibility)
                    "POST" when path == "/reviews/level3/questions" => await HandleGetLevel3Question(path, request, context),
                    "POST" when path == "/reviews/level3/responses" => await HandleSubmitLevel3Response(path, request, context),

                    // Unified review orchestration endpoints
                    "GET" when path.StartsWith("/reviews/unified/atoms/") && path.EndsWith("/progression") =>
                        await HandleGetAtomProgression(path, context),
                    "GET" when path.StartsWith("/reviews/unified/sessions/") && path.Contains("/atoms/") && path.EndsWith("/question") =>
                        await HandleGetUnifiedQuestion(path, request, context),
                    "POST" when path.StartsWith("/reviews/unified/sessions/") && path.EndsWith("/responses") =>
                        await HandleSubmitUnifiedResponse(path, request, context),
                    "GET" when path.StartsWith("/reviews/unified/sessions/") && path.Contains("/next-atom") =>
                        await HandleGetNextAtomRecommendation(path, context),
                    "GET" when path.StartsWith("/reviews/unified/atoms/") && path.EndsWith("/ready") =>
                        await HandleIsAtomReady(path, context),
                    "GET" when path.StartsWith("/reviews/unified/users/") && path.EndsWith("/atoms-with-levels") =>
                        await HandleGetAtomsWithLevels(path, context),
                    "POST" when path == "/reviews/unified/sessions" =>
                        await HandleStartUnifiedSession(request, context),
                    "GET" when path.StartsWith("/reviews/unified/sessions/") && !path.Contains("/atoms/") && !path.Contains("/next-atom") =>
                        await HandleGetUnifiedSession(path, context),

                    "OPTIONS" => CreateCorsResponse(),

                    _ => new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Error = "Endpoint not found",
                            Timestamp = DateTime.UtcNow
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Unhandled exception: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new { message = "Internal server error", error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }

        private APIGatewayHttpApiV2ProxyResponse CreateCorsResponse()
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Headers = new Dictionary<string, string>
                {
                    ["Access-Control-Allow-Origin"] = "*",
                    ["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS",
                    ["Access-Control-Allow-Headers"] = "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token"
                },
                Body = ""
            };
        }

        private APIGatewayHttpApiV2ProxyResponse CreateNotFoundResponse()
        {
            return CreateErrorResponse(404, "Endpoint not found");
        }

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*"
                },
                Body = JsonConvert.SerializeObject(new
                {
                    Success = false,
                    Error = message,
                    Timestamp = DateTime.UtcNow
                })
            };
        }

        // Level 1 Handler Methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartLevel1Session(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleStartSessionAsync(request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel1Session(string path, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleGetSessionAsync(path, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGenerateLevel1Question(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleGenerateQuestionAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel1Response(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleSubmitResponseAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateLevel1Question(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleRegenerateQuestionAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleLevel1ContinueChoice(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleContinueChoiceAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndLevel1Session(string path, ILambdaContext context)
        {
            return await _level1ReviewSessionHandler.HandleEndSessionAsync(path, context);
        }

        // Helper methods
        private string ExtractSessionIdFromPath(string path)
        {
            // Extract session ID from paths like "/reviews/level1/sessions/{sessionId}"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (segments.Length >= 4 && segments[0] == "reviews" && segments[1] == "level1" && segments[2] == "sessions")
            {
                return segments[3];
            }
            return null;
        }

        private string ExtractUserIdFromJwt(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Check if JWT claims are available in the request context
                if (request.RequestContext?.Authorizer?.Jwt?.Claims != null)
                {
                    var claims = request.RequestContext.Authorizer.Jwt.Claims;

                    // Try common claim names for user ID
                    if (claims.TryGetValue("sub", out var sub))
                        return sub;
                    if (claims.TryGetValue("user_id", out var userId))
                        return userId;
                    if (claims.TryGetValue("username", out var username))
                        return username;
                }

                // Check Authorization header for manual JWT parsing if needed
                if (request.Headers?.TryGetValue("Authorization", out var authHeader) == true)
                {
                    if (authHeader.StartsWith("Bearer "))
                    {
                        // Could implement JWT parsing here if needed
                        context.Logger.LogInformation("JWT token found in Authorization header");
                    }
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Error extracting user ID from JWT: {ex.Message}");
                return null;
            }
        }

        // Level 2 Handler Methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartLevel2Session(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleStartSessionAsync(request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel2Session(string path, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleGetSessionAsync(path, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel2Response(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleSubmitResponseAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextLevel2Question(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleGetNextQuestionAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateLevel2Question(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleRegenerateQuestionAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel2Analytics(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleGetAnalyticsAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndLevel2Session(string path, ILambdaContext context)
        {
            return await _level2ReviewSessionHandler.HandleEndSessionAsync(path, context);
        }

        // Level 3 Handler Methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartLevel3Session(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.StartLevel3SessionAsync(request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel3Session(string path, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.HandleGetSessionAsync(path, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel3Response(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.SubmitLevel3ResponseAsync(request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel3Question(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.GetLevel3QuestionAsync(path, request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndLevel3Session(string path, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.EndLevel3SessionAsync(new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "PUT",
                        Path = path
                    }
                }
            }, context);
        }

        // Unified Review Orchestration Handler Methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAtomProgression(string path, ILambdaContext context)
        {
            try
            {
                // Extract atomId from path: /reviews/unified/atoms/{atomId}/progression
                var pathParts = path.Split('/');
                var atomId = pathParts[4];

                var progression = await _atomLevelProgressionService.DetermineReviewLevelAsync(atomId, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(progression)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting atom progression: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get atom progression");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetUnifiedQuestion(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract sessionId and atomId from path: /reviews/unified/sessions/{sessionId}/atoms/{atomId}/question
                var pathParts = path.Split('/');
                var sessionId = pathParts[4];
                var atomId = pathParts[6];

                // Extract user ID from JWT token
                var userId = ExtractUserIdFromJwt(request, context);
                context.Logger.LogInformation($"[UnifiedQuestion] Extracted userId: {userId ?? "null"} for session: {sessionId}, atom: {atomId}");

                // Check for question type parameter in query string
                string questionType = null;
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("questionType"))
                {
                    questionType = request.QueryStringParameters["questionType"];
                    context.Logger.LogInformation($"Question type parameter provided: {questionType}");
                }

                UnifiedQuestionResponse questionResponse;
                if (!string.IsNullOrEmpty(questionType))
                {
                    // Use the overloaded method with question type preference
                    questionResponse = await _unifiedReviewOrchestrationService.GetNextQuestionAsync(sessionId, atomId, questionType, context);
                }
                else
                {
                    // Use the method with user ID (will retrieve from session if userId is null)
                    questionResponse = await _unifiedReviewOrchestrationService.GetNextQuestionAsync(sessionId, atomId, context, userId);
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(questionResponse)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting unified question: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get question");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitUnifiedResponse(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract sessionId from path: /reviews/unified/sessions/{sessionId}/responses
                var pathParts = path.Split('/');
                var sessionId = pathParts[4];

                // Parse the API request
                var apiRequest = JsonHelper.Deserialize<SubmitUnifiedResponseRequest>(request.Body);

                // Map to the service request model
                var submissionRequest = new Services.UnifiedSubmissionRequest
                {
                    AtomId = apiRequest.AtomId,
                    ReviewLevel = apiRequest.ReviewLevel,
                    UserAnswer = apiRequest.UserAnswer,
                    ResponseTimeMs = apiRequest.ResponseTimeMs,
                    UsedHint = apiRequest.UsedHint
                };

                var submissionResponse = await _unifiedReviewOrchestrationService.SubmitResponseAsync(sessionId, submissionRequest, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(submissionResponse)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error submitting unified response: {ex.Message}");
                return CreateErrorResponse(500, "Failed to submit response");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextAtomRecommendation(string path, ILambdaContext context)
        {
            try
            {
                // Extract sessionId and currentAtomId from path: /reviews/unified/sessions/{sessionId}/next-atom?currentAtomId={atomId}
                var pathParts = path.Split('/');
                var sessionId = pathParts[4];

                // Extract currentAtomId from query parameters
                var queryString = path.Contains('?') ? path.Split('?')[1] : "";
                var currentAtomId = "";
                if (queryString.Contains("currentAtomId="))
                {
                    currentAtomId = queryString.Split("currentAtomId=")[1].Split('&')[0];
                }

                var recommendation = await _unifiedReviewOrchestrationService.GetNextAtomRecommendationAsync(sessionId, currentAtomId, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(recommendation)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting next atom recommendation: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get next atom recommendation");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleIsAtomReady(string path, ILambdaContext context)
        {
            try
            {
                // Extract atomId from path: /reviews/unified/atoms/{atomId}/ready
                var pathParts = path.Split('/');
                var atomId = pathParts[4];

                var isReady = await _atomLevelProgressionService.IsAtomReadyForReviewAsync(atomId, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(new { isReady })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error checking atom readiness: {ex.Message}");
                return CreateErrorResponse(500, "Failed to check atom readiness");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAtomsWithLevels(string path, ILambdaContext context)
        {
            try
            {
                // Extract userId from path: /reviews/unified/users/{userId}/atoms-with-levels?maxAtoms={count}
                var pathParts = path.Split('/');
                var userId = pathParts[4];

                // Extract maxAtoms from query parameters
                var queryString = path.Contains('?') ? path.Split('?')[1] : "";
                var maxAtoms = 20; // default
                if (queryString.Contains("maxAtoms="))
                {
                    int.TryParse(queryString.Split("maxAtoms=")[1].Split('&')[0], out maxAtoms);
                }

                // Get atoms for review with their appropriate levels
                var reviewData = await _threeLevelReviewService.GetDueReviewsDataAsync(userId, maxAtoms, context);

                var atomsWithLevels = new List<object>();
                foreach (var atom in reviewData.SortedAtoms)
                {
                    var progression = await _atomLevelProgressionService.DetermineReviewLevelAsync(atom.AtomId, context);
                    atomsWithLevels.Add(new
                    {
                        atomId = atom.AtomId,
                        title = atom.Title ?? atom.Content?.Substring(0, Math.Min(50, atom.Content.Length)) + "..." ?? "Untitled Atom",
                        content = atom.Content ?? "",
                        currentReviewLevel = progression.CurrentReviewLevel,
                        progressionStatus = progression.ProgressionStatus.ToString(),
                        canProgress = progression.CanProgress
                    });
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(atomsWithLevels)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting atoms with levels: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get atoms with levels");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetUnifiedSession(string path, ILambdaContext context)
        {
            try
            {
                // Extract sessionId from path: /reviews/unified/sessions/{sessionId}
                var pathParts = path.Split('/');
                if (pathParts.Length < 5)
                {
                    return CreateErrorResponse(400, "Invalid path format");
                }

                var sessionId = pathParts[4];
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                context.Logger.LogInformation($"[UnifiedSession] Getting unified session: {sessionId}");

                // Get the unified session from database
                var session = await GetUnifiedSessionByIdAsync(sessionId, context);
                if (session == null)
                {
                    return CreateErrorResponse(404, $"Unified session {sessionId} not found");
                }

                // Get atoms with their current progression levels for the session
                var atomsWithLevels = await GetAtomsWithProgressionForSession(session.AtomsToReview, context);

                var response = new
                {
                    sessionId = session.SessionId,
                    userId = session.UserId,
                    sessionType = session.SessionType,
                    status = session.Status,
                    createdAt = session.CreatedAt,
                    sessionDate = session.SessionDate,
                    totalAtoms = session.TotalAtoms,
                    currentAtomIndex = session.CurrentAtomIndex,
                    completedAtoms = session.CompletedAtoms,
                    estimatedTimeMinutes = session.EstimatedTimeMinutes,
                    actualTimeMinutes = session.ActualTimeMinutes,
                    atoms = atomsWithLevels,
                    settings = session.Settings,
                    atomProgress = session.AtomProgress
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(response)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting unified session: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartUnifiedSession(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Parse the request body properly
                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                var requestBody = JsonHelper.Deserialize<StartUnifiedSessionRequest>(request.Body);
                if (requestBody == null || string.IsNullOrEmpty(requestBody.UserId))
                {
                    return CreateErrorResponse(400, "UserId is required");
                }

                var userId = requestBody.UserId;
                var maxAtoms = requestBody.MaxAtoms ?? 20;

                context.Logger.LogInformation($"[UnifiedSession] Starting unified session for user: {userId}, maxAtoms: {maxAtoms}");

                // Check if there's already an active unified session for today
                var existingSession = await GetTodaysUnifiedSessionAsync(userId, context);
                if (existingSession != null)
                {
                    context.Logger.LogInformation($"[UnifiedSession] Found existing session for today: {existingSession.SessionId}");

                    // Get atoms with their current progression levels for the existing session
                    var existingAtoms = await GetAtomsWithProgressionForSession(existingSession.AtomsToReview, context);

                    var existingResponse = new
                    {
                        sessionId = existingSession.SessionId,
                        atoms = existingAtoms,
                        totalAtoms = existingAtoms.Count,
                        estimatedTimeMinutes = CalculateEstimatedTimeForUnified(existingAtoms),
                        message = $"Continuing today's unified review session with {existingAtoms.Count} atoms"
                    };

                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Headers = CreateCorsHeaders(),
                        Body = JsonHelper.Serialize(existingResponse)
                    };
                }

                // Create new unified session for today
                context.Logger.LogInformation($"[UnifiedSession] Creating new unified session for today");

                // Get atoms for review with their appropriate levels
                var reviewData = await _threeLevelReviewService.GetDueReviewsDataAsync(userId, maxAtoms, context);

                if (reviewData.SortedAtoms.Count == 0)
                {
                    context.Logger.LogInformation($"[UnifiedSession] No atoms due for review for user: {userId}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Headers = CreateCorsHeaders(),
                        Body = JsonHelper.Serialize(new
                        {
                            sessionId = "",
                            atoms = new List<object>(),
                            totalAtoms = 0,
                            estimatedTimeMinutes = 0,
                            message = "No atoms are due for review today"
                        })
                    };
                }

                var sessionId = Guid.NewGuid().ToString();
                var atomsWithLevels = await GetAtomsWithProgressionForSession(
                    reviewData.SortedAtoms.Select(a => a.AtomId).ToList(), context);

                // Create and save the unified session using proper UnifiedReviewSession model
                var unifiedSession = new Common.Models.UnifiedReviewSession
                {
                    SessionId = sessionId,
                    UserId = userId,
                    SessionType = "unified_mixed_levels",
                    Status = "active",
                    CreatedAt = DateTime.UtcNow,
                    AtomsToReview = reviewData.SortedAtoms.Select(a => a.AtomId).ToList(),
                    TotalAtoms = reviewData.SortedAtoms.Count,
                    CurrentAtomIndex = 0,
                    CompletedAtoms = 0,
                    SessionDate = DateTime.UtcNow.ToString("yyyy-MM-dd"),
                    EstimatedTimeMinutes = CalculateEstimatedTimeForUnified(atomsWithLevels),
                    Settings = new Common.Models.UnifiedSessionSettings
                    {
                        ShowHints = requestBody.ShowHints ?? true,
                        ShuffleOrder = requestBody.ShuffleOrder ?? false,
                        TimeLimitMinutes = requestBody.TimeLimitMinutes,
                        MaxAttemptsPerAtom = 3,
                        AutoProgressOnCorrect = true
                    }
                };

                // Initialize atom progress tracking
                foreach (var atom in atomsWithLevels)
                {
                    dynamic atomData = atom;
                    unifiedSession.AtomProgress[atomData.atomId] = new Common.Models.AtomProgressInfo
                    {
                        AtomId = atomData.atomId,
                        CurrentReviewLevel = atomData.currentReviewLevel,
                        ProgressionStatus = atomData.progressionStatus,
                        LastActivity = DateTime.UtcNow
                    };
                }

                // Save the session to database
                await SaveUnifiedSessionAsync(unifiedSession, context);

                context.Logger.LogInformation($"[UnifiedSession] Created and saved unified session: {sessionId} with {atomsWithLevels.Count} atoms");

                var sessionResponse = new
                {
                    sessionId,
                    atoms = atomsWithLevels,
                    totalAtoms = atomsWithLevels.Count,
                    estimatedTimeMinutes = CalculateEstimatedTimeForUnified(atomsWithLevels),
                    message = $"New unified review session created with {atomsWithLevels.Count} atoms"
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = CreateCorsHeaders(),
                    Body = JsonHelper.Serialize(sessionResponse)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error starting unified session: {ex.Message}");
                return CreateErrorResponse(500, "Failed to start unified session");
            }
        }

        /// <summary>
        /// Creates CORS headers for API responses
        /// </summary>
        private Dictionary<string, string> CreateCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" },
                { "Content-Type", "application/json" }
            };
        }

        /// <summary>
        /// Gets a unified session by session ID
        /// </summary>
        private async Task<Common.Models.UnifiedReviewSession> GetUnifiedSessionByIdAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedSession] Getting unified session by ID: {sessionId}");

                var getRequest = new Amazon.DynamoDBv2.Model.GetItemRequest
                {
                    TableName = "UnifiedReviewSessions",
                    Key = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
                    {
                        { "SessionId", new Amazon.DynamoDBv2.Model.AttributeValue { S = sessionId } }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item == null || response.Item.Count == 0)
                {
                    context.Logger.LogInformation($"[UnifiedSession] Unified session {sessionId} not found");
                    return null;
                }

                context.Logger.LogInformation($"[UnifiedSession] Found unified session: {sessionId}");
                return MapDynamoItemToUnifiedSession(response.Item);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSession] Error getting unified session by ID: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Gets today's unified session for a user (if exists)
        /// </summary>
        private async Task<Common.Models.UnifiedReviewSession> GetTodaysUnifiedSessionAsync(string userId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedSession] Checking for existing unified session for user: {userId}");

                var todayDate = DateTime.UtcNow.ToString("yyyy-MM-dd");

                // Scan DynamoDB for unified sessions created today for this user
                var scanRequest = new Amazon.DynamoDBv2.Model.ScanRequest
                {
                    TableName = "UnifiedReviewSessions",
                    FilterExpression = "UserId = :userId AND SessionDate = :sessionDate AND #status = :status",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        { "#status", "Status" }
                    },
                    ExpressionAttributeValues = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
                    {
                        { ":userId", new Amazon.DynamoDBv2.Model.AttributeValue { S = userId } },
                        { ":sessionDate", new Amazon.DynamoDBv2.Model.AttributeValue { S = todayDate } },
                        { ":status", new Amazon.DynamoDBv2.Model.AttributeValue { S = "active" } }
                    },
                    Limit = 1
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);

                if (response.Items.Count > 0)
                {
                    var item = response.Items[0];
                    context.Logger.LogInformation($"[UnifiedSession] Found existing unified session: {item["SessionId"].S}");
                    return MapDynamoItemToUnifiedSession(item);
                }

                context.Logger.LogInformation($"[UnifiedSession] No existing unified session found for today");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSession] Error checking for existing session: {ex.Message}");
                return null; // Return null if we can't check, will create new session
            }
        }

        /// <summary>
        /// Gets atoms with their progression levels for a session
        /// </summary>
        private async Task<List<object>> GetAtomsWithProgressionForSession(List<string> atomIds, ILambdaContext context)
        {
            var atomsWithLevels = new List<object>();

            foreach (var atomId in atomIds)
            {
                try
                {
                    // Use the Common.Repositories.AtomRepository with DynamoDB client
                    var atomRepository = new Common.Repositories.AtomRepository(_dynamoDbClient);
                    var atom = await atomRepository.GetByIdAsync(atomId);
                    if (atom != null)
                    {
                        var progression = await _atomLevelProgressionService.DetermineReviewLevelAsync(atomId, context);
                        atomsWithLevels.Add(new
                        {
                            atomId = atom.AtomId,
                            title = atom.Title ?? atom.Content?.Substring(0, Math.Min(50, atom.Content.Length)) + "..." ?? "Untitled Atom",
                            content = atom.Content ?? "",
                            currentReviewLevel = progression.CurrentReviewLevel,
                            progressionStatus = progression.ProgressionStatus.ToString()
                        });
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogWarning($"[UnifiedSession] Error getting progression for atom {atomId}: {ex.Message}");
                }
            }

            return atomsWithLevels;
        }

        /// <summary>
        /// Calculates estimated time for atoms based on their review levels
        /// </summary>
        private int CalculateEstimatedTime(List<object> atoms)
        {
            int totalMinutes = 0;
            foreach (dynamic atom in atoms)
            {
                int level = atom.currentReviewLevel;
                switch (level)
                {
                    case 1:
                        totalMinutes += 3; // 3 minutes for Level 1
                        break;
                    case 2:
                        totalMinutes += 5; // 5 minutes for Level 2
                        break;
                    case 3:
                        totalMinutes += 7; // 7 minutes for Level 3
                        break;
                    default:
                        totalMinutes += 3; // Default to Level 1 time
                        break;
                }
            }
            return totalMinutes;
        }

        /// <summary>
        /// Saves a unified session to DynamoDB
        /// </summary>
        private async Task SaveUnifiedSessionAsync(Common.Models.UnifiedReviewSession session, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedSession] Saving unified session to database: {session.SessionId}");

                var item = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
                {
                    { "SessionId", new Amazon.DynamoDBv2.Model.AttributeValue { S = session.SessionId } },
                    { "UserId", new Amazon.DynamoDBv2.Model.AttributeValue { S = session.UserId } },
                    { "SessionType", new Amazon.DynamoDBv2.Model.AttributeValue { S = session.SessionType } },
                    { "Status", new Amazon.DynamoDBv2.Model.AttributeValue { S = session.Status } },
                    { "CreatedAt", new Amazon.DynamoDBv2.Model.AttributeValue { S = session.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") } },
                    { "SessionDate", new Amazon.DynamoDBv2.Model.AttributeValue { S = session.SessionDate } },
                    { "TotalAtoms", new Amazon.DynamoDBv2.Model.AttributeValue { N = session.TotalAtoms.ToString() } },
                    { "CurrentAtomIndex", new Amazon.DynamoDBv2.Model.AttributeValue { N = session.CurrentAtomIndex.ToString() } },
                    { "CompletedAtoms", new Amazon.DynamoDBv2.Model.AttributeValue { N = session.CompletedAtoms.ToString() } },
                    { "EstimatedTimeMinutes", new Amazon.DynamoDBv2.Model.AttributeValue { N = session.EstimatedTimeMinutes.ToString() } },
                    { "ActualTimeMinutes", new Amazon.DynamoDBv2.Model.AttributeValue { N = session.ActualTimeMinutes.ToString() } }
                };

                // Add atoms to review as a string set
                if (session.AtomsToReview != null && session.AtomsToReview.Count > 0)
                {
                    item["AtomsToReview"] = new Amazon.DynamoDBv2.Model.AttributeValue
                    {
                        SS = session.AtomsToReview
                    };
                }

                // Add settings as JSON
                if (session.Settings != null)
                {
                    item["Settings"] = new Amazon.DynamoDBv2.Model.AttributeValue
                    {
                        S = JsonHelper.Serialize(session.Settings)
                    };
                }

                // Add atom progress as JSON
                if (session.AtomProgress != null && session.AtomProgress.Count > 0)
                {
                    item["AtomProgress"] = new Amazon.DynamoDBv2.Model.AttributeValue
                    {
                        S = JsonHelper.Serialize(session.AtomProgress)
                    };
                }

                var putRequest = new Amazon.DynamoDBv2.Model.PutItemRequest
                {
                    TableName = "UnifiedReviewSessions",
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(putRequest);
                context.Logger.LogInformation($"[UnifiedSession] Successfully saved unified session: {session.SessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSession] Error saving unified session: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Maps DynamoDB item to Level1ReviewSession object
        /// </summary>
        private ReviewSystemFunction.Services.Level1.Level1ReviewSession MapDynamoItemToLevel1Session(Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue> item)
        {
            return new ReviewSystemFunction.Services.Level1.Level1ReviewSession
            {
                SessionId = item.ContainsKey("SessionId") ? item["SessionId"].S : "",
                UserId = item.ContainsKey("UserId") ? item["UserId"].S : "",
                SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "",
                Status = item.ContainsKey("Status") ? item["Status"].S : "",
                CreatedAt = item.ContainsKey("CreatedAt") ? DateTime.Parse(item["CreatedAt"].S) : DateTime.UtcNow,
                EndedAt = item.ContainsKey("EndedAt") ? DateTime.Parse(item["EndedAt"].S) : null,
                AtomsToReview = item.ContainsKey("AtomsToReview") ? item["AtomsToReview"].SS : new List<string>(),
                TotalAtoms = item.ContainsKey("TotalAtoms") ? int.Parse(item["TotalAtoms"].N) : 0,
                CurrentAtomIndex = item.ContainsKey("CurrentAtomIndex") ? int.Parse(item["CurrentAtomIndex"].N) : 0,
                CompletedAtoms = item.ContainsKey("CompletedAtoms") ? int.Parse(item["CompletedAtoms"].N) : 0,
                Settings = new ReviewSystemFunction.Services.Level1.Level1SessionSettings
                {
                    ShowHints = item.ContainsKey("ShowHints") ? (item["ShowHints"].BOOL ?? true) : true,
                    PreferredQuestionTypes = new List<string>(),
                    DisabledQuestionTypes = new List<string>(),
                    MaxAttemptsPerAtom = 3,
                    AutoProgressOnCorrect = true
                }
            };
        }

        /// <summary>
        /// Maps DynamoDB item to UnifiedReviewSession object
        /// </summary>
        private Common.Models.UnifiedReviewSession MapDynamoItemToUnifiedSession(Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue> item)
        {
            var session = new Common.Models.UnifiedReviewSession
            {
                SessionId = item.ContainsKey("SessionId") ? item["SessionId"].S : "",
                UserId = item.ContainsKey("UserId") ? item["UserId"].S : "",
                SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "unified_mixed_levels",
                Status = item.ContainsKey("Status") ? item["Status"].S : "active",
                CreatedAt = item.ContainsKey("CreatedAt") ? DateTime.Parse(item["CreatedAt"].S) : DateTime.UtcNow,
                SessionDate = item.ContainsKey("SessionDate") ? item["SessionDate"].S : DateTime.UtcNow.ToString("yyyy-MM-dd"),
                TotalAtoms = item.ContainsKey("TotalAtoms") ? int.Parse(item["TotalAtoms"].N) : 0,
                CurrentAtomIndex = item.ContainsKey("CurrentAtomIndex") ? int.Parse(item["CurrentAtomIndex"].N) : 0,
                CompletedAtoms = item.ContainsKey("CompletedAtoms") ? int.Parse(item["CompletedAtoms"].N) : 0,
                EstimatedTimeMinutes = item.ContainsKey("EstimatedTimeMinutes") ? int.Parse(item["EstimatedTimeMinutes"].N) : 0,
                ActualTimeMinutes = item.ContainsKey("ActualTimeMinutes") ? int.Parse(item["ActualTimeMinutes"].N) : 0,
                AtomsToReview = item.ContainsKey("AtomsToReview") ? item["AtomsToReview"].SS : new List<string>()
            };

            // Deserialize settings if present
            if (item.ContainsKey("Settings") && !string.IsNullOrEmpty(item["Settings"].S))
            {
                try
                {
                    session.Settings = JsonHelper.Deserialize<Common.Models.UnifiedSessionSettings>(item["Settings"].S);
                }
                catch
                {
                    session.Settings = new Common.Models.UnifiedSessionSettings();
                }
            }

            // Deserialize atom progress if present
            if (item.ContainsKey("AtomProgress") && !string.IsNullOrEmpty(item["AtomProgress"].S))
            {
                try
                {
                    session.AtomProgress = JsonHelper.Deserialize<Dictionary<string, Common.Models.AtomProgressInfo>>(item["AtomProgress"].S);
                }
                catch
                {
                    session.AtomProgress = new Dictionary<string, Common.Models.AtomProgressInfo>();
                }
            }

            return session;
        }

        /// <summary>
        /// Helper method to calculate estimated time for unified session atoms based on their review levels
        /// </summary>
        private int CalculateEstimatedTimeForUnified(List<object> atoms)
        {
            int totalMinutes = 0;
            foreach (dynamic atom in atoms)
            {
                int level = atom.currentReviewLevel;
                switch (level)
                {
                    case 1:
                        totalMinutes += 3; // 3 minutes for Level 1
                        break;
                    case 2:
                        totalMinutes += 5; // 5 minutes for Level 2
                        break;
                    case 3:
                        totalMinutes += 7; // 7 minutes for Level 3
                        break;
                    default:
                        totalMinutes += 3; // Default to Level 1 time
                        break;
                }
            }
            return totalMinutes;
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleLevel3Evaluate(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("[Level3Evaluate] Handling Level 3 evaluation request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                // Forward the request to the Level3EvaluationFunction
                using var httpClient = new HttpClient();
                var content = new StringContent(request.Body, Encoding.UTF8, "application/json");

                // Call the Level3EvaluationFunction directly
                var invokeRequest = new Amazon.Lambda.Model.InvokeRequest
                {
                    FunctionName = "Level3EvaluationFunction",
                    Payload = request.Body
                };

                using var lambdaClient = new Amazon.Lambda.AmazonLambdaClient();
                var response = await lambdaClient.InvokeAsync(invokeRequest);

                if (response.StatusCode == 200)
                {
                    var responsePayload = Encoding.UTF8.GetString(response.Payload.ToArray());
                    context.Logger.LogInformation($"[Level3Evaluate] Level3EvaluationFunction response: {responsePayload}");

                    // Parse the Lambda response to extract the actual response
                    var lambdaResult = JsonConvert.DeserializeObject<dynamic>(responsePayload);
                    var statusCode = (int)lambdaResult.statusCode;
                    var body = lambdaResult.body?.ToString();

                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = statusCode,
                        Headers = CreateCorsHeaders(),
                        Body = body
                    };
                }
                else
                {
                    context.Logger.LogError($"[Level3Evaluate] Level3EvaluationFunction returned status code: {response.StatusCode}");
                    return CreateErrorResponse(500, "Level 3 evaluation service error");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Evaluate] Error handling Level 3 evaluation: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

    }
}
