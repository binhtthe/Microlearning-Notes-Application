using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class CreateNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly ILambdaLogger _logger;

        public CreateNoteHandler(NoteService noteService, ILambdaContext context)
        {
            _noteService = noteService;
            _logger = context.Logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            try
            {
                _logger.LogInformation("Creating new note");
                _logger.LogInformation($"Request body: {request.Body}");
                _logger.LogInformation($"UserId from JWT: {userId}");

                if (string.IsNullOrEmpty(request.Body))
                {
                    _logger.LogError("Request body is empty");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Request body is required",
                            Error = "Empty request body"
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                CreateNoteRequest createRequest;
                try
                {
                    createRequest = JsonHelper.Deserialize<CreateNoteRequest>(request.Body);
                }
                catch (Exception ex)
                {
                    _logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Invalid JSON format",
                            Error = ex.Message
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                if (createRequest == null)
                {
                    _logger.LogError("Deserialized request is null");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Invalid request data",
                            Error = "Request data is null"
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                if (string.IsNullOrWhiteSpace(createRequest.Title) || string.IsNullOrWhiteSpace(createRequest.Content))
                {
                    _logger.LogError($"Missing required fields - Title: {!string.IsNullOrWhiteSpace(createRequest.Title)}, Content: {!string.IsNullOrWhiteSpace(createRequest.Content)}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Title and Content are required",
                            Error = "Missing required fields"
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                // Use userId from request body if available, otherwise use from JWT/header
                var effectiveUserId = !string.IsNullOrEmpty(createRequest.UserId) ? createRequest.UserId : userId;
                _logger.LogInformation($"Using effective userId: {effectiveUserId}");

                if (string.IsNullOrEmpty(effectiveUserId))
                {
                    _logger.LogError("No valid userId available");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 401,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Authentication required",
                            Error = "No valid user ID found"
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation($"Creating note with title: {createRequest.Title}, content length: {createRequest.Content.Length}");
                var note = await _noteService.CreateNoteAsync(createRequest, effectiveUserId);

                if (note == null)
                {
                    _logger.LogError("Note service returned null");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 500,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Failed to create note",
                            Error = "Note service returned null"
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation($"Note created successfully with ID: {note.NoteId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 201,
                    Body = JsonHelper.Serialize(new ApiResponse<NoteResponse>
                    {
                        Success = true,
                        Data = note,
                        Message = "Note created successfully"
                    }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError($"Unexpected error in CreateNoteHandler: {ex.Message}");
                _logger.LogError($"Stack trace: {ex.StackTrace}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Internal server error",
                        Error = ex.Message
                    }),
                    Headers = GetCorsHeaders()
                };
            }
        }

        private static Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" }, // In production, replace * with your frontend domain
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,HEAD,OPTIONS,POST,PUT,DELETE" },
                { "Access-Control-Max-Age", "86400" }
            };
        }
    }
}