using Amazon.Lambda.APIGatewayEvents;
using Amazon.S3;
using Amazon.S3.Model;
using System.Text.Json;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class AudioProcessingHandler
    {
        private readonly IAmazonS3 _s3Client;
        private readonly string _bucketName;
        private readonly AudioToTextService _audioToTextService;

        public AudioProcessingHandler()
        {
            _s3Client = new AmazonS3Client();
            _bucketName = Environment.GetEnvironmentVariable("AUDIO_BUCKET_NAME") ?? "your-audio-bucket-name";
            _audioToTextService = new AudioToTextService();
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandlePresignedUrlRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var requestBody = JsonSerializer.Deserialize<PresignedUrlRequest>(request.Body);
                if (requestBody == null || string.IsNullOrEmpty(requestBody.FileName))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { error = "Invalid request body" })
                    };
                }

                var fileKey = $"audio/{Guid.NewGuid()}_{requestBody.FileName}";
                var presignedUrl = _s3Client.GetPreSignedURL(new GetPreSignedUrlRequest
                {
                    BucketName = _bucketName,
                    Key = fileKey,
                    Verb = HttpVerb.PUT,
                    Expires = DateTime.UtcNow.AddMinutes(15)
                });

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = GetCorsHeaders(),
                    Body = JsonSerializer.Serialize(new { presignedUrl, fileKey })
                };
            }
            catch (Exception ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Headers = GetCorsHeaders(),
                    Body = JsonSerializer.Serialize(new { error = ex.Message })
                };
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleConvertRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var requestBody = JsonSerializer.Deserialize<ConvertRequest>(request.Body);
                if (requestBody == null || string.IsNullOrEmpty(requestBody.FileKey))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { error = "Invalid request body" })
                    };
                }

                var text = await _audioToTextService.ConvertAudioToText(requestBody.FileKey);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Headers = GetCorsHeaders(),
                    Body = JsonSerializer.Serialize(new { text })
                };
            }
            catch (Exception ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Headers = GetCorsHeaders(),
                    Body = JsonSerializer.Serialize(new { error = ex.Message })
                };
            }
        }

        private Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "Content-Type,Authorization" },
                { "Access-Control-Allow-Methods", "OPTIONS,POST" }
            };
        }
    }

    public class PresignedUrlRequest
    {
        public string FileName { get; set; }
    }

    public class ConvertRequest
    {
        public string FileKey { get; set; }
    }
} 