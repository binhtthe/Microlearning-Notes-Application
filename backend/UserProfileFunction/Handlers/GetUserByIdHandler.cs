using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Responses;
using System.Reflection.Metadata;
using System.Threading.Tasks;
using UserProfileFunction.Services;
using System;

namespace UserProfileFunction.Handlers
{
    public class GetUserByIdHandler : BaseHandler, IHandler
    {
        private readonly IUserService _userService;
        private readonly IUserProfileService _userProfileService;

        public GetUserByIdHandler(IUserService userService, IUserProfileService userProfileService)
        {
            _userService = userService;
            _userProfileService = userProfileService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"Request path parameters: {string.Join(", ", request.PathParameters)}");

                if (!request.PathParameters.TryGetValue("userId", out string userId))
                {
                    Console.WriteLine("User ID not found in path parameters");
                    return BadRequest("User ID is required");
                }

                Console.WriteLine($"Looking up user with ID: {userId}");

                var user = await _userService.GetByIdAsync(userId);
                Console.WriteLine($"User lookup result: {(user != null ? "Found" : "Not found")}");

                if (user == null)
                {
                    Console.WriteLine($"User with ID {userId} not found in database");
                    return NotFound($"User with ID {userId} not found");
                }

                // Get user profile data
                Console.WriteLine($"Looking up profile for user ID: {userId}");
                var userProfile = await _userProfileService.GetByUserIdAsync(userId);
                Console.WriteLine($"Profile lookup result: {(userProfile != null ? "Found" : "Not found")}");

                // Create default profile if it doesn't exist
                if (userProfile == null)
                {
                    Console.WriteLine($"Creating default profile for user ID: {userId}");
                    userProfile = new UserProfile
                    {
                        UserId = userId,
                        Avatar = string.Empty,
                        Timezone = "UTC",
                        Language = "en-US",
                        Bio = string.Empty
                    };
                }

                // Map to response
                var response = new UserResponse
                {
                    // User data
                    UserId = user.UserId,
                    Email = user.Email,
                    FirstName = user.FirstName,
                    LastName = user.LastName,
                    CreatedAt = user.CreatedAt,
                    LastLogin = user.LastLogin,
                    IsVerified = user.IsVerified,
                    SubscriptionTier = user.SubscriptionTier,
                    SubscriptionExpiry = user.SubscriptionExpiry,
                    
                    // User profile data
                    Avatar = userProfile.Avatar,
                    Timezone = userProfile.Timezone,
                    Language = userProfile.Language,
                    Bio = userProfile.Bio
                };

                Console.WriteLine($"Successfully created response for user ID: {userId}");
                return Ok(new ApiResponse<UserResponse>
                {
                    Success = true,
                    Data = response
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in GetUserByIdHandler: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return BadRequest($"An error occurred: {ex.Message}");
            }
        }
    }
}