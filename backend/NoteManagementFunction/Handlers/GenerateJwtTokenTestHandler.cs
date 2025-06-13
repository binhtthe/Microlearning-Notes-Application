I have got the user token, what should I do to test A with the token I got?using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Repositories;
using Newtonsoft.Json;

namespace NoteManagementFunction.Handlers
{
    public class GenerateJwtTokenTestHandler
    {
        private readonly IUserRepository _userRepository;

        public GenerateJwtTokenTestHandler(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Fetch a real user from the database
                var users = await _userRepository.GetAllAsync();

                if (users == null || users.Count == 0)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonConvert.SerializeObject(new {
                            error = "No users found in database",
                            message = "Please create a user first before generating test tokens"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Use the first user from the database
                var realUser = users.First();

                var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? "your-super-secret-jwt-key-here-make-it-very-long";

                // Generate token with 24 hour expiry for testing using real user data
                var token = JwtHelper.GenerateToken(
                    realUser.UserId,
                    realUser.Email,
                    realUser.FirstName,
                    realUser.LastName,
                    realUser.Role,
                    jwtSecret,
                    1440
                );
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonConvert.SerializeObject(new
                    {
                        token = token,
                        userId = realUser.UserId,
                        email = realUser.Email,
                        firstName = realUser.FirstName,
                        lastName = realUser.LastName,
                        role = realUser.Role,
                        message = "JWT token generated successfully with real user data",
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
