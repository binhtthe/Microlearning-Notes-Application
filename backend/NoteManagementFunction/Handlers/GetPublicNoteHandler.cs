using System.Net;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Responses;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers;

public class GetPublicNoteHandler
{
    private readonly NoteService _noteService;
    private readonly ILambdaLogger _logger;

    public GetPublicNoteHandler(NoteService noteService, ILambdaContext context)
    {
        _noteService = noteService;
        _logger = context.Logger;
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
    {
        try
        {
            if (request.PathParameters == null || !request.PathParameters.TryGetValue("publicId", out var publicId) || string.IsNullOrEmpty(publicId))
            {
                _logger.LogError("Missing publicId from PathParameters");
                return BuildErrorResponse(HttpStatusCode.BadRequest, "Missing publicId", "");
            }

            var result = await _noteService.GetNoteByPublicIdAsync(publicId);
            if (result == null)
            {
                _logger.LogError($"Note not found or not public: {publicId}");
                return BuildErrorResponse(HttpStatusCode.NotFound, "Note not found or not public", null);
            }

            var note = result.Value.Item1;
            var atoms = result.Value.Item2;

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new { note, atoms },
                    Message = "Public note fetched"
                }),
                Headers = GetCorsHeaders()
            };
        }
        catch (Exception ex)
        {
            _logger.LogError($"Unexpected error in GetPublicNoteHandler: {ex.Message}");
            return BuildErrorResponse(HttpStatusCode.InternalServerError, "Internal server error", ex.Message);
        }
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
}
