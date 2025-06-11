using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Security.Claims;

namespace AuthenticationFunction.Handlers
{
    public class LogoutHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public LogoutHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            try
            {
                // Debug: Log all headers
                foreach (var header in request.Headers)
                {
                    Console.WriteLine($"Header: {header.Key} = {header.Value}");
                }

                // 1. Lấy JWT từ header
                // Check both "Authorization" and "authorization"
                string authHeader = null;

                if (request.Headers.TryGetValue("Authorization", out var upperHeader))
                    authHeader = upperHeader;
                else if (request.Headers.TryGetValue("authorization", out var lowerHeader))
                    authHeader = lowerHeader;

                if (string.IsNullOrEmpty(authHeader))
                {
                    return BuildResponse(401, corsHeaders, "Missing Authorization header.");
                }

                var token = authHeader.Replace("Bearer ", "").Trim();


                // 2. Xác thực token để lấy ClaimsPrincipal
                var principal = JwtHelper.ValidateToken(token, _jwtSecret);
                if (principal == null)
                {
                    return BuildResponse(401, corsHeaders, "Invalid token.");
                }

                // 3. Lấy userId từ claim
                
                foreach (var claim in principal.Claims)
                {
                    Console.WriteLine($"Claim: {claim.Type} = {claim.Value}");
                }
                var userId = principal.Claims.FirstOrDefault(c => c.Type == "sub")?.Value
              ?? principal.Claims.FirstOrDefault(c => c.Type == ClaimTypes.NameIdentifier)?.Value;

                if (string.IsNullOrEmpty(userId))
                {
                    return BuildResponse(400, corsHeaders, "User ID not found in token.");
                }


                // 4. Tìm user trong DynamoDB
                var user = await _dbContext.LoadAsync<User>(userId);
                if (user == null)
                {
                    return BuildResponse(404, corsHeaders, "User not found.");
                }

                // 5. Xoá refresh token
                user.RefreshToken = null;
                user.RefreshTokenExpiry = 0;
                user.LastLogin = DateTime.UtcNow.AddHours(7);
                await _dbContext.SaveAsync(user);

                return BuildResponse(200, corsHeaders, new { message = "Logout successful." });
            }
            catch (Exception ex)
            {
                return BuildResponse(500, corsHeaders, $"Logout failed: {ex.Message}");
            }
        }

        private APIGatewayHttpApiV2ProxyResponse BuildResponse(int statusCode, Dictionary<string, string> headers, object body)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Headers = headers,
                Body = JsonHelper.Serialize(body)
            };
        }
    }
}
