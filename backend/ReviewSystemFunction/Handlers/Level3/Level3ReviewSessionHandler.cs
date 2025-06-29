using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using Common.Models;
using Common.Helpers;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Handlers.Level3
{
    /// <summary>
    /// Level 3 (Application) review session handler
    /// Implements Level 3 requirements: RAG-based context finding and application-level questions
    /// </summary>
    public class Level3ReviewSessionHandler : ILevel3ReviewSessionHandler
    {
        private readonly ILevel3ReviewSessionService _level3ReviewSessionService;

        public Level3ReviewSessionHandler(ILevel3ReviewSessionService level3ReviewSessionService)
        {
            _level3ReviewSessionService = level3ReviewSessionService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> StartLevel3SessionAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Starting Level 3 session");

            try
            {
                var userId = AuthHelper.GetUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Unauthorized: User ID not found"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Parse request body
                var requestBody = JsonConvert.DeserializeObject<StartLevel3ReviewSessionRequest>(request.Body ?? "{}");
                requestBody.UserId = userId;

                // Set defaults if not provided
                requestBody.MaxAtoms = requestBody.MaxAtoms > 0 ? requestBody.MaxAtoms : 10;
                requestBody.SessionType = !string.IsNullOrEmpty(requestBody.SessionType) ? requestBody.SessionType : "level3_focused";
                requestBody.PreferredQuestionType = !string.IsNullOrEmpty(requestBody.PreferredQuestionType) ? requestBody.PreferredQuestionType : "scenario";
                requestBody.DifficultyLevel = !string.IsNullOrEmpty(requestBody.DifficultyLevel) ? requestBody.DifficultyLevel : "intermediate";

                var response = await _level3ReviewSessionService.StartLevel3SessionAsync(requestBody, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new ApiResponse<StartLevel3ReviewSessionResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = response.Message
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error starting Level 3 session: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Internal server error occurred while starting Level 3 session"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> SubmitLevel3ResponseAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Submitting Level 3 response");

            try
            {
                var userId = AuthHelper.GetUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Unauthorized: User ID not found"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                // Parse request body
                var requestBody = JsonConvert.DeserializeObject<SubmitLevel3ResponseRequest>(request.Body ?? "{}");
                
                // Validate required fields
                if (string.IsNullOrEmpty(requestBody.SessionId) || 
                    string.IsNullOrEmpty(requestBody.AtomId) || 
                    string.IsNullOrEmpty(requestBody.UserAnswer))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Missing required fields: SessionId, AtomId, and UserAnswer are required"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                var response = await _level3ReviewSessionService.SubmitLevel3ResponseAsync(requestBody, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new ApiResponse<SubmitLevel3ResponseResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = "Level 3 response submitted successfully"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error submitting Level 3 response: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Internal server error occurred while submitting Level 3 response"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> GetLevel3QuestionAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Getting Level 3 question");

            try
            {
                var userId = AuthHelper.GetUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Unauthorized: User ID not found"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                // Get parameters from query string or body
                var sessionId = AuthHelper.GetValueOrDefault(request.QueryStringParameters, "sessionId");
                var atomId = AuthHelper.GetValueOrDefault(request.QueryStringParameters, "atomId");
                var questionType = AuthHelper.GetValueOrDefault(request.QueryStringParameters, "questionType");

                if (string.IsNullOrEmpty(sessionId) || string.IsNullOrEmpty(atomId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Missing required parameters: sessionId and atomId are required"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                var requestBody = new GetLevel3QuestionRequest
                {
                    SessionId = sessionId,
                    AtomId = atomId,
                    QuestionType = questionType,
                    UseRAGContext = true,
                    RegenerateQuestion = false
                };

                var response = await _level3ReviewSessionService.GetLevel3QuestionAsync(requestBody, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new ApiResponse<GetLevel3QuestionResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = "Level 3 question retrieved successfully"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error getting Level 3 question: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Internal server error occurred while getting Level 3 question"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> EndLevel3SessionAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Ending Level 3 session");

            try
            {
                var userId = AuthHelper.GetUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Unauthorized: User ID not found"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                var sessionId = AuthHelper.GetValueOrDefault(request.QueryStringParameters, "sessionId");
                
                if (string.IsNullOrEmpty(sessionId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Missing required parameter: sessionId"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                var response = await _level3ReviewSessionService.EndLevel3SessionAsync(sessionId, userId, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new ApiResponse<EndLevel3SessionResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = "Level 3 session ended successfully"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error ending Level 3 session: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Internal server error occurred while ending Level 3 session"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> GetLevel3SessionStatusAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Getting Level 3 session status");

            try
            {
                var userId = AuthHelper.GetUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonConvert.SerializeObject(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Unauthorized: User ID not found"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                var response = await _level3ReviewSessionService.GetLevel3SessionStatusAsync(userId, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new ApiResponse<StartLevel3ReviewSessionResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = "Level 3 session status retrieved successfully"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error getting Level 3 session status: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Internal server error occurred while getting Level 3 session status"
                    }),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" }
                    }
                };
            }
        }
    }
}
