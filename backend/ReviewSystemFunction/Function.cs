using Amazon.DynamoDBv2;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ReviewSystemFunction.Handlers;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Services.Level1;
using ReviewSystemFunction.Services.Level2;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Responses; // For ApiResponse
using Common.Helpers;
using Common.Repositories;
using Newtonsoft.Json;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace ReviewSystemFunction
{
    public class Function
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IReviewService _reviewService;
        private readonly ISuperMemoService _superMemoService;
        private readonly IReviewSessionService _reviewSessionService;
        private readonly ILevelEvaluationService _levelEvaluationService;
        private readonly ILevelReviewSessionService _levelReviewSessionService;
        private readonly ILevel1ReviewSessionService _level1ReviewSessionService;
        private readonly ILevel1EvaluationService _level1EvaluationService;
        private readonly ILevel1QuestionGenerationService _level1QuestionGenerationService;
        private readonly ILevel2ReviewSessionService _level2ReviewSessionService;
        private readonly ILevel2EvaluationService _level2EvaluationService;
        private readonly ILevel2QuestionGenerationService _level2QuestionGenerationService;
        private readonly GetDueReviewsHandler _getDueReviewsHandler;
        private readonly CalculateIntervalHandler _calculateIntervalHandler;
        private readonly ReviewSessionHandler _reviewSessionHandler;
        private readonly Level1ReviewSessionHandler _level1ReviewSessionHandler;
        private readonly Level2ReviewSessionHandler _level2ReviewSessionHandler;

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
            
            // Initialize the Services
            _reviewService = new ReviewService(_dynamoDbClient);
            _superMemoService = new SuperMemoService();
            _reviewSessionService = new ReviewSessionService(_dynamoDbClient, _superMemoService, _reviewService);
            _levelEvaluationService = new LevelEvaluationService(_superMemoService);
            var questionGenerationService = new QuestionGenerationService();
            _levelReviewSessionService = new LevelReviewSessionService(_dynamoDbClient, _levelEvaluationService, _reviewService, questionGenerationService);

            // Initialize Level 1 specific services
            _level1EvaluationService = new Level1EvaluationService();
            _level1QuestionGenerationService = new Level1QuestionGenerationService();
            _level1ReviewSessionService = new Level1ReviewSessionService(_dynamoDbClient, _level1EvaluationService, _level1QuestionGenerationService, _reviewService);

            // Initialize repositories
            var atomRepository = new AtomRepository(_dynamoDbClient);
            var reviewSessionRepository = new ReviewSessionRepository(_dynamoDbClient);

            // Initialize Level 2 specific services
            _level2EvaluationService = new Level2EvaluationService();
            _level2QuestionGenerationService = new Level2QuestionGenerationService();
            _level2ReviewSessionService = new Level2ReviewSessionService(_dynamoDbClient, _level2EvaluationService, _level2QuestionGenerationService, _levelReviewSessionService, atomRepository, reviewSessionRepository);



            // Initialize the Handlers with their dependencies
            _getDueReviewsHandler = new GetDueReviewsHandler(_reviewService);
            _calculateIntervalHandler = new CalculateIntervalHandler(_dynamoDbClient, _superMemoService);
            _reviewSessionHandler = new ReviewSessionHandler(_reviewSessionService, _levelReviewSessionService);
            _level1ReviewSessionHandler = new Level1ReviewSessionHandler(_levelReviewSessionService, questionGenerationService, atomRepository, reviewSessionRepository, _dynamoDbClient);
            _level2ReviewSessionHandler = new Level2ReviewSessionHandler(_level2ReviewSessionService, _level2QuestionGenerationService, _level2EvaluationService, _levelReviewSessionService, atomRepository, reviewSessionRepository, _dynamoDbClient);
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
                    "POST" when path == "/reviews/calculate_interval" => await _calculateIntervalHandler.HandleAsync(request, context),
                    
                    // Review session endpoints
                    "POST" when path == "/reviews/sessions" => await _reviewSessionHandler.HandleAsync(request, context),
                    "GET" when path.StartsWith("/reviews/sessions/") => await _reviewSessionHandler.HandleAsync(request, context),
                    "POST" when path.Contains("/reviews/sessions/") && path.EndsWith("/responses") =>
                        await _reviewSessionHandler.HandleAsync(request, context),
                    "PUT" when path.Contains("/reviews/sessions/") && path.EndsWith("/end") =>
                        await _reviewSessionHandler.HandleAsync(request, context),

                    // Level-based review session endpoints
                    "POST" when path == "/reviews/level-sessions" => await _reviewSessionHandler.HandleAsync(request, context),
                    "GET" when path.StartsWith("/reviews/level-sessions/") => await _reviewSessionHandler.HandleAsync(request, context),
                    "POST" when path.Contains("/reviews/level-sessions/") && path.EndsWith("/level-responses") =>
                        await _reviewSessionHandler.HandleAsync(request, context),
                    "PUT" when path.Contains("/reviews/level-sessions/") && path.EndsWith("/end") =>
                        await _reviewSessionHandler.HandleAsync(request, context),

                    // Level 1 specific review session endpoints
                    "POST" when path == "/reviews/level1/sessions" => await _level1ReviewSessionHandler.HandleAsync(request, context),
                    "GET" when path.StartsWith("/reviews/level1/sessions/") => await _level1ReviewSessionHandler.HandleAsync(request, context),
                    "POST" when path.Contains("/reviews/level1/sessions/") => await _level1ReviewSessionHandler.HandleAsync(request, context),
                    "PUT" when path.Contains("/reviews/level1/sessions/") => await _level1ReviewSessionHandler.HandleAsync(request, context),

                    // Level 2 specific review session endpoints
                    "POST" when path == "/reviews/level2/sessions" => await _level2ReviewSessionHandler.HandleAsync(request, context),
                    "GET" when path.StartsWith("/reviews/level2/sessions/") => await _level2ReviewSessionHandler.HandleAsync(request, context),
                    "POST" when path.Contains("/reviews/level2/sessions/") => await _level2ReviewSessionHandler.HandleAsync(request, context),
                    "PUT" when path.Contains("/reviews/level2/sessions/") => await _level2ReviewSessionHandler.HandleAsync(request, context),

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
    }
}
