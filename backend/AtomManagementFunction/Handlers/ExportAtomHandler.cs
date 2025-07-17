using System;
using System.IO;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services; // Reuse ExportService
using System.Net;
using System.Text.Json;
using System.Net.Http;
using System.Text;

namespace AtomManagementFunction.Handlers
{
    public class ExportAtomHandler
    {
        private readonly AtomRepository _atomRepository;
        private readonly ExportService _exportService;
        public ExportAtomHandler(AtomRepository atomRepository)
        {
            _atomRepository = atomRepository;
            _exportService = new ExportService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { success = false, message = "Request body is required" })
                    };
                }
                var exportRequest = JsonSerializer.Deserialize<AtomRequests.ExportAtomRequest>(request.Body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (exportRequest == null || string.IsNullOrEmpty(exportRequest.AtomId) || string.IsNullOrEmpty(exportRequest.Format))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { success = false, message = "Missing atomId or format." })
                    };
                }
                var atom = await _atomRepository.GetByIdAsync(exportRequest.AtomId);
                if (atom == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonSerializer.Serialize(new { success = false, message = "Atom not found." })
                    };
                }
                string fileName = $"{SanitizeFileName(atom.Title ?? "atom")}.{exportRequest.Format.ToLower()}";
                if (exportRequest.Format.ToLower() == "docx")
                {
                    var fileBytes = _exportService.ExportToWord(atom.Title, atom.Content);
                    var response = new AtomResponses.ExportAtomResponse
                    {
                        FileName = fileName,
                        FileBase64 = Convert.ToBase64String(fileBytes),
                        ContentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    };
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonSerializer.Serialize(response),
                        Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else if (exportRequest.Format.ToLower() == "pdf")
                {
                    var fileBytes = _exportService.ExportToPdf(atom.Title, atom.Content);
                    var response = new AtomResponses.ExportAtomResponse
                    {
                        FileName = fileName,
                        FileBase64 = Convert.ToBase64String(fileBytes),
                        ContentType = "application/pdf"
                    };
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonSerializer.Serialize(response),
                        Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else if (exportRequest.Format.ToLower() == "gdocs")
                {
                    if (string.IsNullOrEmpty(exportRequest.AccessToken))
                    {
                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 400,
                            Body = JsonSerializer.Serialize(new { success = false, message = "Missing accessToken for Google Docs export." })
                        };
                    }
                    // Create Google Doc and insert atom content as plain text
                    var httpClient = new HttpClient();
                    httpClient.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", exportRequest.AccessToken);
                    var docCreateBody = new { title = atom.Title ?? "Exported Atom" };
                    var createDocResp = await httpClient.PostAsync(
                        "https://docs.googleapis.com/v1/documents",
                        new StringContent(JsonSerializer.Serialize(docCreateBody), Encoding.UTF8, "application/json")
                    );
                    if (!createDocResp.IsSuccessStatusCode)
                    {
                        var err = await createDocResp.Content.ReadAsStringAsync();
                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 500,
                            Body = JsonSerializer.Serialize(new { success = false, message = $"Failed to create Google Doc: {err}" })
                        };
                    }
                    var docJson = await createDocResp.Content.ReadAsStringAsync();
                    var docObj = System.Text.Json.JsonDocument.Parse(docJson);
                    var documentId = docObj.RootElement.GetProperty("documentId").GetString();
                    // Insert content (plain text, preserve line breaks)
                    string plainText = HtmlToPlainTextWithLineBreaks(atom.Content);
                    var insertReq = new
                    {
                        requests = new[]
                        {
                            new {
                                insertText = new {
                                    location = new { index = 1 },
                                    text = plainText
                                }
                            }
                        }
                    };
                    var batchUpdateResp = await httpClient.PostAsync(
                        $"https://docs.googleapis.com/v1/documents/{documentId}:batchUpdate",
                        new StringContent(JsonSerializer.Serialize(insertReq), Encoding.UTF8, "application/json")
                    );
                    if (!batchUpdateResp.IsSuccessStatusCode)
                    {
                        var err = await batchUpdateResp.Content.ReadAsStringAsync();
                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 500,
                            Body = JsonSerializer.Serialize(new { success = false, message = $"Failed to insert content: {err}" })
                        };
                    }
                    var docUrl = $"https://docs.google.com/document/d/{documentId}/edit";
                    var response = new AtomResponses.ExportAtomResponse
                    {
                        Url = docUrl
                    };
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonSerializer.Serialize(response),
                        Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonSerializer.Serialize(new { success = false, message = "Invalid format. Only 'docx', 'pdf', or 'gdocs' are supported." })
                    };
                }
            }
            catch (Exception ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new { success = false, message = "Internal server error", error = ex.Message })
                };
            }
        }

        private string SanitizeFileName(string name)
        {
            foreach (var c in System.IO.Path.GetInvalidFileNameChars())
                name = name.Replace(c, '_');
            return name;
        }

        // Helper: Convert HTML to plain text, preserving line breaks for <br>, <p>, <div>
        private string HtmlToPlainTextWithLineBreaks(string html)
        {
            if (string.IsNullOrEmpty(html)) return string.Empty;
            // Replace <br>, <br/>, <br /> with \n
            string text = System.Text.RegularExpressions.Regex.Replace(html, @"<br\s*/?>", "\n", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            // Replace <p> and <div> with \n
            text = System.Text.RegularExpressions.Regex.Replace(text, @"</?(p|div)[^>]*>", "\n", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            // Remove all other HTML tags
            text = System.Text.RegularExpressions.Regex.Replace(text, @"<[^>]+>", string.Empty);
            // Decode HTML entities
            text = System.Net.WebUtility.HtmlDecode(text);
            // Normalize multiple newlines
            text = System.Text.RegularExpressions.Regex.Replace(text, "\n{2,}", "\n");
            return text.Trim();
        }
    }
} 