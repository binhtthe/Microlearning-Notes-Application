using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;
namespace AuthenticationFunction.Handlers
{
    public class ChangePasswordHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public ChangePasswordHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            var token = request.Headers
                .FirstOrDefault(h => h.Key.Equals("Authorization", StringComparison.OrdinalIgnoreCase))
                .Value?
                .Replace("Bearer ", "")?.Trim();

            if (string.IsNullOrEmpty(token))
            {
                return BuildResponse(401, corsHeaders, "Missing or invalid token.");
            }

            string? email;
            try
            {
                email = JwtHelper.GetEmailFromToken(token, _jwtSecret);
            }
            catch
            {
                return BuildResponse(403, corsHeaders, "Invalid token.");
            }

            if (string.IsNullOrWhiteSpace(email))
            {
                return BuildResponse(403, corsHeaders, "Invalid token.");
            }

            ChangePasswordRequest? changeRequest;
            try
            {
                changeRequest = JsonSerializer.Deserialize<ChangePasswordRequest>(request.Body);
            }
            catch
            {
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (string.IsNullOrWhiteSpace(changeRequest?.OldPassword) || string.IsNullOrWhiteSpace(changeRequest?.NewPassword))
            {
                return BuildResponse(400, corsHeaders, "Old and new passwords are required.");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();
            if (user == null || !PasswordHelper.VerifyPassword(changeRequest.OldPassword, user.PasswordHash))
            {
                return BuildResponse(401, corsHeaders, "Invalid current password.");
            }

            user.PasswordHash = PasswordHelper.HashPassword(changeRequest.NewPassword);
            await _dbContext.SaveAsync(user);

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Password changed successfully." })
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
