using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.SimpleEmail;
using Amazon.SimpleEmail.Model;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class HandleResendCode
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _emailSource;

        public HandleResendCode(DynamoDBContext dbContext, string emailSource)
        {
            _dbContext = dbContext;
            _emailSource = emailSource;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            VerifyRequest? body;
            try
            {
                body = JsonSerializer.Deserialize<VerifyRequest>(request.Body);
            }
            catch
            {
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (string.IsNullOrEmpty(body?.Email))
            {
                return BuildResponse(400, corsHeaders, "Email is required.");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, body.Email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();
            if (user == null)
            {
                return BuildResponse(404, corsHeaders, "User not found.");
            }

            var newCode = new Random().Next(100000, 999999).ToString();
            user.VerificationCode = newCode;
            user.VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds();

            await _dbContext.SaveAsync(user);

            var sesClient = new AmazonSimpleEmailServiceClient();
            await sesClient.SendEmailAsync(new SendEmailRequest
            {
                Source = _emailSource,
                Destination = new Destination { ToAddresses = new List<string> { user.Email } },
                Message = new Message
                {
                    Subject = new Content("Resend Verification Code"),
                    Body = new Body
                    {
                        Text = new Content($"Your new verification code is: {newCode}")
                    }
                }
            });

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Verification code resent successfully." })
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
