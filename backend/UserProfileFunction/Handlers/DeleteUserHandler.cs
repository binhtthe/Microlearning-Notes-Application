using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using System.Threading.Tasks;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class DeleteUserHandler : BaseHandler, IHandler
    {
        private readonly IUserService _userService;

        public DeleteUserHandler(IUserService userService)
        {
            _userService = userService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            if (!request.PathParameters.TryGetValue("userId", out string userId))
            {
                return BadRequest("User ID is required");
            }

            var result = await _userService.DeleteAsync(userId);
            
            if (!result)
            {
                return NotFound($"User with ID {userId} not found");
            }
            
            return Ok(new ApiResponse<object>
            {
                Success = true,
                Message = "User and profile deleted successfully"
            });
        }
    }
} 