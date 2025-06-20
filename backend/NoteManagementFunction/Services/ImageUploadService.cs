using Amazon.S3;
using Amazon.S3.Transfer;
using System;
using System.IO;
using System.Threading.Tasks;

namespace NoteManagementFunction.Services
{
    public class ImageUploadService
    {
        private readonly string _bucketName = "micronotes-image"; // Đã sửa tên bucket
        private readonly IAmazonS3 _s3Client;

        public ImageUploadService()
        {
            _s3Client = new AmazonS3Client(Amazon.RegionEndpoint.APSoutheast1);
        }

        public async Task<string> UploadImageAsync(byte[] imageBytes, string fileName)
        {
            var key = $"uploads/{Guid.NewGuid()}_{fileName}";
            using (var stream = new MemoryStream(imageBytes))
            {
                var uploadRequest = new TransferUtilityUploadRequest
                {
                    InputStream = stream,
                    Key = key,
                    BucketName = _bucketName,
                    ContentType = GetContentType(fileName)
                };
                var fileTransferUtility = new TransferUtility(_s3Client);
                await fileTransferUtility.UploadAsync(uploadRequest);
            }
            // Trả về URL public
            return $"https://{_bucketName}.s3.amazonaws.com/{key}";
        }

        private string GetContentType(string fileName)
        {
            var ext = Path.GetExtension(fileName).ToLower();
            return ext switch
            {
                ".jpg" or ".jpeg" => "image/jpeg",
                ".png" => "image/png",
                ".gif" => "image/gif",
                _ => "application/octet-stream"
            };
        }
    }
} 