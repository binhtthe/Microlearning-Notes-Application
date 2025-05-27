using System;
using System.Net;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using Common.Responses;
using UserManagementFunction.Services;
using UserManagementFunction.Utils;

namespace UserManagementFunction.Handlers
{
    public class CreateUserHandler
    {
        private readonly IUserService _userService;
        private readonly JsonSerializerOptions _jsonOptions;

        public CreateUserHandler(IUserService userService)
        {
            _userService = userService;
            _jsonOptions = new JsonSerializerOptions
            {
                Converters = { new DateOnlyJsonConverter() }
            };
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> CreateUserAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var createRequest = JsonSerializer.Deserialize<CreateUserRequest>(request.Body, _jsonOptions);
                
                if (createRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonSerializer.Serialize(new ApiResponse
                        {
                            Success = false,
                            Message = "Invalid user data"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                
                var user = new User
                {
                    Email = createRequest.Email ?? string.Empty,
                    Username = createRequest.Username ?? string.Empty,
                    Image = createRequest.Image ?? string.Empty,
                    IsActive = createRequest.IsActive,
                    CreatedAt = DateOnly.FromDateTime(DateTime.UtcNow)
                };
                
                var createdUser = await _userService.CreateUserAsync(user);
                var response = UserResponse.FromUser(createdUser);
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.Created,
                    Body = JsonSerializer.Serialize(response, _jsonOptions),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (JsonException ex)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.BadRequest,
                    Body = JsonSerializer.Serialize(new ApiResponse
                    {
                        Success = false,
                        Message = $"Invalid JSON format: {ex.Message}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 