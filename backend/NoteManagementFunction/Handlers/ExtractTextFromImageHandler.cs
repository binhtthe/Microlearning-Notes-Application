using System;
using System.IO;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Newtonsoft.Json;
using NoteManagementFunction.Services;
using Common.Requests;

namespace NoteManagementFunction.Handlers
{
    public class ExtractTextFromImageHandler
    {
        private readonly TextExtractionService _textExtractionService;

        public ExtractTextFromImageHandler()
        {
            _textExtractionService = new TextExtractionService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> Handle(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var extractRequest = JsonConvert.DeserializeObject<ExtractTextFromImageRequest>(request.Body);
                if (extractRequest?.ImageBytes == null || extractRequest.ImageBytes.Length == 0)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "ImageBytes is required."
                    };
                }

                var text = await _textExtractionService.ExtractTextFromImageAsync(extractRequest.ImageBytes);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new { success = true, content = text })
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogLine($"Error extracting text: {ex}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new { success = false, message = ex.Message })
                };
            }
        }
    }
} 