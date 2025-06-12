using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Newtonsoft.Json;

namespace NoteManagementFunction.Handlers
{
    public class GenerateJwtTokenTestHandler
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Use one of the existing user IDs from your database
                var testUserId = "dev-user-89705"; // This user has notes in the database
                var testEmail = "test@example.com";
                var testFirstName = "Test";
                var testLastName = "User";
                var testRole = "Basic";
                
                var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";
                
                // Generate token with 24 hour expiry for testing
                var token = JwtHelper.GenerateToken(testUserId, testEmail, testFirstName, testLastName, testRole, jwtSecret, 1440);
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new 
                    {
                        token = token,
                        userId = testUserId,
                        message = "Test JWT token generated successfully",
                        instructions = "Use this token in Authorization header as: Bearer " + token,
                        expiresInMinutes = 1440
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonConvert.SerializeObject(new { error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
