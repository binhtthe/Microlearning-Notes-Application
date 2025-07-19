using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using NoteManagementFunction.Services;
using System.Net;
using System.Text.Json;

namespace NoteManagementFunction.Handlers
{
    public class UploadCommentHandler
    {
        private readonly CommentUploadService _uploadService;

        public UploadCommentHandler(CommentUploadService uploadService)
        {
            _uploadService = uploadService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> GenerateUploadUrl(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            await Task.CompletedTask; // To keep the method async
            try
            {
                var requestBody = JsonSerializer.Deserialize<GenerateUploadUrlRequest>(request.Body!);
                if (string.IsNullOrEmpty(requestBody?.FileName) || string.IsNullOrEmpty(requestBody?.ContentType))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = "Missing FileName or ContentType"
                    };
                }

                var url = _uploadService.GeneratePresignedUrl(requestBody.FileName, requestBody.ContentType);

                var responseBody = JsonSerializer.Serialize(new { uploadUrl = url });

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = responseBody,
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" } // Optional: CORS
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UploadCommentHandler] Error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.InternalServerError,
                    Body = "Failed to generate upload URL"
                };
            }
        }

        private class GenerateUploadUrlRequest
        {
            public string FileName { get; set; } = default!;
            public string ContentType { get; set; } = default!;
        }
    }
}
