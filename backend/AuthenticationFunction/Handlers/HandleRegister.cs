using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class HandleRegister
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _emailSource;

        public HandleRegister(DynamoDBContext dbContext, string emailSource)
        {
            _dbContext = dbContext;
            _emailSource = emailSource;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            var registerRequest = JsonSerializer.Deserialize<RegisterRequest>(request.Body);

            var existingUsers = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, registerRequest.Email)
            }).GetRemainingAsync();

            if (existingUsers.Count > 0)
            {
                return BuildResponse(400, corsHeaders, "Email already exists");
            }

            var verificationCode = new Random().Next(100000, 999999).ToString();
            var verificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds();

            var user = new User
            {
                UserId = Guid.NewGuid().ToString(),
                Email = registerRequest.Email,
                FirstName = registerRequest.FirstName,
                LastName = registerRequest.LastName,
                PasswordHash = PasswordHelper.HashPassword(registerRequest.Password),
                CreatedAt = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                IsVerified = false,
                VerificationCode = verificationCode,
                VerificationExpiry = verificationExpiry
            };

            await _dbContext.SaveAsync(user);

            var sesClient = new Amazon.SimpleEmail.AmazonSimpleEmailServiceClient();
            await sesClient.SendEmailAsync(new Amazon.SimpleEmail.Model.SendEmailRequest
            {
                Source = _emailSource,
                Destination = new Amazon.SimpleEmail.Model.Destination { ToAddresses = new List<string> { user.Email } },
                Message = new Amazon.SimpleEmail.Model.Message
                {
                    Subject = new Amazon.SimpleEmail.Model.Content("Verify Your Email"),
                    Body = new Amazon.SimpleEmail.Model.Body
                    {
                        Text = new Amazon.SimpleEmail.Model.Content($"Your verification code is: {verificationCode}")
                    }
                }
            });

            return new
            {
                statusCode = 201,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "User registered successfully. Verification email sent." })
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

