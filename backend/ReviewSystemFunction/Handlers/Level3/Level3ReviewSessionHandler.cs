using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using Common.Models;
using Common.Helpers;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Text;
using System.Text.Json;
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
                var startRequest = JsonConvert.DeserializeObject<StartLevel3ReviewSessionRequest>(request.Body ?? "{}");

                // Extract user ID from JWT token, but allow fallback to request body
                var jwtUserId = ExtractUserIdFromJwt(request, context);

                // Use JWT user ID if available, otherwise use the user ID from request body
                var userId = !string.IsNullOrEmpty(jwtUserId)
                    ? jwtUserId
                    : startRequest.UserId;

                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("Unable to extract user ID from JWT or request body");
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

                // Set the final user ID in the request
                startRequest.UserId = userId;
                context.Logger.LogInformation($"Using user ID: {userId}");

                // Set defaults if not provided
                startRequest.MaxAtoms = startRequest.MaxAtoms > 0 ? startRequest.MaxAtoms : 10;
                startRequest.SessionType = !string.IsNullOrEmpty(startRequest.SessionType) ? startRequest.SessionType : "level3_focused";
                startRequest.PreferredQuestionType = !string.IsNullOrEmpty(startRequest.PreferredQuestionType) ? startRequest.PreferredQuestionType : "scenario";
                startRequest.DifficultyLevel = !string.IsNullOrEmpty(startRequest.DifficultyLevel) ? startRequest.DifficultyLevel : "intermediate";

                var response = await _level3ReviewSessionService.StartLevel3SessionAsync(startRequest, context);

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
                // Extract user ID from JWT token
                var userId = ExtractUserIdFromJwt(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("Unable to extract user ID from JWT");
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

                context.Logger.LogInformation($"Using user ID: {userId}");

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
                // Extract user ID from JWT token
                var userId = ExtractUserIdFromJwt(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("Unable to extract user ID from JWT");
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

                context.Logger.LogInformation($"Using user ID: {userId}");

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
                // Extract user ID from JWT token
                var userId = ExtractUserIdFromJwt(request, context);
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("Unable to extract user ID from JWT");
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

                context.Logger.LogInformation($"Using user ID: {userId}");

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

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleGetSessionAsync(string path, ILambdaContext context)
        {
            try
            {
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    return CreateErrorResponse(400, "Session ID is required");
                }

                var response = await GetLevel3SessionStatusAsync(sessionId, context);
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 3 session: {ex.Message}");
                return CreateErrorResponse(500, $"Internal server error: {ex.Message}");
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> GetLevel3SessionStatusAsync(
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Getting Level 3 session status");

            try
            {
                var userId = ExtractUserIdFromJwt(request, context);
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

        private string ExtractUserIdFromJwt(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Check if JWT claims are available in the request context
                if (request.RequestContext?.Authorizer?.Jwt?.Claims != null)
                {
                    var claims = request.RequestContext.Authorizer.Jwt.Claims;
                    context.Logger.LogInformation($"JWT claims available: {string.Join(", ", claims.Keys)}");

                    // Try common claim names for user ID in order of preference
                    if (claims.TryGetValue("userid", out var userid) && !string.IsNullOrEmpty(userid))
                    {
                        context.Logger.LogInformation($"Found userid claim: {userid}");
                        return userid;
                    }
                    if (claims.TryGetValue("sub", out var sub) && !string.IsNullOrEmpty(sub))
                    {
                        context.Logger.LogInformation($"Found sub claim: {sub}");
                        return sub;
                    }
                    if (claims.TryGetValue("user_id", out var userId) && !string.IsNullOrEmpty(userId))
                    {
                        context.Logger.LogInformation($"Found user_id claim: {userId}");
                        return userId;
                    }
                    if (claims.TryGetValue("username", out var username) && !string.IsNullOrEmpty(username))
                    {
                        context.Logger.LogInformation($"Found username claim: {username}");
                        return username;
                    }
                }

                // Check Authorization header for manual JWT parsing
                if (request.Headers?.TryGetValue("Authorization", out var authHeader) == true)
                {
                    if (authHeader.StartsWith("Bearer "))
                    {
                        var token = authHeader.Substring(7);
                        context.Logger.LogInformation($"JWT token found in Authorization header, length: {token.Length}");

                        // Try to decode JWT manually (basic implementation)
                        var userId = TryDecodeJwtUserId(token, context);
                        if (!string.IsNullOrEmpty(userId))
                        {
                            context.Logger.LogInformation($"Extracted user ID from JWT token: {userId}");
                            return userId;
                        }
                    }
                }

                context.Logger.LogWarning("No user ID found in JWT claims or Authorization header");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Error extracting user ID from JWT: {ex.Message}");
                return null;
            }
        }

        private string TryDecodeJwtUserId(string token, ILambdaContext context)
        {
            try
            {
                // Split JWT token into parts
                var parts = token.Split('.');
                if (parts.Length != 3)
                {
                    context.Logger.LogWarning("Invalid JWT token format");
                    return null;
                }

                // Decode the payload (second part)
                var payload = parts[1];

                // Add padding if needed for base64 decoding
                switch (payload.Length % 4)
                {
                    case 2: payload += "=="; break;
                    case 3: payload += "="; break;
                }

                var payloadBytes = Convert.FromBase64String(payload);
                var payloadJson = System.Text.Encoding.UTF8.GetString(payloadBytes);

                context.Logger.LogInformation($"JWT payload: {payloadJson}");

                // Parse JSON to extract user ID
                var payloadObj = JsonConvert.DeserializeObject<Dictionary<string, object>>(payloadJson);

                // Try different claim names
                var claimNames = new[] { "userid", "sub", "user_id", "username", "email" };
                foreach (var claimName in claimNames)
                {
                    if (payloadObj.TryGetValue(claimName, out var value) && value != null)
                    {
                        var userIdValue = value.ToString();
                        if (!string.IsNullOrEmpty(userIdValue))
                        {
                            context.Logger.LogInformation($"Found {claimName} in JWT payload: {userIdValue}");
                            return userIdValue;
                        }
                    }
                }

                context.Logger.LogWarning("No user ID found in JWT payload");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"Error decoding JWT token: {ex.Message}");
                return null;
            }
        }

        private async Task<object> GetLevel3SessionStatusAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Getting Level 3 session status for session: {sessionId}");

            try
            {
                // For now, return a simple session status object
                // This matches the pattern used by Level 1 and Level 2
                return new
                {
                    sessionId = sessionId,
                    status = "active",
                    message = "Session found"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error getting session status: {ex.Message}");
                throw;
            }
        }

        // Helper methods
        private string ExtractSessionIdFromPath(string path)
        {
            // Extract session ID from paths like "/reviews/level3/sessions/{sessionId}"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (segments.Length >= 4 && segments[0] == "reviews" && segments[1] == "level3" && segments[2] == "sessions")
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
                Body = JsonConvert.SerializeObject(new ApiResponse<T>
                {
                    Success = true,
                    Data = data,
                    Message = "Success",
                    Timestamp = DateTime.UtcNow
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
                    ["Access-Control-Allow-Origin"] = "*"
                },
                Body = JsonConvert.SerializeObject(new ApiResponse<object>
                {
                    Success = false,
                    Data = null,
                    Message = message,
                    Error = message,
                    Timestamp = DateTime.UtcNow
                })
            };
        }
    }
}
