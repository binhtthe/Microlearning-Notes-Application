using Amazon.S3;
using Amazon.TranscribeService;
using Amazon.TranscribeService.Model;
using System;
using System.Threading.Tasks;

namespace NoteManagementFunction.Services
{
    public class AudioToTextService
    {
        private readonly IAmazonS3 _s3Client;
        private readonly IAmazonTranscribeService _transcribeClient;
        private readonly string _bucketName;

        public AudioToTextService()
        {
            _s3Client = new AmazonS3Client();
            _transcribeClient = new AmazonTranscribeServiceClient();
            _bucketName = Environment.GetEnvironmentVariable("AUDIO_BUCKET_NAME") ?? "your-audio-bucket-name";
        }

        public async Task<string> ConvertAudioToText(string fileKey)
        {
            try
            {
                // Start transcription job
                var jobName = $"transcription-{Guid.NewGuid()}";
                var startRequest = new StartTranscriptionJobRequest
                {
                    TranscriptionJobName = jobName,
                    LanguageCode = LanguageCode.ViVN,
                    Media = new Media
                    {
                        MediaFileUri = $"s3://{_bucketName}/{fileKey}"
                    },
                    OutputBucketName = _bucketName,
                    OutputKey = $"transcriptions/{jobName}.json"
                };

                var startResponse = await _transcribeClient.StartTranscriptionJobAsync(startRequest);

                // Wait for transcription to complete
                var getRequest = new GetTranscriptionJobRequest
                {
                    TranscriptionJobName = jobName
                };

                TranscriptionJobStatus status;
                do
                {
                    await Task.Delay(5000); // Wait 5 seconds before checking status
                    var getResponse = await _transcribeClient.GetTranscriptionJobAsync(getRequest);
                    status = getResponse.TranscriptionJob.TranscriptionJobStatus;
                } while (status == TranscriptionJobStatus.IN_PROGRESS);

                if (status == TranscriptionJobStatus.COMPLETED)
                {
                    // Get the transcription result from S3
                    var transcriptionKey = $"transcriptions/{jobName}.json";
                    var response = await _s3Client.GetObjectAsync(_bucketName, transcriptionKey);
                    using var reader = new StreamReader(response.ResponseStream);
                    var transcriptionJson = await reader.ReadToEndAsync();

                    // Parse the JSON to get the transcript text
                    var transcription = System.Text.Json.JsonSerializer.Deserialize<TranscriptionResult>(transcriptionJson);
                    return transcription?.Results?.Transcripts?.FirstOrDefault()?.Text ?? string.Empty;
                }
                else if (status == TranscriptionJobStatus.FAILED)
                {
                    throw new Exception($"Transcription failed: {startResponse.TranscriptionJob.FailureReason}");
                }

                return string.Empty;
            }
            catch (Exception ex)
            {
                throw new Exception($"Error converting audio to text: {ex.Message}", ex);
            }
        }
    }

    // Classes to deserialize the transcription result
    public class TranscriptionResult
    {
        public Results Results { get; set; }
    }

    public class Results
    {
        public List<Transcript> Transcripts { get; set; }
    }

    public class Transcript
    {
        public string Text { get; set; }
    }
} 