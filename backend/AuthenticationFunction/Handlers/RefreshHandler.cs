using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class RefreshHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public RefreshHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            RefreshTokenRequest? body;
            try
            {
                body = JsonSerializer.Deserialize<RefreshTokenRequest>(request.Body);
            }
            catch
            {
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (body?.RefreshToken == null)
            {
                return BuildResponse(400, corsHeaders, "Refresh token is required");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.RefreshToken), ScanOperator.Equal, body.RefreshToken)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();

            if (user == null || user.RefreshTokenExpiry < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
            {
                return BuildResponse(403, corsHeaders, "Invalid or expired refresh token");
            }

            var newToken = JwtHelper.GenerateToken(user.UserId, user.Email, user.Role, user.FirstName, user.LastName, _jwtSecret);

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new
                {
                    token = newToken,
                    message = "Token refreshed successfully"
                })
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
