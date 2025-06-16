using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Repositories;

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
                // Fetch specific user by ID
                var specificUserId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6";
                var realUser = await _userRepository.GetByIdAsync(specificUserId);

                if (realUser == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new {
                            error = $"User with ID {specificUserId} not found",
                            message = "The specified user does not exist in the database"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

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
                    Body = JsonHelper.Serialize(new
                    {
                        token = token,
                        userid = realUser.UserId,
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
                    Body = JsonHelper.Serialize(new { error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
