using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class PasswordResetConfirmHandler
    {
        private readonly DynamoDBContext _dbContext;

        public PasswordResetConfirmHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            ConfirmResetPasswordRequest? body;
            try
            {
                body = JsonSerializer.Deserialize<ConfirmResetPasswordRequest>(request.Body);
            }
            catch
            {
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (string.IsNullOrWhiteSpace(body?.Email) ||
                string.IsNullOrWhiteSpace(body?.Code) ||
                string.IsNullOrWhiteSpace(body?.NewPassword))
            {
                return BuildResponse(400, corsHeaders, "Email, code, and new password are required.");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, body.Email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();
            if (user == null || user.ResetCode != body.Code ||
                user.ResetCodeExpiry < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
            {
                return BuildResponse(400, corsHeaders, "Invalid or expired reset code.");
            }

            user.PasswordHash = PasswordHelper.HashPassword(body.NewPassword);
            user.ResetCode = null;
            user.ResetCodeExpiry = null;
            await _dbContext.SaveAsync(user);

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Password reset successful." })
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
