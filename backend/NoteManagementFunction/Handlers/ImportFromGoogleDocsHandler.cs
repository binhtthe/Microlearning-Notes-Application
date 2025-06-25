using System;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;

namespace NoteManagementFunction.Handlers
{
    public class ImportFromGoogleDocsHandler
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var body = JsonDocument.Parse(request.Body);
                var root = body.RootElement;
                if (!root.TryGetProperty("accessToken", out var accessTokenElem) ||
                    !root.TryGetProperty("documentId", out var documentIdElem))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "Missing accessToken or documentId"
                    };
                }
                var accessToken = accessTokenElem.GetString();
                var documentId = documentIdElem.GetString();
                if (string.IsNullOrEmpty(accessToken) || string.IsNullOrEmpty(documentId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "accessToken and documentId are required"
                    };
                }

                using var httpClient = new HttpClient();
                httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
                // Use Google Drive API to export as HTML
                var url = $"https://www.googleapis.com/drive/v3/files/{documentId}/export?mimeType=text/html";
                var response = await httpClient.GetAsync(url);
                if (!response.IsSuccessStatusCode)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)response.StatusCode,
                        Body = $"Failed to export Google Doc as HTML: {await response.Content.ReadAsStringAsync()}"
                    };
                }
                var html = await response.Content.ReadAsStringAsync();
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = System.Text.Json.JsonSerializer.Serialize(new { success = true, content = html, format = "html" })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogLine($"Error importing Google Doc: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = System.Text.Json.JsonSerializer.Serialize(new { success = false, message = ex.Message })
                };
            }
        }

        // Hàm parse nội dung Google Docs JSON thành text
        private string ExtractTextFromGoogleDoc(JsonDocument doc)
        {
            var text = string.Empty;
            if (doc.RootElement.TryGetProperty("body", out var body) &&
                body.TryGetProperty("content", out var contentArr) &&
                contentArr.ValueKind == JsonValueKind.Array)
            {
                foreach (var elem in contentArr.EnumerateArray())
                {
                    if (elem.TryGetProperty("paragraph", out var para) &&
                        para.TryGetProperty("elements", out var elements) &&
                        elements.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var el in elements.EnumerateArray())
                        {
                            if (el.TryGetProperty("textRun", out var textRun) &&
                                textRun.TryGetProperty("content", out var content))
                            {
                                text += content.GetString();
                            }
                        }
                        text += "\n\n"; // Add double newline after each paragraph
                    }
                }
            }
            return text;
        }
    }
} 