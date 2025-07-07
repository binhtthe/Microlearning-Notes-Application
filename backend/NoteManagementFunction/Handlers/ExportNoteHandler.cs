using System;
using System.IO;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Microsoft.Extensions.DependencyInjection;
using NoteManagementFunction.Services;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using System.Net;
using System.Text;
using PdfSharpCore.Drawing;
using PdfSharpCore.Pdf;
using Common.Repositories;
using System.Text.Json.Serialization;

namespace NoteManagementFunction.Handlers
{
    public class ExportNoteRequest
    {
        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }
        [JsonPropertyName("userId")]
        public string UserId { get; set; } // optional, nếu cần xác thực
        [JsonPropertyName("format")]
        public string Format { get; set; } // "docx" hoặc "pdf"
    }

    public class ExportNoteResponse
    {
        public string FileName { get; set; }
        public string FileBase64 { get; set; }
        public string ContentType { get; set; }
    }

    public class ExportNoteHandler
    {
        private readonly NoteService _noteService;
        private readonly ExportService _exportService;
        public ExportNoteHandler()
        {
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            _noteService = new NoteService(
                new NoteRepository(dynamoDb),
                new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index"),
                new AtomRepository(dynamoDb)
            );
            _exportService = new ExportService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(ExportNoteRequest request, ILambdaContext context)
        {
            context.Logger.LogInformation($"[DEBUG] ExportNoteHandler.Handle - NoteId: {request?.NoteId}, Format: {request?.Format}");
            if (string.IsNullOrEmpty(request.NoteId) || string.IsNullOrEmpty(request.Format))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.BadRequest,
                    Body = "Missing noteId or format.",
                    Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            var note = await _noteService.GetNoteByIdAsync(request.NoteId, request.UserId);
            if (note == null)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.NotFound,
                    Body = "Note not found.",
                    Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            byte[] fileBytes;
            string fileName;
            string contentType;

            if (request.Format.ToLower() == "docx")
            {
                fileBytes = _exportService.ExportToWord(note.Title, note.Content);
                fileName = $"{SanitizeFileName(note.Title)}.docx";
                contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            }
            else if (request.Format.ToLower() == "pdf")
            {
                fileBytes = _exportService.ExportToPdf(note.Title, note.Content);
                fileName = $"{SanitizeFileName(note.Title)}.pdf";
                contentType = "application/pdf";
            }
            else
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.BadRequest,
                    Body = "Invalid format. Only 'docx' or 'pdf' are supported.",
                    Headers = new System.Collections.Generic.Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            var response = new ExportNoteResponse
            {
                FileName = fileName,
                FileBase64 = Convert.ToBase64String(fileBytes),
                ContentType = contentType
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = System.Text.Json.JsonSerializer.Serialize(response),
                Headers = new System.Collections.Generic.Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
        }

        private string SanitizeFileName(string name)
        {
            foreach (var c in Path.GetInvalidFileNameChars())
                name = name.Replace(c, '_');
            return name;
        }
    }
} 