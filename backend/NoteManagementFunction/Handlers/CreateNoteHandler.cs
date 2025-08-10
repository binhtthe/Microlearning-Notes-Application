using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using Common.Services;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class CreateNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly TextExtractionService _textExtractionService;
        private readonly AuthorizationService _authorizationService;
        private readonly ITitleGenerationService _titleGenerationService;
        private NotificationIntegrationService? _notificationService;
        private readonly HttpClient _httpClient;
        private ILambdaLogger? _logger;
        private readonly string _jwtSecret;

        public CreateNoteHandler(
            NoteService noteService,
            TextExtractionService textExtractionService,
            AuthorizationService authorizationService,
            ITitleGenerationService titleGenerationService,
            HttpClient httpClient,
            ILambdaContext context,
            string jwtSecret)
        {
            _noteService = noteService;
            _textExtractionService = textExtractionService;
            _authorizationService = authorizationService;
            _titleGenerationService = titleGenerationService ?? throw new ArgumentNullException(nameof(titleGenerationService));
            _httpClient = httpClient ?? new HttpClient();
            _jwtSecret = jwtSecret;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            _logger = context.Logger;
            _notificationService = new NotificationIntegrationService(_httpClient, _logger);
            try
            {
                _logger.LogInformation("Creating new note with authorization");
                _logger.LogInformation($"Request body: {request.Body}");
                _logger.LogInformation($"[TITLE SERVICE] Title generation service initialized: {_titleGenerationService != null}");

                if (string.IsNullOrEmpty(request.Body))
                {
                    _logger.LogError("Request body is empty");
                    return BuildErrorResponse(400, "Request body is required", "Empty request body");
                }

                CreateNoteRequest createRequest;
                try
                {
                    createRequest = JsonHelper.Deserialize<CreateNoteRequest>(request.Body);
                }
                catch (Exception ex)
                {
                    _logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return BuildErrorResponse(400, "Invalid JSON format", ex.Message);
                }

                if (createRequest == null)
                {
                    _logger.LogError("Deserialized request is null");
                    return BuildErrorResponse(400, "Invalid request data", "Request data is null");
                }

                // Validate required fields - Content is required, Title can be auto-generated
                if (string.IsNullOrWhiteSpace(createRequest.Content))
                {
                    _logger.LogError("Content is required for note creation");
                    return BuildErrorResponse(400, "Content is required", "Missing required content");
                }

                // Auto-generate title if not provided
                if (string.IsNullOrWhiteSpace(createRequest.Title))
                {
                    _logger.LogInformation("[TITLE SERVICE] Title is empty, attempting auto-generation from content");
                    try
                    {
                        var generatedTitle = await _titleGenerationService.GenerateTitleAsync(createRequest.Content);
                        if (!string.IsNullOrWhiteSpace(generatedTitle))
                        {
                            createRequest.Title = generatedTitle;
                            _logger.LogInformation($"[TITLE SERVICE] Successfully generated title: '{generatedTitle}'");
                        }
                        else
                        {
                            _logger.LogWarning("[TITLE SERVICE] Title generation returned empty result, using fallback");
                            createRequest.Title = "Untitled Note";
                        }
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError($"[TITLE SERVICE] Title generation failed: {ex.Message}");
                        createRequest.Title = "Untitled Note";
                    }
                }

                // ========== AUTHORIZATION LOGIC ==========

                // 1. Extract userId from JWT token
                string userId = ExtractUserIdFromToken(request.Headers);

                if (string.IsNullOrEmpty(userId))
                {
                    _logger.LogError("No valid user ID found in request");
                    return BuildErrorResponse(401, "Unauthorized - Please log in to create notes", "Missing or invalid authentication");
                }

                _logger.LogInformation($"User {userId} attempting to create note");

                // 2. Check if user can create note (role-based authorization)
                var (canCreate, message) = await _authorizationService.CanCreateNoteAsync(userId);

                if (!canCreate)
                {
                    _logger.LogWarning($"User {userId} denied note creation: {message}");
                    return BuildErrorResponse(403, message, "Note creation limit exceeded");
                }

                _logger.LogInformation($"User {userId} authorized to create note");

                // ========== CREATE NOTE ==========

                // Create note with the authenticated userId
                var note = await _noteService.CreateNoteAsync(createRequest, userId);

                if (note == null)
                {
                    _logger.LogError("Note service returned null");
                    return BuildErrorResponse(500, "Failed to create note", "Note service returned null");
                }

                var recordSuccess = await _authorizationService.RecordNoteCreationAsync(userId);
                if (!recordSuccess)
                {
                    _logger.LogWarning($"Failed to record note creation for user {userId}, but note was created successfully");
                    // Note: Không fail request nếu không record được, chỉ log warning
                }

                _logger.LogInformation($"Note created successfully with ID: {note.NoteId} for user: {userId}");

                // Send notification for note creation (async, don't wait for completion)
                _ = Task.Run(async () =>
                {
                    try
                    {
                        await _notificationService.CreateNoteCreatedNotificationAsync(
                            createRequest.UserId,
                            note.NoteId,
                            note.Title);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning($"[CreateNoteHandler] Failed to send note creation notification: {ex.Message}");
                    }
                });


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
                return BuildErrorResponse(500, "Internal server error", ex.Message);
            }
        }

        /// <summary>
        /// Trích xuất userId từ JWT token trong Authorization header
        /// </summary>
        private string ExtractUserIdFromToken(IDictionary<string, string> headers)
        {
            try
            {
                _logger.LogInformation($"JWT_SECRET exists: {!string.IsNullOrEmpty(_jwtSecret)}");

                // Lấy user info từ JWT token
                var userInfo = JwtHelper.GetUserInfoFromRequest(headers, _jwtSecret);

                if (userInfo.HasValue)
                {
                    _logger.LogInformation($"Extracted user info: UserId={userInfo.Value.UserId}, Role={userInfo.Value.Role}");
                    return userInfo.Value.UserId;
                }

                _logger.LogWarning("Failed to extract user info from JWT token");
                return null;
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error extracting user ID from token: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Helper method để tạo error response
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse BuildErrorResponse(int statusCode, string message, string error)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = false,
                    Data = null,
                    Message = message,
                    Error = error
                }),
                Headers = GetCorsHeaders()
            };
        }

        private static Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,HEAD,OPTIONS,POST,PUT,DELETE" },
                { "Access-Control-Max-Age", "86400" }
            };
        }
    }
}