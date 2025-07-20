using Amazon.S3;

namespace NoteManagementFunction.Services
{
    public class CommentUploadService
    {
        private readonly IAmazonS3 _s3;
        private readonly string _bucketName;

        public CommentUploadService(IAmazonS3 s3)
        {
            _s3 = s3;
            _bucketName = Environment.GetEnvironmentVariable("BUCKET_NAME")
                ?? throw new Exception("BUCKET_NAME is missing");
        }

        public string GeneratePresignedUrl(string fileName, string contentType)
        {
            var request = new Amazon.S3.Model.GetPreSignedUrlRequest
            {
                BucketName = _bucketName,
                Key = $"attachments/{Guid.NewGuid()}_{fileName}",
                Verb = Amazon.S3.HttpVerb.PUT,
                Expires = DateTime.UtcNow.AddMinutes(10),
                ContentType = contentType
            };

            return _s3.GetPreSignedURL(request);
        }
    }
}
