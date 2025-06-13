using Amazon.Lambda.APIGatewayEvents;
using Amazon.S3;
using Amazon.S3.Model;
using System.Text.Json;
using NoteManagementFunction.Services;
using Amazon.Lambda.Core;
using Amazon.Runtime;
using System.Text.Json.Serialization;

namespace NoteManagementFunction.Handlers
{
    public class AudioProcessingHandler
    {
        private readonly IAmazonS3 _s3Client;
        private readonly string _bucketName;
        private readonly AudioToTextService _audioToTextService;
        private readonly ILambdaContext _context;

        public AudioProcessingHandler(ILambdaContext context = null)
        {
            _context?.Logger.LogInformation("Initializing AudioProcessingHandler");
            var config = new AmazonS3Config
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1
            };
            _s3Client = new AmazonS3Client(config);
            _bucketName = Environment.GetEnvironmentVariable("AUDIO_BUCKET_NAME");
            if (string.IsNullOrEmpty(_bucketName))
            {
                _context?.Logger.LogError("AUDIO_BUCKET_NAME environment variable is not set");
                throw new InvalidOperationException("AUDIO_BUCKET_NAME environment variable is not set");
            }
            _context?.Logger.LogInformation($"Using S3 bucket: {_bucketName}");
            _audioToTextService = new AudioToTextService(context);
            _context = context;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandlePresignedUrlRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                _context?.Logger.LogInformation($"Processing presigned URL request. Bucket: {_bucketName}");
                _context?.Logger.LogInformation($"Request body: {request.Body}");
                
                var requestBody = JsonSerializer.Deserialize<PresignedUrlRequest>(request.Body);
                if (requestBody == null || string.IsNullOrEmpty(requestBody.FileName))
                {
                    _context?.Logger.LogWarning("Invalid request body: FileName is missing or empty");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { error = "Invalid request body: FileName is required" })
                    };
                }

                var fileKey = $"audio/{Guid.NewGuid()}_{requestBody.FileName}";
                _context?.Logger.LogInformation($"Generating presigned URL for file: {fileKey}");

                try
                {
                    var presignedUrl = _s3Client.GetPreSignedURL(new GetPreSignedUrlRequest
                    {
                        BucketName = _bucketName,
                        Key = fileKey,
                        Verb = HttpVerb.PUT,
                        Expires = DateTime.UtcNow.AddMinutes(15)
                    });

                    _context?.Logger.LogInformation("Successfully generated presigned URL");
                    var response = new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { presignedUrl, fileKey })
                    };
                    _context?.Logger.LogInformation($"Response: {response.Body}");
                    return response;
                }
                catch (AmazonS3Exception s3Ex)
                {
                    _context?.Logger.LogError($"S3 error: {s3Ex.Message}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 500,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { error = $"S3 error: {s3Ex.Message}" })
                    };
                }
            }
            catch (Exception ex)
            {
                _context?.Logger.LogError($"Unexpected error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Headers = GetCorsHeaders(),
                    Body = JsonSerializer.Serialize(new { error = $"Internal server error: {ex.Message}" })
                };
            }
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleConvertRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                _context?.Logger.LogInformation("Processing audio conversion request");
                _context?.Logger.LogInformation($"Request body: {request.Body}");
                
                var requestBody = JsonSerializer.Deserialize<ConvertRequest>(request.Body);
                if (requestBody == null || string.IsNullOrEmpty(requestBody.FileKey))
                {
                    _context?.Logger.LogWarning("Invalid request body: FileKey is missing or empty");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { error = "Invalid request body: FileKey is required" })
                    };
                }

                _context?.Logger.LogInformation($"Converting audio file: {requestBody.FileKey}");
                var result = await _audioToTextService.ConvertAudioToText(requestBody.FileKey);

                if (result.StartsWith("JOB_"))
                {
                    // If the result is a job ID, return it to the client
                    _context?.Logger.LogInformation("Transcription job is still in progress");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 202,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { jobId = result.Substring(4) })
                    };
                }
                else if (string.IsNullOrEmpty(result))
                {
                    // If the result is empty, the job is still in progress
                    _context?.Logger.LogInformation("Transcription job is still in progress");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 202,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { message = "Transcription in progress" })
                    };
                }
                else
                {
                    // If we have the text result, return it
                    _context?.Logger.LogInformation("Successfully converted audio to text");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Headers = GetCorsHeaders(),
                        Body = JsonSerializer.Serialize(new { text = result })
                    };
                }
            }
            catch (Exception ex)
            {
                _context?.Logger.LogError($"Error converting audio: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Headers = GetCorsHeaders(),
                    Body = JsonSerializer.Serialize(new { error = $"Error converting audio: {ex.Message}" })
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
        [JsonPropertyName("fileName")]
        public string FileName { get; set; }
    }

    public class ConvertRequest
    {
        [JsonPropertyName("fileKey")]
        public string FileKey { get; set; }
    }
} 