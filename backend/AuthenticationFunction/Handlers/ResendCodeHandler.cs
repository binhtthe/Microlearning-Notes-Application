using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace AuthenticationFunction.Handlers
{
    public class ResendCodeHandler
    {
        private readonly DynamoDBContext _dbContext;

        public ResendCodeHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            VerifyRequest? body;
            try
            {
                body = JsonHelper.Deserialize<VerifyRequest>(request.Body);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Deserialization error: {ex.Message}");
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (string.IsNullOrEmpty(body?.Email))
            {
                return BuildResponse(400, corsHeaders, "Email is required.");
            }

            try
            {
                var normalizedEmail = EmailHelper.NormalizeEmail(body.Email);
                var users = await _dbContext.ScanAsync<User>(new[]
             {
            new ScanCondition(nameof(User.Email), ScanOperator.Equal, normalizedEmail)
             }).GetRemainingAsync();

                var user = users.FirstOrDefault();
                if (user == null)
                {
                    return BuildResponse(404, corsHeaders, "User not found. Please register again.");
                }

                // Check if user is already verified
                if (user.IsVerified)
                {
                    return BuildResponse(400, corsHeaders, "This email has already been verified. You can proceed to login.");
                }

                // Optional: Log if previous verification code was expired (but don't delete account)
                var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                if (user.VerificationExpiry.HasValue && user.VerificationExpiry.Value < now)
                {
                    var expiredTime = DateTimeOffset.FromUnixTimeSeconds(user.VerificationExpiry.Value);
                    Console.WriteLine($"⚠️ Previous verification code expired for: {user.Email} (expired at: {expiredTime:yyyy-MM-dd HH:mm:ss} UTC). Generating new code.");
                }

                // Generate new verification code and extend expiry
                var newCode = new Random().Next(100000, 999999).ToString();
                user.VerificationCode = newCode;
                user.VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds();

                await _dbContext.SaveAsync(user);

                // Send new verification email
                await EmailHelper.SendVerificationEmailAsync(user.Email, newCode);

                Console.WriteLine($"📧 New verification code sent to: {user.Email}");

                return new
                {
                    statusCode = 200,
                    headers = corsHeaders,
                    body = JsonSerializer.Serialize(new { message = "New verification code has been sent to your email." })
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in ResendCodeHandler: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return BuildResponse(500, corsHeaders, "Internal server error occurred");
            }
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