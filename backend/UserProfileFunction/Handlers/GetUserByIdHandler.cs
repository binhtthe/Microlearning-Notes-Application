using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Responses;
using System.Threading.Tasks;
using UserProfileFunction.Services;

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
            if (!request.PathParameters.TryGetValue("userId", out string userId))
            {
                return BadRequest("User ID is required");
            }

            var user = await _userService.GetByIdAsync(userId);
            
            if (user == null)
            {
                return NotFound($"User with ID {userId} not found");
            }
            
            // Get user profile data
            var userProfile = await _userProfileService.GetByUserIdAsync(userId);
            
            // Create default profile if it doesn't exist
            if (userProfile == null)
            {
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
            
            // Add profile if exists
            if (user.Profile != null)
            {
                response.Profile = new UserProfileResponse
                {
                    UserId = user.Profile.UserId,
                    Avatar = user.Profile.Avatar,
                    Timezone = user.Profile.Timezone,
                    Language = user.Profile.Language,
                    Bio = user.Profile.Bio,
                    UpdatedAt = user.Profile.UpdatedAt
                };
            }
            
            return Ok(new ApiResponse<UserResponse>
            {
                Success = true,
                Data = response
            });
        }
    }
} 