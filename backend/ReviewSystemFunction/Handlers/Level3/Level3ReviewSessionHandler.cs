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
                var startRequest = JsonHelper.Deserialize<StartLevel3ReviewSessionRequest>(request.Body ?? "{}");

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
                        Headers = new Dictionary<string, string>
                        {
                            ["Content-Type"] = "application/json",
                            ["Access-Control-Allow-Origin"] = "*"
                        },
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "User ID required",
                            Timestamp = DateTime.UtcNow
                        })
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
                    Headers = new Dictionary<string, string>
                    {
                        ["Content-Type"] = "application/json",
                        ["Access-Control-Allow-Origin"] = "*"
                    },
                    Body = JsonHelper.Serialize(new ApiResponse<StartLevel3ReviewSessionResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = response.Message,
                        Timestamp = DateTime.UtcNow
                    })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level3Handler] Error starting Level 3 session: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Headers = new Dictionary<string, string>
                    {
                        ["Content-Type"] = "application/json",
                        ["Access-Control-Allow-Origin"] = "*"
                    },
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = $"Internal server error: {ex.Message}",
                        Timestamp = DateTime.UtcNow
                    })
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
                // Parse request body
                var requestBody = JsonHelper.Deserialize<SubmitLevel3ResponseRequest>(request.Body ?? "{}");

                // Validate required fields
                if (string.IsNullOrEmpty(requestBody.SessionId) ||
                    string.IsNullOrEmpty(requestBody.AtomId) ||
                    string.IsNullOrEmpty(requestBody.UserAnswer))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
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

                context.Logger.LogInformation($"Processing Level 3 response submission for session: {requestBody.SessionId}, atom: {requestBody.AtomId}");

                var response = await _level3ReviewSessionService.SubmitLevel3ResponseAsync(requestBody, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<SubmitLevel3ResponseResponse>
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
                    Body = JsonHelper.Serialize(new ApiResponse<object>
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
            string path,
            APIGatewayHttpApiV2ProxyRequest request,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level3Handler] Getting Level 3 question");
                context.Logger.LogInformation($"[Level3Handler] Request method: {request.RequestContext?.Http?.Method}");
                context.Logger.LogInformation($"[Level3Handler] Request path: {path}");
                context.Logger.LogInformation($"[Level3Handler] Request body: {request.Body}");

                // Extract sessionId from URL path (like Level 1 and Level 2)
                var sessionId = ExtractSessionIdFromPath(path);
                if (string.IsNullOrEmpty(sessionId))
                {
                    // Fallback: try to get sessionId from request body (for backward compatibility)
                    context.Logger.LogInformation($"[Level3Handler] SessionId not found in path, trying request body");
                }

                string atomId = null;
                string questionType = null;
                string userId = null;

                if (!string.IsNullOrEmpty(request.Body))
                {
                    try
                    {
                        context.Logger.LogInformation($"[Level3Handler] Parsing request body: {request.Body}");

                        if (string.IsNullOrEmpty(sessionId))
                        {
                            // Direct endpoint: expect sessionId in request body
                            var bodyRequest = JsonHelper.Deserialize<GetLevel3QuestionRequest>(request.Body);
                            if (bodyRequest != null)
                            {
                                sessionId = bodyRequest.SessionId;
                                atomId = bodyRequest.AtomId;
                                questionType = bodyRequest.QuestionType;
                                userId = bodyRequest.UserId; // Get userId from request body
                                context.Logger.LogInformation($"[Level3Handler] Parsed from full request: sessionId: {sessionId}, atomId: {atomId}, questionType: {questionType}, userId: {userId}");
                            }
                        }
                        else
                        {
                            // Session-based endpoint: sessionId from URL, atomId and userId from request body
                            var bodyRequest = JsonHelper.Deserialize<Level3QuestionRequestBody>(request.Body);
                            if (bodyRequest != null)
                            {
                                atomId = bodyRequest.AtomId;
                                questionType = bodyRequest.QuestionType;
                                userId = bodyRequest.UserId; // Get userId from request body
                                context.Logger.LogInformation($"[Level3Handler] Parsed from session-based request: sessionId: {sessionId} (from URL), atomId: {atomId}, questionType: {questionType}, userId: {userId}");
                            }
                        }

                        if (string.IsNullOrEmpty(sessionId) || string.IsNullOrEmpty(atomId))
                        {
                            context.Logger.LogWarning($"[Level3Handler] Missing parameters after parsing: sessionId={sessionId}, atomId={atomId}");
                        }
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[Level3Handler] Failed to parse request body: {ex.Message}");
                        context.Logger.LogError($"[Level3Handler] Request body content: {request.Body}");
                        context.Logger.LogError($"[Level3Handler] Exception details: {ex}");

                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 400,
                            Body = JsonHelper.Serialize(new ApiResponse<object>
                            {
                                Success = false,
                                Message = $"Failed to parse request body: {ex.Message}"
                            }),
                            Headers = new Dictionary<string, string>
                            {
                                { "Content-Type", "application/json" },
                                { "Access-Control-Allow-Origin", "*" }
                            }
                        };
                    }
                }

                if (string.IsNullOrEmpty(sessionId) || string.IsNullOrEmpty(atomId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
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

                context.Logger.LogInformation($"Processing Level 3 question request for session: {sessionId}, atom: {atomId}");

                // Extract user ID from JWT token, but allow fallback to request body
                var jwtUserId = ExtractUserIdFromJwt(request, context);

                // Use JWT user ID if available, otherwise use the user ID from request body
                userId = !string.IsNullOrEmpty(jwtUserId)
                    ? jwtUserId
                    : userId;

                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError("Unable to extract user ID from JWT or request body for Level 3 question request");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "User ID required (provide in request body or JWT token)"
                        }),
                        Headers = new Dictionary<string, string>
                        {
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" }
                        }
                    };
                }

                context.Logger.LogInformation($"[Level3Handler] Using userId: {userId} for question generation");

                var requestBody = new GetLevel3QuestionRequest
                {
                    SessionId = sessionId,
                    AtomId = atomId,
                    QuestionType = questionType,
                    UseRAGContext = true,
                    RegenerateQuestion = false,
                    UserId = userId // Add userId to the request
                };

                var response = await _level3ReviewSessionService.GetLevel3QuestionAsync(requestBody, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<GetLevel3QuestionResponse>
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
                context.Logger.LogError($"[Level3Handler] Exception details: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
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
                var sessionId = AuthHelper.GetValueOrDefault(request.QueryStringParameters, "sessionId");

                if (string.IsNullOrEmpty(sessionId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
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

                context.Logger.LogInformation($"Processing Level 3 session end for session: {sessionId}");

                // For consistency with Level 1 and Level 2, we'll pass null for userId since it's not required
                var response = await _level3ReviewSessionService.EndLevel3SessionAsync(sessionId, null, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<EndLevel3SessionResponse>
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
                    Body = JsonHelper.Serialize(new ApiResponse<object>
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
                // For consistency with Level 1 and Level 2, we'll pass null for userId since it's not required
                var response = await _level3ReviewSessionService.GetLevel3SessionStatusAsync(null, context);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<StartLevel3ReviewSessionResponse>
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
                    Body = JsonHelper.Serialize(new ApiResponse<object>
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
                while (payload.Length % 4 != 0)
                {
                    payload += "=";
                }

                var payloadBytes = Convert.FromBase64String(payload);
                var payloadJson = System.Text.Encoding.UTF8.GetString(payloadBytes);

                context.Logger.LogInformation($"JWT payload: {payloadJson}");

                // Parse JSON to extract user ID - use Newtonsoft.Json for JWT parsing (same as Level 1)
                // JWT payloads use standard claim names, not camelCase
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

        private async Task<StartLevel3ReviewSessionResponse> GetLevel3SessionStatusAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level3Handler] Getting Level 3 session status for session: {sessionId}");

            try
            {
                // Use the service method to get session data by session ID
                return await _level3ReviewSessionService.GetLevel3SessionByIdAsync(sessionId, context);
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
                Body = JsonHelper.Serialize(new ApiResponse<T>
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
                Body = JsonHelper.Serialize(new ApiResponse<object>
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
