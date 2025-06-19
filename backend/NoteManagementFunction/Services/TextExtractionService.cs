using Amazon.Textract;
using Amazon.Textract.Model;
using System.Text;

namespace NoteManagementFunction.Services
{
    public class TextExtractionService
    {
        private readonly IAmazonTextract _textractClient;

        public TextExtractionService()
        {
            _textractClient = new AmazonTextractClient();
        }

        public async Task<string> ExtractTextFromImageAsync(byte[] imageBytes)
        {
            try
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
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Text extraction failed: {ex.Message}");
                throw new Exception($"Failed to extract text from image: {ex.Message}");
            }
        }

        public async Task<string> ExtractTextFromImageUrlAsync(string imageUrl)
        {
            try
            {
                using var httpClient = new HttpClient();
                var imageBytes = await httpClient.GetByteArrayAsync(imageUrl);
                return await ExtractTextFromImageAsync(imageBytes);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to download image from URL: {ex.Message}");
                throw new Exception($"Failed to download image from URL: {ex.Message}");
            }
        }

        public async Task<string> ExtractTextFromS3Async(string bucketName, string key)
        {
            try
            {
                using var s3Client = new Amazon.S3.AmazonS3Client();
                var request = new Amazon.S3.Model.GetObjectRequest
                {
                    BucketName = bucketName,
                    Key = key
                };

                using var response = await s3Client.GetObjectAsync(request);
                using var memoryStream = new MemoryStream();
                await response.ResponseStream.CopyToAsync(memoryStream);
                
                return await ExtractTextFromImageAsync(memoryStream.ToArray());
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to extract text from S3: {ex.Message}");
                throw new Exception($"Failed to extract text from S3: {ex.Message}");
            }
        }
    }
} 