using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class TestTextExtractionHandler
    {
        private readonly TextExtractionService _textExtractionService;

        public TestTextExtractionHandler(TextExtractionService textExtractionService)
        {
            _textExtractionService = textExtractionService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Test with a sample image URL (you can replace this with your own test image)
                var testImageUrl = "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Google_2015_logo.svg/1200px-Google_2015_logo.svg.png";
                
                var extractedText = await _textExtractionService.ExtractTextFromImageUrlAsync(testImageUrl);
                
                var response = new ExtractTextResponse
                {
                    ExtractedText = extractedText,
                    WordCount = extractedText.Split(new[] { ' ', '\n', '\r', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length,
                    CharacterCount = extractedText.Length,
                    Confidence = 0.95,
                    ProcessingTime = "Test completed"
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<ExtractTextResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = "Text extraction test completed successfully"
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
            catch (Exception ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Text extraction test failed",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 