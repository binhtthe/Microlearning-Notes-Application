using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using System.Linq;

namespace AuthenticationFunction.Handlers
{
    public class RegisterHandler
    {
        private readonly DynamoDBContext _dbContext;

        public RegisterHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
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
            var verificationExpiry = DateTimeOffset.UtcNow.AddSeconds(30).ToUnixTimeSeconds();

            var user = new User
            {
                UserId = Guid.NewGuid().ToString(),
                Email = registerRequest.Email,
                FirstName = registerRequest.FirstName,
                LastName = registerRequest.LastName,
                PasswordHash = PasswordHelper.HashPassword(registerRequest.Password),
                CreatedAt = DateTime.UtcNow.AddHours(7),
                IsVerified = false,
                VerificationCode = verificationCode,
                VerificationExpiry = verificationExpiry
            };

            await _dbContext.SaveAsync(user);

            var verificationLink = $"https://your-frontend.com/verify?email={user.Email}&code={verificationCode}";
            await EmailHelper.SendVerificationEmailAsync(user.Email, verificationCode);

            return new
            {
                statusCode = 201,
                headers = corsHeaders,
                body = JsonHelper.Serialize(new { message = "User registered successfully. Verification email sent." })
            };
        }

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, string message)
        {
            return new
            {
                statusCode,
                headers,
                body = JsonHelper.Serialize(new { message })
            };
        }
    }
}
