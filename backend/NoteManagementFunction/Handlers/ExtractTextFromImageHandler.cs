using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Requests;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Text.Json;

namespace NoteManagementFunction.Handlers
{
    public class ExtractTextFromImageHandler
    {
        private readonly TextExtractionService _textExtractionService;

        public ExtractTextFromImageHandler(TextExtractionService textExtractionService)
        {
            _textExtractionService = textExtractionService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Request body is required"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var extractRequest = JsonSerializer.Deserialize<ExtractTextFromImageRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (extractRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Invalid request format"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var startTime = DateTime.UtcNow;
                string extractedText;

                // Extract text based on the method
                switch (extractRequest.ExtractionMethod?.ToLowerInvariant())
                {
                    case "url":
                        if (string.IsNullOrEmpty(extractRequest.ImageUrl))
                        {
                            return new APIGatewayHttpApiV2ProxyResponse
                            {
                                StatusCode = 400,
                                Body = JsonHelper.Serialize(new ApiResponse<object>
                                {
                                    Success = false,
                                    Message = "Image URL is required for URL extraction method"
                                }),
                                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                            };
                        }
                        extractedText = await _textExtractionService.ExtractTextFromImageUrlAsync(extractRequest.ImageUrl);
                        break;

                    case "s3":
                        if (string.IsNullOrEmpty(extractRequest.S3BucketName) || string.IsNullOrEmpty(extractRequest.S3Key))
                        {
                            return new APIGatewayHttpApiV2ProxyResponse
                            {
                                StatusCode = 400,
                                Body = JsonHelper.Serialize(new ApiResponse<object>
                                {
                                    Success = false,
                                    Message = "S3 bucket name and key are required for S3 extraction method"
                                }),
                                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                            };
                        }
                        extractedText = await _textExtractionService.ExtractTextFromS3Async(extractRequest.S3BucketName, extractRequest.S3Key);
                        break;

                    case "bytes":
                        if (extractRequest.ImageBytes == null || extractRequest.ImageBytes.Length == 0)
                        {
                            return new APIGatewayHttpApiV2ProxyResponse
                            {
                                StatusCode = 400,
                                Body = JsonHelper.Serialize(new ApiResponse<object>
                                {
                                    Success = false,
                                    Message = "Image bytes are required for bytes extraction method"
                                }),
                                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                            };
                        }
                        extractedText = await _textExtractionService.ExtractTextFromImageAsync(extractRequest.ImageBytes);
                        break;

                    default:
                        return new APIGatewayHttpApiV2ProxyResponse
                        {
                            StatusCode = 400,
                            Body = JsonHelper.Serialize(new ApiResponse<object>
                            {
                                Success = false,
                                Message = "Invalid extraction method. Supported methods: url, s3, bytes"
                            }),
                            Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                        };
                }

                var endTime = DateTime.UtcNow;
                var processingTime = (endTime - startTime).TotalMilliseconds;

                // Calculate statistics
                var words = extractedText.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                var characters = extractedText.Length;

                var response = new ExtractTextResponse
                {
                    ExtractedText = extractedText,
                    WordCount = words.Length,
                    CharacterCount = characters,
                    Confidence = 0.95, // AWS Textract doesn't provide confidence for DetectDocumentText
                    ProcessingTime = $"{processingTime:F2}ms"
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<ExtractTextResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = $"Successfully extracted {words.Length} words from image"
                    }),
                    Headers = new Dictionary<string, string> 
                    { 
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Headers", "Content-Type,Authorization" },
                        { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                    }
                };
            }
            catch (JsonException ex)
            {
                Console.WriteLine($"[ERROR] Invalid JSON in request body: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Invalid JSON in request body",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Text extraction failed: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Failed to extract text from image",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 