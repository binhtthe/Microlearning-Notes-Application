using Amazon.S3;
using Amazon.TranscribeService;
using Amazon.TranscribeService.Model;
using System;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using System.Text.Json;

namespace NoteManagementFunction.Services
{
    public class AudioToTextService
    {
        private readonly IAmazonS3 _s3Client;
        private readonly IAmazonTranscribeService _transcribeClient;
        private readonly string _bucketName;
        private readonly ILambdaContext _context;

        public AudioToTextService(ILambdaContext context = null)
        {
            _context = context;
            _context?.Logger.LogInformation("Initializing AudioToTextService");
            
            var config = new AmazonS3Config
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1
            };
            _s3Client = new AmazonS3Client(config);
            _transcribeClient = new AmazonTranscribeServiceClient();
            
            _bucketName = Environment.GetEnvironmentVariable("AUDIO_BUCKET_NAME");
            if (string.IsNullOrEmpty(_bucketName))
            {
                _context?.Logger.LogError("AUDIO_BUCKET_NAME environment variable is not set");
                throw new InvalidOperationException("AUDIO_BUCKET_NAME environment variable is not set");
            }
            _context?.Logger.LogInformation($"Using S3 bucket: {_bucketName}");
        }

        public async Task<string> ConvertAudioToText(string fileKey)
        {
            try
            {
                _context?.Logger.LogInformation($"Starting audio conversion for file: {fileKey}");

                // Create a unique job name
                var jobName = $"transcription-{Guid.NewGuid()}";
                _context?.Logger.LogInformation($"Creating transcription job: {jobName}");

                // Start the transcription job
                _context?.Logger.LogInformation("Starting transcription job...");
                var startJobRequest = new StartTranscriptionJobRequest
                {
                    TranscriptionJobName = jobName,
                    LanguageCode = LanguageCode.ViVN,
                    MediaFormat = MediaFormat.Webm,
                    Media = new Media
                    {
                        MediaFileUri = $"s3://{_bucketName}/{fileKey}"
                    },
                    OutputBucketName = _bucketName,
                    OutputKey = $"transcriptions/{jobName}.json",
                    Settings = new Settings
                    {
                        ShowAlternatives = true,
                        MaxAlternatives = 2,
                        ShowSpeakerLabels = false
                    }
                };

                _context?.Logger.LogInformation($"Request configuration: {JsonSerializer.Serialize(startJobRequest)}");
                var response = await _transcribeClient.StartTranscriptionJobAsync(startJobRequest);
                _context?.Logger.LogInformation("Transcription job started successfully");

                // Wait for the job to complete
                while (true)
                {
                    var status = await _transcribeClient.GetTranscriptionJobAsync(new GetTranscriptionJobRequest
                    {
                        TranscriptionJobName = jobName
                    });

                    _context?.Logger.LogInformation($"Transcription job status: {status.TranscriptionJob.TranscriptionJobStatus}");

                    if (status.TranscriptionJob.TranscriptionJobStatus == TranscriptionJobStatus.COMPLETED)
                    {
                        _context?.Logger.LogInformation("Transcription completed successfully");
                        break;
                    }
                    else if (status.TranscriptionJob.TranscriptionJobStatus == TranscriptionJobStatus.FAILED)
                    {
                        var failureReason = status.TranscriptionJob.FailureReason;
                        _context?.Logger.LogError($"Transcription failed: {failureReason}");
                        throw new Exception($"Transcription failed: {failureReason}");
                    }

                    await Task.Delay(5000); // Wait 5 seconds before checking again
                }

                // Get the transcription result
                var outputKey = $"transcriptions/{jobName}.json";
                _context?.Logger.LogInformation($"Getting transcription result from: {outputKey}");

                var getObjectResponse = await _s3Client.GetObjectAsync(_bucketName, outputKey);
                using var reader = new StreamReader(getObjectResponse.ResponseStream);
                var transcriptionJson = await reader.ReadToEndAsync();
                _context?.Logger.LogInformation($"Raw transcription result: {transcriptionJson}");

                // Parse the JSON to get the transcript text
                var transcription = JsonSerializer.Deserialize<TranscriptionResult>(transcriptionJson);
                var text = transcription?.Results?.Transcripts?.FirstOrDefault()?.Text ?? string.Empty;
                _context?.Logger.LogInformation($"Parsed transcription result: {text}");
                return text;
            }
            catch (Exception ex)
            {
                _context?.Logger.LogError($"Error converting audio to text: {ex.Message}");
                throw;
            }
        }

        public async Task<string> GetTranscriptionResult(string jobName)
        {
            try
            {
                _context?.Logger.LogInformation($"Checking transcription job status: {jobName}");
                
                var getRequest = new GetTranscriptionJobRequest
                {
                    TranscriptionJobName = jobName
                };

                var getResponse = await _transcribeClient.GetTranscriptionJobAsync(getRequest);
                var status = getResponse.TranscriptionJob.TranscriptionJobStatus;
                _context?.Logger.LogInformation($"Transcription job status: {status}");

                if (status == TranscriptionJobStatus.COMPLETED)
                {
                    _context?.Logger.LogInformation("Transcription completed successfully");
                    
                    // Get the transcription result from S3
                    var transcriptionKey = $"transcriptions/{jobName}.json";
                    _context?.Logger.LogInformation($"Getting transcription result from: {transcriptionKey}");
                    
                    var response = await _s3Client.GetObjectAsync(_bucketName, transcriptionKey);
                    using var reader = new StreamReader(response.ResponseStream);
                    var transcriptionJson = await reader.ReadToEndAsync();
                    _context?.Logger.LogInformation($"Raw transcription result: {transcriptionJson}");

                    // Parse the JSON to get the transcript text
                    var transcription = JsonSerializer.Deserialize<TranscriptionResult>(transcriptionJson);
                    var text = transcription?.Results?.Transcripts?.FirstOrDefault()?.Text ?? string.Empty;
                    _context?.Logger.LogInformation($"Parsed transcription result: {text}");
                    return text;
                }
                else if (status == TranscriptionJobStatus.FAILED)
                {
                    var errorMessage = $"Transcription failed: {getResponse.TranscriptionJob.FailureReason}";
                    _context?.Logger.LogError(errorMessage);
                    throw new Exception(errorMessage);
                }

                // If still in progress, return empty string
                return string.Empty;
            }
            catch (Exception ex)
            {
                _context?.Logger.LogError($"Error getting transcription result: {ex.Message}");
                throw new Exception($"Error getting transcription result: {ex.Message}", ex);
            }
        }
    }

    // Classes to deserialize the transcription result
    public class TranscriptionResult
    {
        public string JobName { get; set; }
        public string AccountId { get; set; }
        public string Status { get; set; }
        public Results Results { get; set; }
    }

    public class Results
    {
        public List<Transcript> Transcripts { get; set; }
        public List<Item> Items { get; set; }
        public List<Segment> Segments { get; set; }
    }

    public class Transcript
    {
        public string Text { get; set; }
    }

    public class Item
    {
        public int Id { get; set; }
        public string Type { get; set; }
        public List<Alternative> Alternatives { get; set; }
        public string StartTime { get; set; }
        public string EndTime { get; set; }
    }

    public class Alternative
    {
        public string Confidence { get; set; }
        public string Content { get; set; }
    }

    public class Segment
    {
        public string StartTime { get; set; }
        public string EndTime { get; set; }
        public List<SegmentAlternative> Alternatives { get; set; }
    }

    public class SegmentAlternative
    {
        public string Text { get; set; }
        public List<Item> Items { get; set; }
    }
} 