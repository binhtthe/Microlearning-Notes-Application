using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System.Text.Json;
using System.Threading.Tasks;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class UpdateUserHandler : BaseHandler, IHandler
    {
        private readonly IUserService _userService;
        private readonly IUserProfileService _userProfileService;

        public UpdateUserHandler(IUserService userService, IUserProfileService userProfileService)
        {
            _userService = userService;
            _userProfileService = userProfileService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                if (!request.PathParameters.TryGetValue("userId", out string userId))
                {
                    return BadRequest("User ID is required");
                }

                // Parse the request body
                var updateRequest = DeserializeBody<UpdateUserWithProfileRequest>(request.Body);
                if (updateRequest == null)
                {
                    return BadRequest("Invalid user data");
                }

                // Get the existing user first
                var existingUser = await _userService.GetByIdAsync(userId);
                if (existingUser == null)
                {
                    return NotFound($"User with ID {userId} not found");
                }

                // Update user data
                if (updateRequest.User  != null)
                {
                    // Update only the fields that were provided
                    if (updateRequest.User.Email != null)
                        existingUser.Email = updateRequest.User.Email;

                    if (updateRequest.User.FirstName != null)
                        existingUser.FirstName = updateRequest.User.FirstName;

                    if (updateRequest.User.LastName != null)
                        existingUser.LastName = updateRequest.User.LastName;

                    if (updateRequest.User.IsVerified.HasValue)
                        existingUser.IsVerified = updateRequest.User.IsVerified.Value;

                    if (updateRequest.User.SubscriptionTier != null)
                        existingUser.SubscriptionTier = updateRequest.User.SubscriptionTier;

                    if (updateRequest.User.SubscriptionExpiry.HasValue)
                        existingUser.SubscriptionExpiry = updateRequest.User.SubscriptionExpiry.Value;

                    if (updateRequest.User.LastLogin.HasValue)
                        existingUser.LastLogin = updateRequest.User.LastLogin.Value;

                    await _userService.UpdateAsync(existingUser, userId);
                }

                // Update profile data
                UserProfile updatedProfile = null;
                if (updateRequest.Profile != null)
                {
                    var userProfile = new UserProfile
                    {
                        UserId = userId
                    };

                    // Get existing profile if it exists
                    var existingProfile = await _userProfileService.GetByUserIdAsync(userId);
                    if (existingProfile != null)
                    {
                        userProfile = existingProfile;
                    }

                    // Update profile fields
                    if (updateRequest.Profile.Avatar != null)
                        userProfile.Avatar = updateRequest.Profile.Avatar;

                    if (updateRequest.Profile.Timezone != null)
                        userProfile.Timezone = updateRequest.Profile.Timezone;

                    if (updateRequest.Profile.Language != null)
                        userProfile.Language = updateRequest.Profile.Language;

                    if (updateRequest.Profile.Bio != null)
                        userProfile.Bio = updateRequest.Profile.Bio;

                    updatedProfile = await _userProfileService.UpdateAsync(userProfile, userId);

                    if (updateRequest.User.Profile.Avatar != null)
                        existingUser.Profile.Avatar = userProfile.Avatar;
                    if (updateRequest.User.Profile.Timezone != null)
                        existingUser.Profile.Timezone = userProfile.Timezone;
                    if(updateRequest.User.Profile.Language != null)
                        existingUser.Profile.Language = userProfile.Language;
                    if(updateRequest.Profile.Bio != null)
                        existingUser.Profile.Bio = userProfile.Bio;

                    await _userService.UpdateAsync(existingUser, userId);
                }
                else
                {
                    // Get the existing profile or create a default one
                    updatedProfile = await _userProfileService.GetByUserIdAsync(userId);
                    if (updatedProfile == null)
                    {
                        updatedProfile = new UserProfile
                        {
                            UserId = userId,
                            Avatar = string.Empty,
                            Timezone = "UTC",
                            Language = "en-US",
                            Bio = string.Empty
                        };
                    }
                }
                var result = await _userService.UpdateAsync(existingUser, userId);
                // Map to response
                var response = new UserResponse
                {
                    // User data
                    UserId = result.UserId,
                    Email = result.Email,
                    FirstName = result.FirstName,
                    LastName = result.LastName,
                    CreatedAt = result.CreatedAt,
                    LastLogin = result.LastLogin,
                    IsVerified = result.IsVerified,
                    SubscriptionTier = result.SubscriptionTier,
                    SubscriptionExpiry = result.SubscriptionExpiry,

                    // User profile data
                    Avatar = result.Profile.Avatar,
                    Timezone = result.Profile.Timezone,
                    Language = result.Profile.Language,
                    Bio = result.Profile.Bio,
                    //UpdatedAt = result.Profile.UpdatedAt
                };
                

                // Add profile to response if it exists
                //if (result.Profile != null)
                //{
                //    response.Profile = new UserProfileResponse
                //    {
                //        UserId = result.Profile.UserId,
                //        Avatar = result.Profile.Avatar,
                //        Timezone = result.Profile.Timezone,
                //        Language = result.Profile.Language,
                //        Bio = result.Profile.Bio,
                //        UpdatedAt = result.Profile.UpdatedAt
                //    };
                //}

                return Ok(new ApiResponse<UserResponse>
                {
                    Success = true,
                    Data = response,
                    Message = "User updated successfully"
                });
            }
            catch (JsonException ex)
            {
                Console.WriteLine($"[ERROR] Exception: {ex.Message}");
                Console.WriteLine($"[ERROR] StackTrace: {ex.StackTrace}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = "Internal Server Error"
                };
            }

        
        }
    }

    // Helper class to handle both user and profile updates in one request
    public class UpdateUserWithProfileRequest
    {
        public UpdateUserRequest User { get; set; }
        public UpdateUserProfileRequest Profile { get; set; }
    }
}