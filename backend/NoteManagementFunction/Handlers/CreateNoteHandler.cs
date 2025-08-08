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
        private readonly HybridTitleGenerationService _titleGenerationService;
        private NotificationIntegrationService? _notificationService;
        private readonly HttpClient _httpClient;
        private ILambdaLogger? _logger;

        public CreateNoteHandler(
            NoteService noteService,
            TextExtractionService textExtractionService,
            HybridTitleGenerationService titleGenerationService,
            HttpClient httpClient = null)
        {
            _noteService = noteService;
            _textExtractionService = textExtractionService;
            _titleGenerationService = titleGenerationService ?? throw new ArgumentNullException(nameof(titleGenerationService));
            _httpClient = httpClient ?? new HttpClient();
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

                // Check if content is provided (content is required, title can be auto-generated)
                if (string.IsNullOrWhiteSpace(createRequest.Content))
                {
                    _logger.LogError("Missing required content field");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Content is required",
                            Error = "Missing required content field"
                        }),
                        Headers = GetCorsHeaders()
                    };
                }

                // Auto-generate title if not provided or not meaningful
                _logger.LogInformation($"[TITLE DEBUG] Starting title generation check...");
                _logger.LogInformation($"[TITLE DEBUG] Original title: '{createRequest.Title}'");
                _logger.LogInformation($"[TITLE DEBUG] Title is null/empty: {string.IsNullOrWhiteSpace(createRequest.Title)}");
                _logger.LogInformation($"[TITLE DEBUG] Title generation service available: {_titleGenerationService != null}");

                var isMeaningful = _titleGenerationService.IsMeaningfulTitle(createRequest.Title);
                _logger.LogInformation($"[TITLE DEBUG] IsMeaningfulTitle result: {isMeaningful}");

                if (string.IsNullOrWhiteSpace(createRequest.Title) || !isMeaningful)
                {
                    _logger.LogInformation("[TITLE DEBUG] Starting title generation...");

                    var options = new TitleGenerationOptions
                    {
                        ContentType = "note",
                        AllowAI = true,
                        UseHybridApproach = true
                    };

                    try
                    {
                        var generatedTitle = await _titleGenerationService.GenerateTitleAsync(createRequest.Content, options);
                        _logger.LogInformation($"[TITLE DEBUG] Generated title: '{generatedTitle}'");
                        _logger.LogInformation($"Auto-generated note title: '{generatedTitle}' from content");
                        createRequest.Title = generatedTitle;
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError($"[TITLE DEBUG] Title generation failed: {ex.Message}");
                        _logger.LogError($"[TITLE DEBUG] Exception details: {ex}");
                    }
                }
                else
                {
                    _logger.LogInformation("[TITLE DEBUG] Title is meaningful, skipping generation");
                }

                // Authentication disabled - proceeding with note creation
                _logger.LogInformation("Creating note in open access mode");
                _logger.LogInformation($"UserId from request: {createRequest.UserId ?? "null (will use 'anonymous')"}");

                _logger.LogInformation($"Creating note with title: {createRequest.Title}, content length: {createRequest.Content.Length}");
                var note = await _noteService.CreateNoteAsync(createRequest);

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