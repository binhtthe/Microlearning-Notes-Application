using System.Net;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Responses;
using UserManagementFunction.Services;
using UserManagementFunction.Utils;

namespace UserManagementFunction.Handlers
{
    public class GetUserHandler
    {
        private readonly IUserService _userService;
        private readonly JsonSerializerOptions _jsonOptions;

        public GetUserHandler(IUserService userService)
        {
            _userService = userService;
            _jsonOptions = new JsonSerializerOptions
            {
                Converters = { new DateOnlyJsonConverter() }
            };
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserByIdAsync(string userId)
        {
            var user = await _userService.GetUserByIdAsync(userId);
            
            if (user == null)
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
            
            var response = UserResponse.FromUser(user);
            
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonSerializer.Serialize(response, _jsonOptions),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
        
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetAllUsersAsync()
        {
            var users = await _userService.GetAllUsersAsync();
            var response = UserListResponse.FromUsers(users);
            
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonSerializer.Serialize(response, _jsonOptions),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
} 