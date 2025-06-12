using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using System.Security.Claims;

namespace NoteManagementFunction.Handlers
{
    public class GetCurrentUserHandler
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] GetCurrentUserHandler received userId: {userId}");
            
            var jwtClaims = ExtractAllJwtClaims(request);
            Console.WriteLine($"[DEBUG] All JWT claims: {JsonHelper.Serialize(jwtClaims)}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new { 
                        UserId = userId,
                        Timestamp = DateTime.UtcNow,
                        Headers = request.Headers?.Keys.ToList() ?? new List<string>(),
                        JwtClaims = jwtClaims
                    },
                    Message = "Current user information retrieved successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        private Dictionary<string, string> ExtractAllJwtClaims(APIGatewayHttpApiV2ProxyRequest request)
        {
            var claims = new Dictionary<string, string>();
            
            try
            {
                if (request.Headers?.ContainsKey("authorization") == true)
                {
                    var authHeader = request.Headers["authorization"];
                    if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                    {
                        var token = authHeader.Substring(7);
                        var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";
                        
                        var principal = JwtHelper.ValidateToken(token, jwtSecret);
                        if (principal != null)
                        {
                            foreach (var claim in principal.Claims)
                            {
                                claims[claim.Type] = claim.Value;
                            }
                        }
                        else
                        {
                            claims["validation_error"] = "JWT validation failed";
                        }
                    }
                    else
                    {
                        claims["auth_error"] = "Authorization header does not start with Bearer";
                    }
                }
                else
                {
                    claims["header_error"] = "No authorization header found";
                }
            }
            catch (Exception ex)
            {
                claims["exception"] = ex.Message;
                claims["stack_trace"] = ex.StackTrace ?? "";
            }
            
            return claims;
        }
    }
}