using System.IdentityModel.Tokens.Jwt;
using System.Net;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers;

public class ShareNoteHandler
{
    private readonly NoteService _noteService;
    private readonly ILambdaLogger _logger;

    public ShareNoteHandler(NoteService noteService, ILambdaContext context)
    {
        _noteService = noteService;
        _logger = context.Logger;
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
    {
        try
        {
            _logger.LogInformation("Sharing note");

            if (string.IsNullOrEmpty(request.Body))
            {
                _logger.LogError("Request body is empty");
                return BuildErrorResponse(HttpStatusCode.BadRequest, "Request body is required", "Empty request body");
            }

            ShareNoteRequest shareRequest;
            try
            {
                shareRequest = JsonHelper.Deserialize<ShareNoteRequest>(request.Body);
            }
            catch (Exception ex)
            {
                _logger.LogError($"Invalid JSON in request body: {ex.Message}");
                return BuildErrorResponse(HttpStatusCode.BadRequest, "Invalid JSON format", ex.Message);
            }

            if (shareRequest == null || string.IsNullOrEmpty(shareRequest.NoteId))
            {
                _logger.LogError("Missing noteId in request");
                return BuildErrorResponse(HttpStatusCode.BadRequest, "Missing noteId", "noteId is null or empty");
            }

            string userId;
            try
            {
                userId = ExtractUserIdFromAuthorizationHeader(request.Headers);
            }
            catch (Exception ex)
            {
                _logger.LogError($"Auth error: {ex.Message}");
                return BuildErrorResponse(HttpStatusCode.Unauthorized, "Unauthorized", ex.Message);
            }

            var publicId = await _noteService.ShareNoteAsync(shareRequest.NoteId, userId, shareRequest.AllowPublicComment);
            if (string.IsNullOrEmpty(publicId))
            {
                _logger.LogError("Forbidden: user does not own note");
                return BuildErrorResponse(HttpStatusCode.Forbidden, "You do not have permission to share this note", null);
            }

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new { publicId },
                    Message = "Note shared successfully"
                }),
                Headers = GetCorsHeaders()
            };
        }
        catch (Exception ex)
        {
            _logger.LogError($"Unexpected error in ShareNoteHandler: {ex.Message}");
            return BuildErrorResponse(HttpStatusCode.InternalServerError, "Internal server error", ex.Message);
        }
    }

    private static string ExtractUserIdFromAuthorizationHeader(IDictionary<string, string>? headers)
    {
        if (headers == null || !headers.TryGetValue("authorization", out var authHeader))
            throw new Exception("Authorization header missing");

        if (!authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            throw new Exception("Invalid authorization header format");

        var token = authHeader.Substring("Bearer ".Length);
        var jwtToken = new JwtSecurityTokenHandler().ReadJwtToken(token);
        return jwtToken.Subject ?? throw new Exception("JWT token missing subject (userId)");
    }

    private static APIGatewayHttpApiV2ProxyResponse BuildErrorResponse(HttpStatusCode statusCode, string message, string? error)
    {
        return new APIGatewayHttpApiV2ProxyResponse
        {
            StatusCode = (int)statusCode,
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

    private static Dictionary<string, string> GetCorsHeaders() => new()
    {
        { "Content-Type", "application/json" },
        { "Access-Control-Allow-Origin", "*" },
        { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
        { "Access-Control-Allow-Methods", "GET,HEAD,OPTIONS,POST,PUT,DELETE" },
        { "Access-Control-Max-Age", "86400" }
    };
} // END
