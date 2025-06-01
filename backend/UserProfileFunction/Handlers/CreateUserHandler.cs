using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System;
using System.Text.Json;
using System.Threading.Tasks;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class CreateUserHandler : BaseHandler, IHandler
    {
        private readonly IUserService _userService;
        private readonly IUserProfileService _userProfileService;

        public CreateUserHandler(IUserService userService, IUserProfileService userProfileService)
        {
            _userService = userService;
            _userProfileService = userProfileService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var createRequest = DeserializeBody<CreateUserWithProfileRequest>(request.Body);
                
                if (createRequest == null)
                {
                    return BadRequest("Invalid user data");
                }
                
                // Map request to User model
                var user = new User
                {
                    Email = createRequest.User.Email,
                    FirstName = createRequest.User.FirstName,
                    LastName = createRequest.User.LastName,
                    IsVerified = createRequest.User.IsVerified,
                    SubscriptionTier = createRequest.User.SubscriptionTier ?? "free",
                    CreatedAt = DateTime.UtcNow,
                    LastLogin = DateTime.UtcNow
                };
                
                // Set subscription expiry if provided
                if (createRequest.User.SubscriptionExpiry.HasValue)
                {
                    user.SubscriptionExpiry = createRequest.User.SubscriptionExpiry.Value;
                }
                else
                {
                    // Default expiry depends on subscription tier
                    user.SubscriptionExpiry = createRequest.User.SubscriptionTier == "free" 
                        ? DateTime.UtcNow.AddYears(100)  // Effectively never expires for free tier
                        : DateTime.UtcNow.AddMonths(1);  // Default 1 month for paid tiers
                }
                
                // Create user first to get the userId
                var createdUser = await _userService.CreateAsync(user);
                
                // Now create user profile
                var userProfile = new UserProfile
                {
                    UserId = createdUser.UserId,
                    Avatar = createRequest.Profile?.Avatar ?? string.Empty,
                    Timezone = createRequest.Profile?.Timezone ?? "UTC",
                    Language = createRequest.Profile?.Language ?? "en-US",
                    Bio = createRequest.Profile?.Bio ?? string.Empty,
                    UpdatedAt = DateTime.UtcNow
                };
                
                var createdProfile = await _userProfileService.CreateAsync(userProfile);
                
                // Map to response
                var response = new UserResponse
                {
                    // User data
                    UserId = createdUser.UserId,
                    Email = createdUser.Email,
                    FirstName = createdUser.FirstName,
                    LastName = createdUser.LastName,
                    CreatedAt = createdUser.CreatedAt,
                    LastLogin = createdUser.LastLogin,
                    IsVerified = createdUser.IsVerified,
                    SubscriptionTier = createdUser.SubscriptionTier,
                    SubscriptionExpiry = createdUser.SubscriptionExpiry,
                    
                    // User profile data
                    Avatar = createdProfile.Avatar,
                    Timezone = createdProfile.Timezone,
                    Language = createdProfile.Language,
                    Bio = createdProfile.Bio
                };
                
                // Add profile to response if it was created
                if (createdUser.Profile != null)
                {
                    response.Profile = new UserProfileResponse
                    {
                        UserId = createdUser.Profile.UserId,
                        Avatar = createdUser.Profile.Avatar,
                        Timezone = createdUser.Profile.Timezone,
                        Language = createdUser.Profile.Language,
                        Bio = createdUser.Profile.Bio,
                        UpdatedAt = createdUser.Profile.UpdatedAt
                    };
                }
                
                return Created(new ApiResponse<UserResponse>
                {
                    Success = true,
                    Data = response,
                    Message = "User and user profile created successfully"
                });
            }
            catch (JsonException ex)
            {
                return BadRequest($"Invalid JSON format: {ex.Message}");
            }
        }
    }
    
    // Helper class to handle both user and profile creation in one request
    public class CreateUserWithProfileRequest
    {
        public CreateUserRequest User { get; set; }
        public CreateUserProfileRequest Profile { get; set; }
    }
} 