using Amazon.DynamoDBv2;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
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

            // Initialize the Handlers with their dependencies
            _getDueReviewsHandler = new GetDueReviewsHandler(_threeLevelReviewService);
            _level1ReviewSessionHandler = new Level1ReviewSessionHandler(_level1ReviewSessionService, _level1QuestionGenerationService, atomRepository, reviewSessionRepository, _dynamoDbClient);
            _level2ReviewSessionHandler = new Level2ReviewSessionHandler(_level2ReviewSessionService, _level2QuestionGenerationService, _level2EvaluationService, atomRepository, reviewSessionRepository, _dynamoDbClient);
            _level3ReviewSessionHandler = new Level3ReviewSessionHandler(_level3ReviewSessionService);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"Processing {method} {path}");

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
                    "GET" when path.Contains("/reviews/level3/sessions/") && path.Contains("/questions") =>
                        await HandleGetLevel3Question(path, request, context),
                    "PUT" when path.Contains("/reviews/level3/sessions/") && path.Contains("/end") =>
                        await HandleEndLevel3Session(path, context),

                    // Level 3 direct endpoints (for frontend compatibility)
                    "POST" when path == "/reviews/level3/questions" => await HandleGetLevel3Question(path, request, context),
                    "POST" when path == "/reviews/level3/responses" => await HandleSubmitLevel3Response(path, request, context),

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
            return await _level3ReviewSessionHandler.GetLevel3SessionStatusAsync(new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = path
                    }
                }
            }, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel3Response(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.SubmitLevel3ResponseAsync(request, context);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel3Question(string path, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            return await _level3ReviewSessionHandler.GetLevel3QuestionAsync(request, context);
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

    }
}
