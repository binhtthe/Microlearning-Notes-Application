using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using Common.Helpers;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using System.Linq;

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
                verifyRequest = JsonHelper.Deserialize<VerifyRequest>(request.Body);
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
            var normalizedEmail = EmailHelper.NormalizeEmail(verifyRequest.Email);
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, normalizedEmail)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();

            if (user == null)
            {
                return BuildResponse(400, corsHeaders, "User not found. Please check your email or register again.");
            }

            // Check if user is already verified
            if (user.IsVerified)
            {
                return BuildResponse(400, corsHeaders, "This email has already been verified. You can proceed to login.");
            }

            // Check if verification code is correct
            if (user.VerificationCode != verifyRequest.Code)
            {
                return BuildResponse(400, corsHeaders, "Invalid verification code. Please check the code and try again.");
            }

            // Optional: Check if verification code is expired (but don't delete account)
            if (user.VerificationExpiry.HasValue)
            {
                var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                if (user.VerificationExpiry.Value < now)
                {
                    // Log the expired attempt but allow user to request new code
                    Console.WriteLine($"⚠️ Verification code expired for user: {user.Email} at {DateTimeOffset.FromUnixTimeSeconds(user.VerificationExpiry.Value):yyyy-MM-dd HH:mm:ss} UTC");
                    return BuildResponse(400, corsHeaders, "Verification code has expired. Please request a new verification code.");
                }
            }

            // Verify user successfully
            user.IsVerified = true;
            user.VerificationCode = null;
            user.VerificationExpiry = null;

            await _dbContext.SaveAsync(user);

            Console.WriteLine($"✅ User verified successfully: {user.Email}");

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Email verified successfully! You can now login to your account." })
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