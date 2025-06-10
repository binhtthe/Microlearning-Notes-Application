using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Google.Apis.Auth;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class GoogleLoginHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public GoogleLoginHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            var json = JsonDocument.Parse(request.Body);
            if (!json.RootElement.TryGetProperty("credential", out var credentialElement))
            {
                return BuildResponse(400, corsHeaders, "Missing credential");
            }

            var credential = credentialElement.GetString();

            GoogleJsonWebSignature.Payload payload;
            try
            {
                payload = await GoogleJsonWebSignature.ValidateAsync(credential);
            }
            catch
            {
                return BuildResponse(401, corsHeaders, "Invalid Google token");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, payload.Email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();
            if (user == null)
            {
                user = new User
                {
                    UserId = Guid.NewGuid().ToString(),
                    Email = payload.Email,
                    FirstName = payload.GivenName ?? "",
                    LastName = payload.FamilyName ?? "",
                    Role = "Basic",
                    CreatedAt = DateTime.UtcNow.AddHours(7),
                    IsVerified = true
                };
            }
            Console.WriteLine($"UserId: {user.UserId}, Email: {user.Email}, Role: {user.Role}, FirstName: {user.FirstName}, LastName: {user.LastName}");
            var token = JwtHelper.GenerateToken(user.UserId, user.Email, user.FirstName, user.LastName, user.Role,  _jwtSecret);
            var refreshToken = JwtHelper.GenerateRefreshToken();
            user.RefreshToken = refreshToken;
            user.RefreshTokenExpiry = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds();
            await _dbContext.SaveAsync(user);

            return new
            {
                statusCode = 200,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new
                {
                    token,
                    refreshToken,
                    role = user.Role,
                    message = "Google login successful"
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
