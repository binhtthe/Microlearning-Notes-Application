using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class PasswordResetHandler
    {
        private readonly DynamoDBContext _dbContext;

        public PasswordResetHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            ResetPasswordRequest? body;
            try
            {
                body = JsonHelper.Deserialize<ResetPasswordRequest>(request.Body);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Deserialization error: {ex.Message}");
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (string.IsNullOrWhiteSpace(body?.Email))
            {
                return BuildResponse(400, corsHeaders, "Email is required.");
            }

            try
            {
                // 🔥 FIX: Normalize email trước khi tìm kiếm
                var normalizedEmail = EmailHelper.NormalizeEmail(body.Email);

                var users = await _dbContext.ScanAsync<User>(new[]
                {
                    new ScanCondition(nameof(User.Email), ScanOperator.Equal, normalizedEmail)
                }).GetRemainingAsync();

                var user = users.FirstOrDefault();
                if (user == null)
                {
                    return BuildResponse(404, corsHeaders, "User not found.");
                }

                var newPassword = GenerateRandomPassword();
                user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword);
                user.ResetCode = null;
                user.ResetCodeExpiry = null;

                await _dbContext.SaveAsync(user);

                await EmailHelper.SendResetPasswordEmailAsync(user.Email, newPassword);

                Console.WriteLine($"🔑 Password reset successful for: {user.Email}");

                return new
                {
                    statusCode = 200,
                    headers = corsHeaders,
                    body = JsonSerializer.Serialize(new { message = "New password sent to email." })
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in PasswordResetHandler: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return BuildResponse(500, corsHeaders, "Internal server error occurred");
            }
        }

        private static string GenerateRandomPassword(int length = 10)
        {
            const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
            var random = new Random();
            return new string(Enumerable.Repeat(chars, length)
                .Select(s => s[random.Next(s.Length)]).ToArray());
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