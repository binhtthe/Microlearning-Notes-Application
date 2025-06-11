using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using Common.Helpers;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Newtonsoft.Json;
using System.Text.Json;

namespace ReviewSystemFunction.Handlers
{
    /// <summary>
    /// Handler specifically for Level 1 (Recognition) review sessions
    /// Focuses on the new dynamic question generation and Level 1 specific workflows
    /// </summary>
    public class Level1ReviewSessionHandler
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
                // Get the path and method, ensuring path is normalized to lowercase for consistent matching
                var path = request.RequestContext.Http.Path?.ToLower() ?? "";
                var method = request.RequestContext.Http.Method?.ToUpper() ?? "";

                context.Logger.LogInformation($"Processing Level 1 Review: {method} {path}");

                // Route to appropriate Level 1 specific actions
                if (method == "POST" && path == "/reviews/level1/sessions")
                {
                    return await StartLevel1SessionAsync(request, context);
                }
                else if (method == "GET" && path.Contains("/reviews/level1/sessions/") && path.EndsWith("/question"))
                {
                    return await GetLevel1QuestionAsync(request, context);
                }
                else if (method == "POST" && path.Contains("/reviews/level1/sessions/") && path.EndsWith("/responses"))
                {
                    return await SubmitLevel1ResponseAsync(request, context);
                }
                else if (method == "POST" && path.Contains("/reviews/level1/sessions/") && path.EndsWith("/next"))
                {
                    return await GetNextLevel1QuestionAsync(request, context);
                }
                else if (method == "PUT" && path.Contains("/reviews/level1/sessions/") && path.EndsWith("/end"))
                {
                    return await EndLevel1SessionAsync(request, context);
                }
                else if (method == "GET" && path.Contains("/reviews/level1/sessions/") && !path.EndsWith("/question") && !path.EndsWith("/responses") && !path.EndsWith("/next") && !path.EndsWith("/end"))
                {
                    return await GetLevel1SessionAsync(request, context);
                }
                else
                {
                    return CreateErrorResponse(404, "Level 1 endpoint not found");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in Level1ReviewSessionHandler: {ex.Message}");
                return CreateErrorResponse(500, "Internal server error");
            }
        }

        #region Start Level 1 Session

        private async Task<APIGatewayHttpApiV2ProxyResponse> StartLevel1SessionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Starting new Level 1 review session");

                // Parse request
                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                StartLevel1ReviewSessionRequest startRequest;
                try
                {
                    startRequest = JsonConvert.DeserializeObject<StartLevel1ReviewSessionRequest>(request.Body);
                }
                catch (Newtonsoft.Json.JsonException ex)
                {
                    context.Logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return CreateErrorResponse(400, "Invalid JSON format in request body");
                }

                // Validate request
                if (string.IsNullOrEmpty(startRequest?.UserId))
                {
                    return CreateErrorResponse(400, "UserId is required");
                }

                // Convert to generic level review session request
                var levelSessionRequest = new StartLevelReviewSessionRequest
                {
                    UserId = startRequest.UserId,
                    SessionType = "level1_focused",
                    MaxAtoms = startRequest.MaxAtoms,
                    ShuffleOrder = startRequest.ShuffleOrder,
                    ShowHints = startRequest.ShowHints
                };

                // Start the session using the level review service
                var response = await _levelReviewSessionService.StartLevelReviewSessionAsync(levelSessionRequest, context);

                // Filter to only include Level 1 relevant data
                var level1Response = new StartLevel1ReviewSessionResponse
                {
                    SessionId = response.SessionId,
                    AtomsToReview = response.AtomsToReview,
                    TotalAtoms = response.TotalAtoms,
                    EstimatedTimeMinutes = response.EstimatedTimeMinutes,
                    CurrentAtomId = response.CurrentAtomId,
                    CurrentQuestion = response.CurrentQuestion,
                    Message = $"Level 1 Recognition session started with {response.TotalAtoms} atoms",
                    Progress = MapToLevel1Progress(response.Progress)
                };

                return CreateSuccessResponse(level1Response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error starting Level 1 session: {ex.Message}");
                return CreateErrorResponse(500, "Failed to start Level 1 review session");
            }
        }

        #endregion

        #region Get Level 1 Question

        private async Task<APIGatewayHttpApiV2ProxyResponse> GetLevel1QuestionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(request.RequestContext.Http.Path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Invalid session ID in path");
                }

                // Get atom ID from query parameters
                var atomId = request.QueryStringParameters?.TryGetValue("atomId", out var atomIdValue) == true ? atomIdValue : null;
                if (string.IsNullOrEmpty(atomId))
                {
                    return CreateErrorResponse(400, "atomId query parameter is required");
                }

                context.Logger.LogInformation($"Getting Level 1 question for session {sessionId}, atom {atomId}");

                // Get the Level 1 question using the service
                var questionData = await _levelReviewSessionService.GetLevelQuestionAsync(atomId, 1, context);

                return CreateSuccessResponse(questionData);
            }
            catch (KeyNotFoundException ex)
            {
                return CreateErrorResponse(404, ex.Message);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 1 question: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get Level 1 question");
            }
        }

        #endregion

        #region Submit Level 1 Response

        private async Task<APIGatewayHttpApiV2ProxyResponse> SubmitLevel1ResponseAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(request.RequestContext.Http.Path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Invalid session ID in path");
                }

                context.Logger.LogInformation($"Submitting Level 1 response for session: {sessionId}");

                // Parse request
                if (string.IsNullOrEmpty(request.Body))
                {
                    return CreateErrorResponse(400, "Request body is required");
                }

                SubmitLevel1ResponseRequest submitRequest;
                try
                {
                    submitRequest = JsonConvert.DeserializeObject<SubmitLevel1ResponseRequest>(request.Body);
                }
                catch (Newtonsoft.Json.JsonException ex)
                {
                    context.Logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return CreateErrorResponse(400, "Invalid JSON format in request body");
                }

                // Validate request
                if (string.IsNullOrEmpty(submitRequest?.AtomId))
                {
                    return CreateErrorResponse(400, "AtomId is required");
                }

                // Convert to generic level response request
                var levelResponseRequest = new SubmitLevelResponseRequest
                {
                    AtomId = submitRequest.AtomId,
                    Level = 1,
                    ResponseData = new LevelResponseData
                    {
                        ResponseTimeMs = submitRequest.ResponseTimeMs,
                        UserAnswer = submitRequest.UserAnswer,
                        SelectedOption = submitRequest.SelectedOption,
                        IsCorrect = submitRequest.IsCorrect,
                        GaveUp = submitRequest.GaveUp,
                        RequestedHint = submitRequest.RequestedHint,
                        Notes = submitRequest.Notes
                    }
                };

                // Submit using the level review service
                var response = await _levelReviewSessionService.SubmitLevelResponseAsync(sessionId, levelResponseRequest, context);

                return CreateSuccessResponse(response);
            }
            catch (ArgumentException ex)
            {
                return CreateErrorResponse(400, ex.Message);
            }
            catch (KeyNotFoundException ex)
            {
                return CreateErrorResponse(404, ex.Message);
            }
            catch (InvalidOperationException ex)
            {
                return CreateErrorResponse(400, ex.Message);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error submitting Level 1 response: {ex.Message}");
                return CreateErrorResponse(500, "Failed to record Level 1 response");
            }
        }

        #endregion

        #region Get Next Level 1 Question

        private async Task<APIGatewayHttpApiV2ProxyResponse> GetNextLevel1QuestionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(request.RequestContext.Http.Path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Invalid session ID in path");
                }

                context.Logger.LogInformation($"Getting next Level 1 question for session: {sessionId}");

                // Parse request for progression data
                NextLevel1QuestionRequest nextRequest = null;
                if (!string.IsNullOrEmpty(request.Body))
                {
                    try
                    {
                        nextRequest = JsonConvert.DeserializeObject<NextLevel1QuestionRequest>(request.Body);
                    }
                    catch (Newtonsoft.Json.JsonException ex)
                    {
                        context.Logger.LogWarning($"Could not parse request body for next question: {ex.Message}");
                    }
                }

                // Use the progress review functionality to get the next question
                var progressRequest = new ProgressReviewRequest
                {
                    SessionId = sessionId,
                    AtomId = nextRequest?.CurrentAtomId,
                    CurrentLevel = 1,
                    Action = nextRequest?.Action ?? "next_atom"
                };

                var response = await _levelReviewSessionService.ProgressReviewAsync(progressRequest, context);

                return CreateSuccessResponse(response);
            }
            catch (KeyNotFoundException ex)
            {
                return CreateErrorResponse(404, ex.Message);
            }
            catch (InvalidOperationException ex)
            {
                return CreateErrorResponse(400, ex.Message);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting next Level 1 question: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get next Level 1 question");
            }
        }

        #endregion

        #region End Level 1 Session

        private async Task<APIGatewayHttpApiV2ProxyResponse> EndLevel1SessionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(request.RequestContext.Http.Path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Invalid session ID in path");
                }

                context.Logger.LogInformation($"Ending Level 1 session: {sessionId}");

                // End the session using the level review service
                var response = await _levelReviewSessionService.EndLevelReviewSessionAsync(sessionId, context);

                return CreateSuccessResponse(response);
            }
            catch (KeyNotFoundException ex)
            {
                return CreateErrorResponse(404, ex.Message);
            }
            catch (InvalidOperationException ex)
            {
                return CreateErrorResponse(400, ex.Message);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error ending Level 1 session: {ex.Message}");
                return CreateErrorResponse(500, "Failed to end Level 1 session");
            }
        }

        #endregion

        #region Get Level 1 Session Status

        private async Task<APIGatewayHttpApiV2ProxyResponse> GetLevel1SessionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(request.RequestContext.Http.Path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Invalid session ID in path");
                }

                context.Logger.LogInformation($"Getting Level 1 session status: {sessionId}");

                // Get session status using the level review service
                var response = await _levelReviewSessionService.GetLevelReviewSessionAsync(sessionId, context);

                return CreateSuccessResponse(response);
            }
            catch (KeyNotFoundException ex)
            {
                return CreateErrorResponse(404, ex.Message);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 1 session: {ex.Message}");
                return CreateErrorResponse(500, "Failed to get Level 1 session data");
            }
        }

        #endregion

        #region Helper Methods

        private string ExtractSessionIdFromPath(string path)
        {
            // Extract session ID from paths like /reviews/level1/sessions/{sessionId}/question
            var parts = path?.Split('/');
            if (parts?.Length >= 5 && parts[1] == "reviews" && parts[2] == "level1" && parts[3] == "sessions")
            {
                return parts[4];
            }
            return null;
        }

        private Level1SessionProgress MapToLevel1Progress(LevelSessionProgress levelProgress)
        {
            if (levelProgress == null)
                return null;

            return new Level1SessionProgress
            {
                CurrentAtomIndex = levelProgress.CurrentAtomIndex,
                TotalAtoms = levelProgress.TotalAtoms,
                CompletedAtoms = levelProgress.CompletedAtoms,
                CorrectAnswers = 0, // Will be updated as responses are submitted
                TotalAnswers = 0, // Will be updated as responses are submitted
                ElapsedTimeMs = 0, // Will be calculated based on session start time
                EstimatedRemainingTimeMs = levelProgress.EstimatedTimeRemainingMinutes * 60 * 1000,
                AverageResponseTimeMs = 0, // Will be calculated as responses come in
                Status = "in_progress",
                StartedAt = DateTime.UtcNow
            };
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse(object data)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Headers = new Dictionary<string, string>
                {
                    ["Content-Type"] = "application/json",
                    ["Access-Control-Allow-Origin"] = "*",
                    ["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS",
                    ["Access-Control-Allow-Headers"] = "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token"
                },
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = data,
                    Message = "Level 1 operation completed successfully"
                })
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
                    ["Access-Control-Allow-Origin"] = "*",
                    ["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS",
                    ["Access-Control-Allow-Headers"] = "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token"
                },
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
                {
                    Success = false,
                    Error = message,
                    Timestamp = DateTime.UtcNow
                })
            };
        }

        #endregion
    }
}
