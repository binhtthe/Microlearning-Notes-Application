using System;
using System.IO;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using NoteManagementFunction.Services;
using Microsoft.AspNetCore.WebUtilities;
using System.Net;
using System.Text;
using System.Linq;

namespace NoteManagementFunction.Handlers
{
    public class ExtractTextFromDocumentHandler
    {
        private readonly TextExtractionService _textExtractionService;

        public ExtractTextFromDocumentHandler()
        {
            _textExtractionService = new TextExtractionService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (!request.Headers.TryGetValue("content-type", out var contentType))
                    contentType = request.Headers.FirstOrDefault(x => x.Key.ToLower() == "content-type").Value;
                if (string.IsNullOrEmpty(contentType) || !contentType.StartsWith("multipart/form-data"))
                {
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
                        break;
                    }
                }
                if (fileBytes == null || string.IsNullOrEmpty(fileType))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = "No file uploaded."
                    };
                }

                string extractedText = null;
                string format = null;
                if (fileType == ".doc" || fileType == ".docx")
                {
                    extractedText = await _textExtractionService.ExtractTextFromWordAsync(fileBytes);
                    format = "html";
                    context.Logger.LogLine($"[IMPORT] Word file detected. Format set to html. Content length: {extractedText?.Length}");
                }
                else if (fileType == ".pdf")
                {
                    extractedText = await _textExtractionService.ExtractTextFromPdfAsync(fileBytes);
                    format = "plain";
                    context.Logger.LogLine($"[IMPORT] PDF file detected. Format set to plain. Content length: {extractedText?.Length}");
                }
                if (extractedText == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = "Unsupported file type. Only .doc, .docx, .pdf are supported."
                    };
                }
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = System.Text.Json.JsonSerializer.Serialize(new { success = true, content = extractedText, format })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogLine($"Error extracting text from document: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.InternalServerError,
                    Body = System.Text.Json.JsonSerializer.Serialize(new { success = false, message = ex.Message })
                };
            }
        }
    }
} 