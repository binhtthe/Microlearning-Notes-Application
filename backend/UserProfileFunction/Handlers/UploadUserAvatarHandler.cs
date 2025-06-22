using System;
using System.IO;
using System.Net;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.S3;
using Amazon.S3.Transfer;
using Microsoft.AspNetCore.WebUtilities;

namespace UserProfileFunction.Handlers
{
    public class UploadUserAvatarHandler
    {
        private readonly string _bucketName = "micronotes-avatar";
        private readonly IAmazonS3 _s3Client;

        public UploadUserAvatarHandler()
        {
            _s3Client = new AmazonS3Client();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogLine($"[UploadAvatar] Nhận request với headers: {string.Join(", ", request.Headers.Select(h => h.Key + ":" + h.Value))}");
                if (!request.Headers.TryGetValue("content-type", out var contentType))
                    contentType = request.Headers.FirstOrDefault(x => x.Key.ToLower() == "content-type").Value;
                context.Logger.LogLine($"[UploadAvatar] Content-Type: {contentType}");
                if (string.IsNullOrEmpty(contentType) || !contentType.StartsWith("multipart/form-data"))
                {
                    context.Logger.LogLine("[UploadAvatar] Sai Content-Type");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = "Content-Type must be multipart/form-data"
                    };
                }
                var boundary = contentType.Split("boundary=").Last();
                var bodyBytes = Convert.FromBase64String(request.Body);
                var reader = new MultipartReader(boundary, new MemoryStream(bodyBytes));
                MultipartSection section;
                byte[] fileBytes = null;
                string fileName = null;
                string fileType = null;
                while ((section = await reader.ReadNextSectionAsync()) != null)
                {
                    var contentDisposition = section.ContentDisposition;
                    if (contentDisposition != null && contentDisposition.Contains("filename"))
                    {
                        fileName = contentDisposition.Split("filename=").Last().Trim('"');
                        fileType = Path.GetExtension(fileName).ToLower();
                        using var ms = new MemoryStream();
                        await section.Body.CopyToAsync(ms);
                        fileBytes = ms.ToArray();
                        context.Logger.LogLine($"[UploadAvatar] Đã đọc file: {fileName}, size: {fileBytes.Length}");
                        break;
                    }
                }
                if (fileBytes == null || string.IsNullOrEmpty(fileType))
                {
                    context.Logger.LogLine("[UploadAvatar] Không tìm thấy file trong request");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = "No file uploaded."
                    };
                }
                // Tạo key duy nhất cho file
                var key = $"avatars/{Guid.NewGuid()}{fileType}";
                using var uploadStream = new MemoryStream(fileBytes);
                var uploadRequest = new TransferUtilityUploadRequest
                {
                    InputStream = uploadStream,
                    Key = key,
                    BucketName = _bucketName,
                    ContentType = GetMimeType(fileType)
                };
                var transferUtility = new TransferUtility(_s3Client);
                context.Logger.LogLine($"[UploadAvatar] Bắt đầu upload lên S3 bucket: {_bucketName}, key: {key}");
                await transferUtility.UploadAsync(uploadRequest);
                var url = $"https://{_bucketName}.s3.amazonaws.com/{key}";
                context.Logger.LogLine($"[UploadAvatar] Upload thành công, url: {url}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = System.Text.Json.JsonSerializer.Serialize(new { success = true, url })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogLine($"[UploadAvatar][ERROR] {ex.ToString()}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.InternalServerError,
                    Body = System.Text.Json.JsonSerializer.Serialize(new { success = false, message = ex.Message })
                };
            }
        }

        private string GetMimeType(string ext)
        {
            return ext switch
            {
                ".jpg" or ".jpeg" => "image/jpeg",
                ".png" => "image/png",
                ".gif" => "image/gif",
                _ => "application/octet-stream"
            };
        }
    }
} 