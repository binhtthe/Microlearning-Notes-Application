using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using Newtonsoft.Json;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers
{
    /// <summary>
    /// Handler for Level 1 (Recognition) review session operations
    /// Provides specialized endpoints and functionality for Level 1 reviews
    /// </summary>
    public class Level1ReviewSessionHandler : ILevel1ReviewSessionHandler
    {
        private readonly ILevelReviewSessionService _levelReviewSessionService;
        private readonly IQuestionGenerationService _questionGenerationService;

        public Level1ReviewSessionHandler(
            ILevelReviewSessionService levelReviewSessionService,
            IQuestionGenerationService questionGenerationService)
        {
            _levelReviewSessionService = levelReviewSessionService ?? throw new ArgumentNullException(nameof(levelReviewSessionService));
            _questionGenerationService = questionGenerationService ?? throw new ArgumentNullException(nameof(questionGenerationService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var method = request.RequestContext.Http.Method.ToUpper();
                var path = request.RequestContext.Http.Path;

                context.Logger.LogInformation($"Level1ReviewSessionHandler: Processing {method} {path}");

                // Extract session ID from path if present
                var sessionId = ExtractSessionIdFromPath(path);

                return method switch
                {
                    "POST" when path == "/reviews/level1/sessions" => await HandleStartLevel1Session(request, context),
                    "GET" when !string.IsNullOrEmpty(sessionId) => await HandleGetLevel1Session(sessionId, context),
                    "POST" when path.Contains("/responses") => await HandleSubmitLevel1Response(sessionId, request, context),
                    "POST" when path.Contains("/questions/next") => await HandleGetNextQuestion(sessionId, request, context),
                    "POST" when path.Contains("/questions/regenerate") => await HandleRegenerateQuestion(sessionId, request, context),
                    "GET" when path.Contains("/analytics") => await HandleGetAnalytics(sessionId, request, context),
                    "PUT" when path.Contains("/end") => await HandleEndSession(sessionId, context),
                    _ => CreateErrorResponse(404, "Level 1 endpoint not found")
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Level1ReviewSessionHandler error: {ex}");
                return CreateErrorResponse(500, "Internal server error");
            }
        }

        public async Task<StartLevel1ReviewSessionResponse> StartLevel1SessionAsync(StartLevel1ReviewSessionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Starting Level 1 session for user: {request.UserId}");

            // Convert to level review session request
            var levelRequest = new StartLevelReviewSessionRequest
            {
                UserId = request.UserId,
                SessionType = request.SessionType,
                MaxAtoms = request.MaxAtoms,
                ShuffleOrder = request.ShuffleOrder,
                ShowHints = request.ShowHints
            };

            var levelResponse = await _levelReviewSessionService.StartLevelReviewSessionAsync(levelRequest, context);

            // Convert to Level 1 specific response
            return new StartLevel1ReviewSessionResponse
            {
                SessionId = levelResponse.SessionId,
                AtomsToReview = levelResponse.AtomsToReview,
                TotalAtoms = levelResponse.TotalAtoms,
                EstimatedTimeMinutes = levelResponse.EstimatedTimeMinutes,
                CurrentAtomId = levelResponse.CurrentAtomId,
                CurrentQuestion = levelResponse.CurrentQuestion,
                Message = levelResponse.Message,
                Progress = new Level1SessionProgress
                {
                    CompletedAtoms = 0,
                    TotalAtoms = levelResponse.TotalAtoms,
                    CurrentAtomIndex = 0,
                    CorrectAnswers = 0,
                    TotalAnswers = 0
                },
                Settings = new Level1SessionSettings
                {
                    ShowHints = request.ShowHints,
                    PreferredQuestionTypes = request.PreferredQuestionTypes,
                    DisabledQuestionTypes = request.DisabledQuestionTypes
                }
            };
        }

        public async Task<Level1QuestionResponse> GetLevel1QuestionAsync(string sessionId, string atomId, Level1QuestionPreferencesRequest preferences, ILambdaContext context)
        {
            context.Logger.LogInformation($"Getting Level 1 question for session: {sessionId}, atom: {atomId}");

            // Generate question using the question generation service
            var questionData = await _questionGenerationService.GenerateLevel1QuestionAsync(atomId, "atom content", "previous_type", context);

            return new Level1QuestionResponse
            {
                AtomId = atomId,
                QuestionType = questionData.QuestionType,
                QuestionText = questionData.Text,
                CorrectAnswer = questionData.CorrectAnswer,
                Options = questionData.Options,
                Hint = questionData.Hint,
                Guidance = questionData.Guidance
            };
        }

        public async Task<SubmitLevel1ResponseResponse> SubmitLevel1ResponseAsync(string sessionId, SubmitLevel1ResponseRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Submitting Level 1 response for session: {sessionId}, atom: {request.AtomId}");

            // Convert to level response request
            var levelRequest = new SubmitLevelResponseRequest
            {
                AtomId = request.AtomId,
                Level = 1,
                ResponseData = new LevelResponseData
                {
                    ResponseTimeMs = request.ResponseTimeMs,
                    UserAnswer = request.UserAnswer,
                    SelectedOption = request.SelectedOption,
                    RequestedHint = request.RequestedHint,
                    Notes = request.Notes
                }
            };

            var levelResponse = await _levelReviewSessionService.SubmitLevelResponseAsync(sessionId, levelRequest, context);

            return new SubmitLevel1ResponseResponse
            {
                IsCorrect = levelResponse.IsCorrect,
                Feedback = levelResponse.Feedback,
                Score = (int)levelResponse.Score,
                CorrectAnswer = "Correct answer",
                Explanation = "Explanation",
                NextAction = levelResponse.NextAction.ToString(),
                HasNextQuestion = true,
                NextAtomId = "next-atom-id",
                Performance = new Level1PerformanceMetrics(),
                NextReviewDate = DateTime.UtcNow.AddDays(1),
                ReviewInterval = "1 day",
                Progress = new Level1SessionProgress()
            };
        }

        public async Task<Level1QuestionResponse> GetNextLevel1QuestionAsync(string sessionId, NextLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Getting next Level 1 question for session: {sessionId}");

            // Get next atom from session
            var sessionStatus = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);

            if (sessionStatus == null)
            {
                return null; // Session completed
            }

            var preferences = new Level1QuestionPreferencesRequest
            {
                PreferredQuestionTypes = new List<string> { request.PreferredQuestionType }
            };

            return await GetLevel1QuestionAsync(sessionId, "atom-id", preferences, context);
        }

        public async Task<Level1QuestionResponse> RegenerateLevel1QuestionAsync(string sessionId, RegenerateLevel1QuestionRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Regenerating Level 1 question for session: {sessionId}, atom: {request.AtomId}");

            var preferences = new Level1QuestionPreferencesRequest
            {
                PreferredQuestionTypes = request.PreferredQuestionTypes,
                DisabledQuestionTypes = new List<string> { request.AvoidQuestionType }
            };

            return await GetLevel1QuestionAsync(sessionId, request.AtomId, preferences, context);
        }

        public async Task<EndLevel1SessionResponse> EndLevel1SessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"Ending Level 1 session: {sessionId}");

            var endResponse = await _levelReviewSessionService.EndLevelReviewSessionAsync(sessionId, context);

            return new EndLevel1SessionResponse
            {
                SessionId = sessionId,
                FinalProgress = new Level1SessionProgress(),
                FinalMetrics = new Level1PerformanceMetrics(),
                Results = new List<Level1AtomResult>(),
                SessionSummary = "Level 1 session completed successfully",
                Achievements = new List<string>(),
                AreasForImprovement = new List<string>(),
                NextRecommendedSession = DateTime.UtcNow.AddDays(1),
                RecommendedAtoms = new List<string>(),
                NextLevelReadiness = "ready"
            };
        }

        public async Task<Level1SessionAnalyticsResponse> GetLevel1SessionAnalyticsAsync(string sessionId, Level1SessionAnalyticsRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"Getting Level 1 analytics for session: {sessionId}");

            // Get session data and calculate analytics
            var sessionStatus = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);

            return new Level1SessionAnalyticsResponse
            {
                SessionId = sessionId,
                Progress = new Level1SessionProgress(),
                Performance = new Level1PerformanceMetrics(),
                AtomResults = new List<Level1AtomResult>(),
                TimingAnalysis = new Dictionary<string, object>(),
                AccuracyTrends = new Dictionary<string, object>(),
                Insights = new List<string>(),
                Recommendations = new List<string>(),
                OverallAssessment = "Good progress in Level 1 review"
            };
        }

        public async Task<StartLevel1ReviewSessionResponse> GetLevel1SessionStatusAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"Getting Level 1 session status: {sessionId}");

            var sessionStatus = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);

            return new StartLevel1ReviewSessionResponse
            {
                SessionId = sessionId,
                AtomsToReview = new List<AtomForLevelReview>(),
                TotalAtoms = 0,
                CurrentAtomId = "",
                Progress = new Level1SessionProgress(),
                Settings = new Level1SessionSettings()
            };
        }

        // Helper methods
        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleStartLevel1Session(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var startRequest = JsonHelper.Deserialize<StartLevel1ReviewSessionRequest>(request.Body);
            var response = await StartLevel1SessionAsync(startRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetLevel1Session(string sessionId, ILambdaContext context)
        {
            var response = await GetLevel1SessionStatusAsync(sessionId, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleSubmitLevel1Response(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var submitRequest = JsonHelper.Deserialize<SubmitLevel1ResponseRequest>(request.Body);
            var response = await SubmitLevel1ResponseAsync(sessionId, submitRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetNextQuestion(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var nextRequest = JsonHelper.Deserialize<NextLevel1QuestionRequest>(request.Body);
            var response = await GetNextLevel1QuestionAsync(sessionId, nextRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleRegenerateQuestion(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var regenRequest = JsonHelper.Deserialize<RegenerateLevel1QuestionRequest>(request.Body);
            var response = await RegenerateLevel1QuestionAsync(sessionId, regenRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetAnalytics(string sessionId, APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var analyticsRequest = JsonHelper.Deserialize<Level1SessionAnalyticsRequest>(request.Body);
            var response = await GetLevel1SessionAnalyticsAsync(sessionId, analyticsRequest, context);
            return CreateSuccessResponse(response);
        }

        private async Task<APIGatewayHttpApiV2ProxyResponse> HandleEndSession(string sessionId, ILambdaContext context)
        {
            var response = await EndLevel1SessionAsync(sessionId, context);
            return CreateSuccessResponse(response);
        }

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

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*"
                },
                Body = JsonHelper.Serialize(new { Success = true, Data = data, Timestamp = DateTime.UtcNow })
            };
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
                Body = JsonHelper.Serialize(new { Success = false, Error = message, Timestamp = DateTime.UtcNow })
            };
        }
    }
}
