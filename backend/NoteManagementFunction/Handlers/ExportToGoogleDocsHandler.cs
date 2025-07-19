using System;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Repositories;
using NoteManagementFunction.Services;
using Common.Requests;
using System.Text.RegularExpressions;

namespace NoteManagementFunction.Handlers
{
    public class ExportToGoogleDocsHandler
    {
        private readonly NoteService _noteService;
        public ExportToGoogleDocsHandler()
        {
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            _noteService = new NoteService(
                new NoteRepository(dynamoDb),
                new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index"),
                new AtomRepository(dynamoDb),
                new NoteCommentRepository(dynamoDb)
            );
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(ExportToGoogleDocsRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[DEBUG] ExportToGoogleDocsHandler.Handle - NoteId: {request?.NoteId}, AccessToken: {request?.AccessToken}");
            if (string.IsNullOrEmpty(request.NoteId) || string.IsNullOrEmpty(request.AccessToken))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = "Missing noteId or accessToken."
                };
            }

            var note = !string.IsNullOrEmpty(request.UserId)
                ? await _noteService.GetNoteByIdAsync(request.NoteId, request.UserId)
                : await _noteService.GetNoteByIdAsync(request.NoteId);
            if (note == null)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = "Note not found."
                };
            }

            // Gọi Google Docs API để tạo tài liệu mới
            var httpClient = new HttpClient();
            httpClient.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", request.AccessToken);

            var docCreateBody = new
            {
                title = note.Title ?? "Exported Note"
            };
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
                    Body = $"Failed to create Google Doc: {err}"
                };
            }
            var docJson = await createDocResp.Content.ReadAsStringAsync();
            var docObj = JsonDocument.Parse(docJson);
            var documentId = docObj.RootElement.GetProperty("documentId").GetString();


            // Convert HTML to plain text, preserving line breaks
            string plainText = HtmlToPlainTextWithLineBreaks(note.Content);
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
                    Body = $"Failed to insert content: {err}"
                };
            }

            // Trả về link Google Docs
            var docUrl = $"https://docs.google.com/document/d/{documentId}/edit";
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonSerializer.Serialize(new { url = docUrl }),
                Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        // Helper: Convert HTML to plain text, preserving line breaks for <br>, <p>, <div>
        private string HtmlToPlainTextWithLineBreaks(string html)
        {
            if (string.IsNullOrEmpty(html)) return string.Empty;
            // Replace <br>, <br/>, <br /> with \n
            string text = Regex.Replace(html, @"<br\s*/?>", "\n", RegexOptions.IgnoreCase);
            // Replace <p> and <div> with \n
            text = Regex.Replace(text, @"</?(p|div)[^>]*>", "\n", RegexOptions.IgnoreCase);
            // Remove all other HTML tags
            text = Regex.Replace(text, @"<[^>]+>", string.Empty);
            // Decode HTML entities
            text = System.Net.WebUtility.HtmlDecode(text);
            // Normalize multiple newlines
            text = Regex.Replace(text, "\n{2,}", "\n");
            return text.Trim();
        }
    }
} 