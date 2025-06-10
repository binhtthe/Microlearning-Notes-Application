// Step 1: Create Handlers Folder
// ------------------------------
// Create a new folder named Handlers inside the AuthenticationFunction project.

// Step 2: LoginHandler.cs
// -----------------------
using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class LoginHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public LoginHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            AuthRequests? loginRequest;
            try
            {
                loginRequest = JsonSerializer.Deserialize<AuthRequests>(request.Body);
            }
            catch
            {
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            if (loginRequest == null || string.IsNullOrEmpty(loginRequest.Email) || string.IsNullOrEmpty(loginRequest.Password))
            {
                return BuildResponse(400, corsHeaders, "Email and password are required");
            }

            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, loginRequest.Email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();
            if (user == null || string.IsNullOrEmpty(user.PasswordHash) || !PasswordHelper.VerifyPassword(loginRequest.Password, user.PasswordHash))
            {
                return BuildResponse(401, corsHeaders, "Invalid credentials");
            }
            Console.WriteLine($"User Data: FirstName = {user.FirstName}, LastName = {user.LastName}, Role = {user.Role}");

            var token = JwtHelper.GenerateToken(user.UserId, user.Email, user.FirstName, user.LastName, user.Role, _jwtSecret);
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
                    message = "Login successful"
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
