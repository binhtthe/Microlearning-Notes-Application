using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using Common.Services;
using Common.Models;
using Common.Repositories;

namespace NoteManagementFunction.Handlers
{
    public class AuthorizationHandler
    {
        private readonly AuthorizationService _authorizationService;
        private readonly IUserRepository _userRepository;
        private readonly INoteRepository _noteRepository;
        private readonly ILambdaLogger _logger;
        private readonly string _jwtSecret;

        public AuthorizationHandler(
            AuthorizationService authorizationService,
            IUserRepository userRepository,
            INoteRepository noteRepository,
            ILambdaContext context,
            string jwtSecret)
        {
            _authorizationService = authorizationService;
            _userRepository = userRepository;
            _noteRepository = noteRepository;
            _logger = context.Logger;
            _jwtSecret = jwtSecret;
        }

        /// <summary>
        /// Kiểm tra quyền tạo note
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> CheckCreatePermissionAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                _logger.LogInformation("Checking note creation authorization");

                if (string.IsNullOrEmpty(request.Body))
                {
                    _logger.LogError("Request body is empty");
                    return BuildErrorResponse(400, "Request body is required", "Empty request body");
                }

                CheckAuthorizationRequest authRequest;
                try
                {
                    authRequest = JsonHelper.Deserialize<CheckAuthorizationRequest>(request.Body);
                }
                catch (Exception ex)
                {
                    _logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return BuildErrorResponse(400, "Invalid JSON format", ex.Message);
                }

                if (authRequest == null || string.IsNullOrEmpty(authRequest.UserId))
                {
                    _logger.LogError("Invalid authorization request");
                    return BuildErrorResponse(400, "User ID is required", "Missing user ID");
                }

                // Kiểm tra quyền tạo note
                var (canCreate, message) = await _authorizationService.CanCreateNoteAsync(authRequest.UserId);

                // Lấy thông tin giới hạn nếu có thể
                var user = await _userRepository.GetByIdAsync(authRequest.UserId);
                var limits = user != null ? await GetUserLimitsInfo(user, authRequest.UserId) : null;

                var response = new AuthorizationCheckResponse
                {
                    CanCreate = canCreate,
                    Message = message,
                    Limits = limits
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<AuthorizationCheckResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = canCreate ? "User can create notes" : "User cannot create notes"
                    }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError($"Unexpected error in AuthorizationHandler: {ex.Message}");
                _logger.LogError($"Stack trace: {ex.StackTrace}");
                return BuildErrorResponse(500, "Internal server error", ex.Message);
            }
        }

        /// <summary>
        /// Lấy thông tin giới hạn của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserLimitsAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                _logger.LogInformation("Getting user limits");

                if (string.IsNullOrEmpty(request.Body))
                {
                    _logger.LogError("Request body is empty");
                    return BuildErrorResponse(400, "Request body is required", "Empty request body");
                }

                CheckAuthorizationRequest authRequest;
                try
                {
                    authRequest = JsonHelper.Deserialize<CheckAuthorizationRequest>(request.Body);
                }
                catch (Exception ex)
                {
                    _logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return BuildErrorResponse(400, "Invalid JSON format", ex.Message);
                }

                if (authRequest == null || string.IsNullOrEmpty(authRequest.UserId))
                {
                    _logger.LogError("Invalid authorization request");
                    return BuildErrorResponse(400, "User ID is required", "Missing user ID");
                }

                // Lấy thông tin user
                var user = await _userRepository.GetByIdAsync(authRequest.UserId);
                if (user == null)
                {
                    return BuildErrorResponse(404, "User not found", "User does not exist");
                }

                var limits = await GetUserLimitsInfo(user, authRequest.UserId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<UserLimitsResponse>
                    {
                        Success = true,
                        Data = limits,
                        Message = "User limits retrieved successfully"
                    }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError($"Unexpected error in GetUserLimitsAsync: {ex.Message}");
                _logger.LogError($"Stack trace: {ex.StackTrace}");
                return BuildErrorResponse(500, "Internal server error", ex.Message);
            }
        }

        /// <summary>
        /// Lấy thông tin giới hạn chi tiết của user
        /// </summary>
        private async Task<UserLimitsResponse> GetUserLimitsInfo(User user, string userId)
        {
            var userRole = user.Role?.ToLowerInvariant();
            var currentNoteCount = await _noteRepository.GetCountAsync(userId, includeArchived: true);

            if (userRole == "premium")
            {
                return new UserLimitsResponse
                {
                    MaxNotes = int.MaxValue,
                    IsUnlimited = true,
                    CurrentNoteCount = currentNoteCount,
                    RemainingNotes = int.MaxValue,
                    UserRole = user.Role,
                    TotalNotesCreated = user.TotalNotesCreated,
                    LifetimeLimitReached = false,
                    QuotaResetAt = user.QuotaResetAt
                };
            }

            if (userRole == "basic")
            {
                var maxNotes = 20;
                var remainingNotes = Math.Max(0, maxNotes - user.TotalNotesCreated);
                var lifetimeLimitReached = user.TotalNotesCreated >= maxNotes;

                return new UserLimitsResponse
                {
                    MaxNotes = maxNotes,
                    IsUnlimited = false,
                    CurrentNoteCount = currentNoteCount,
                    RemainingNotes = remainingNotes,
                    UserRole = user.Role,
                    TotalNotesCreated = user.TotalNotesCreated,
                    LifetimeLimitReached = lifetimeLimitReached,
                    QuotaResetAt = user.QuotaResetAt
                };
            }

            return new UserLimitsResponse
            {
                MaxNotes = 0,
                IsUnlimited = false,
                CurrentNoteCount = currentNoteCount,
                RemainingNotes = 0,
                UserRole = user.Role,
                TotalNotesCreated = user.TotalNotesCreated,
                LifetimeLimitReached = true,
                QuotaResetAt = user.QuotaResetAt
            };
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

    public class CheckAuthorizationRequest
    {
        public string UserId { get; set; }
    }

    public class AuthorizationCheckResponse
    {
        public bool CanCreate { get; set; }
        public string Message { get; set; }
        public UserLimitsResponse Limits { get; set; }
    }

    public class UserLimitsResponse
    {
        public int MaxNotes { get; set; }
        public bool IsUnlimited { get; set; }
        public int CurrentNoteCount { get; set; }
        public int RemainingNotes { get; set; }
        public string UserRole { get; set; }
        public int TotalNotesCreated { get; set; }
        public bool LifetimeLimitReached { get; set; }
        public DateTime? QuotaResetAt { get; set; }
    }
} 