using System.Net;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using UserManagementFunction.Services;

namespace UserManagementFunction.Handlers
{
    public class DeleteUserHandler
    {
        private readonly IUserService _userService;

        public DeleteUserHandler(IUserService userService)
        {
            _userService = userService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> DeleteUserAsync(string userId)
        {
            // Check if user exists
            var existingUser = await _userService.GetUserByIdAsync(userId);
            if (existingUser == null)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.NotFound,
                    Body = JsonSerializer.Serialize(new ApiResponse
                    {
                        Success = false,
                        Message = $"User with ID {userId} not found"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            
            var result = await _userService.DeleteUserAsync(userId);
            
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonSerializer.Serialize(new ApiResponse
                {
                    Success = result,
                    Message = "User deleted successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
} 