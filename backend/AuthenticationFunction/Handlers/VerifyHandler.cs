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

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, verifyRequest.Email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();

            if (user == null)
            {
                return BuildResponse(400, corsHeaders, "User not found or verification session expired.");
            }

            // Check if verification code expired
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            if (user.VerificationExpiry.HasValue && user.VerificationExpiry.Value < now)
            {
                // 🗑️ AUTO DELETE expired unverified account
                try
                {
                    await _dbContext.DeleteAsync(user);
                    var expiredTime = DateTimeOffset.FromUnixTimeSeconds(user.VerificationExpiry.Value);
                    Console.WriteLine($"🗑️ AUTO-DELETED expired account: {user.Email} (expired at: {expiredTime:yyyy-MM-dd HH:mm:ss} UTC)");
                }
                catch (Exception deleteEx)
                {
                    Console.WriteLine($"❌ Failed to auto-delete expired account {user.Email}: {deleteEx.Message}");
                    // Continue với error message, không throw
                }

                return BuildResponse(400, corsHeaders, "Verification code expired. Your registration has been cancelled. Please register again.");
            }

            // Check if verification code is correct
            if (user.VerificationCode != verifyRequest.Code)
            {
                return BuildResponse(400, corsHeaders, "Invalid verification code.");
            }

            // Verify user successfully
            user.IsVerified = true;
            user.VerificationCode = null;
            user.VerificationExpiry = null;

            await _dbContext.SaveAsync(user);

            Console.WriteLine($"User verified successfully: {user.Email}");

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