using Amazon;
using Amazon.Textract;
using Amazon.Textract.Model;
using System.Text;
using DocumentFormat.OpenXml.Packaging;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;

namespace NoteManagementFunction.Services
{
    public class TextExtractionService
    {
        private readonly IAmazonTextract _textractClient;

        public TextExtractionService()
        {
            _textractClient = new AmazonTextractClient(new AmazonTextractConfig
            {
                RegionEndpoint = RegionEndpoint.APSoutheast1 // Chỉnh lại theo vùng của bạn
            });
        }

        public async Task<string> ExtractTextFromImageUrlAsync(string imageUrl)
        {
            using var httpClient = new HttpClient();
            var imageBytes = await httpClient.GetByteArrayAsync(imageUrl);
            return await ExtractTextFromImageAsync(imageBytes);
        }

        public async Task<string> ExtractTextFromImageAsync(byte[] imageBytes)
        {
            var request = new DetectDocumentTextRequest
            {
                Document = new Document
                {
                    Bytes = new MemoryStream(imageBytes)
                }
            };

            var response = await _textractClient.DetectDocumentTextAsync(request);
            var extractedText = new StringBuilder();

            foreach (var block in response.Blocks)
            {
                if (block.BlockType == BlockType.LINE)
                {
                    extractedText.AppendLine(block.Text);
                }
            }

            return extractedText.ToString().Trim();
        }

        public async Task<string> ExtractTextFromWordAsync(byte[] fileBytes)
        {
            using var memStream = new MemoryStream(fileBytes);
            using var wordDoc = WordprocessingDocument.Open(memStream, false);
            var body = wordDoc.MainDocumentPart?.Document?.Body;
            return body?.InnerText ?? string.Empty;
        }

        public async Task<string> ExtractTextFromPdfAsync(byte[] fileBytes)
        {
            using var memStream = new MemoryStream(fileBytes);
            using var pdf = PdfDocument.Open(memStream);
            var text = new StringBuilder();
            foreach (Page page in pdf.GetPages())
            {
                text.AppendLine(page.Text);
            }
            return text.ToString();
        }
    }
} 