using System;
using System.IO;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.AspNetCore.WebUtilities;
using NoteManagementFunction.Services;
using Newtonsoft.Json;
using System.Text;

namespace NoteManagementFunction.Handlers
{
    public class UploadImageHandler
    {
        private readonly ImageUploadService _imageUploadService;

        public UploadImageHandler()
        {
            _imageUploadService = new ImageUploadService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var contentType = request.Headers != null && request.Headers.TryGetValue("content-type", out var ct) ? ct : null;
                if (string.IsNullOrEmpty(contentType) || !contentType.StartsWith("multipart/form-data"))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "Content-Type must be multipart/form-data"
                    };
                }

                var boundary = GetBoundary(contentType);
                if (boundary == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "Missing boundary in Content-Type"
                    };
                }

                var bodyBytes = Convert.FromBase64String(request.Body); // Lambda proxy integration gửi base64
                var reader = new MultipartReader(boundary, new MemoryStream(bodyBytes));
                MultipartSection section;
                byte[] fileBytes = null;
                string fileName = null;
                while ((section = await reader.ReadNextSectionAsync()) != null)
                {
                    var contentDisposition = section.ContentDisposition;
                    if (contentDisposition != null && contentDisposition.Contains("filename"))
                    {
                        fileName = GetFileName(contentDisposition);
                        using (var ms = new MemoryStream())
                        {
                            await section.Body.CopyToAsync(ms);
                            fileBytes = ms.ToArray();
                        }
                        break;
                    }
                }
                if (fileBytes == null || fileName == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "No file found in form-data"
                    };
                }
                var url = await _imageUploadService.UploadImageAsync(fileBytes, fileName);
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new { success = true, url })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogLine($"Error uploading image: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new { success = false, message = ex.Message })
                };
            }
        }

        private string GetBoundary(string contentType)
        {
            var elements = contentType.Split(';');
            foreach (var element in elements)
            {
                var trimmed = element.Trim();
                if (trimmed.StartsWith("boundary="))
                {
                    return trimmed.Substring("boundary=".Length);
                }
            }
            return null;
        }

        private string GetFileName(string contentDisposition)
        {
            var fileNamePart = contentDisposition.Split(';').FirstOrDefault(x => x.Trim().StartsWith("filename="));
            if (fileNamePart != null)
            {
                var fileName = fileNamePart.Split('=')[1].Trim('"');
                return fileName;
            }
            return null;
        }
    }
} 