using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class VerifyHandler
    {
        private readonly DynamoDBContext _dbContext;

        public VerifyHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            Console.WriteLine("🔍 Request body: " + request.Body);

            VerifyRequest? verifyRequest;

            try
            {
                var options = new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true // ✅ Rất quan trọng để camelCase (email/code) hoạt động
                };

                verifyRequest = JsonSerializer.Deserialize<VerifyRequest>(request.Body, options);
            }
            catch (Exception ex)
            {
                Console.WriteLine("Deserialization error: " + ex.Message);
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }


            if (string.IsNullOrWhiteSpace(verifyRequest?.Email) || string.IsNullOrWhiteSpace(verifyRequest?.Code))
            {
                return BuildResponse(400, corsHeaders, "Email and code are required.");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, verifyRequest.Email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();

            if (user == null || user.VerificationCode != verifyRequest.Code)
            {
                return BuildResponse(400, corsHeaders, "Invalid verification code.");
            }

            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            if (user.VerificationExpiry < now)
            {
                return BuildResponse(400, corsHeaders, "Verification code expired.");
            }

            user.IsVerified = true;
            user.VerificationCode = null;
            user.VerificationExpiry = null;

            await _dbContext.SaveAsync(user);

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Email verified successfully!" })
            };
        }

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, string message)
        {
            return new
            {
                statusCode,
                headers,
                body = JsonSerializer.Serialize(new { message })
            };
        }
    }
}
