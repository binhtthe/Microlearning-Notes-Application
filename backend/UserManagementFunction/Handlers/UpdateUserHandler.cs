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
    public class UpdateUserHandler
    {
        private readonly IUserService _userService;
        private readonly JsonSerializerOptions _jsonOptions;

        public UpdateUserHandler(IUserService userService)
        {
            _userService = userService;
            _jsonOptions = new JsonSerializerOptions
            {
                Converters = { new DateOnlyJsonConverter() }
            };
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> UpdateUserAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            try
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

                var updateRequest = JsonSerializer.Deserialize<UpdateUserRequest>(request.Body, _jsonOptions);
                if (updateRequest == null)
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
                
                // Update user properties
                existingUser.Email = updateRequest.Email ?? existingUser.Email;
                existingUser.Username = updateRequest.Username ?? existingUser.Username;
                existingUser.IsActive = updateRequest.IsActive;
                if (updateRequest.Image != null)
                {
                    existingUser.Image = updateRequest.Image;
                }
                
                var updatedUser = await _userService.UpdateUserAsync(existingUser);
                var response = UserResponse.FromUser(updatedUser);
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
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