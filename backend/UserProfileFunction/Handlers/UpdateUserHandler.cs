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
                    // Try to parse as direct update
                    var directUpdate = DeserializeBody<UpdateUserRequest>(request.Body);
                    if (directUpdate == null)
                    {
                        return BadRequest("Invalid user data");
                    }
                    updateRequest = new UpdateUserWithProfileRequest
                    {
                        User = directUpdate,
                        Profile = new UpdateUserProfileRequest
                        {
                            Avatar = directUpdate.Profile?.Avatar,
                            Timezone = directUpdate.Profile?.Timezone,
                            Language = directUpdate.Profile?.Language,
                            Bio = directUpdate.Profile?.Bio
                        }
                    };
                }

                // Get the existing user first
                var existingUser = await _userService.GetByIdAsync(userId);
                if (existingUser == null)
                {
                    return NotFound($"User with ID {userId} not found");
                }

                Console.WriteLine($"[DEBUG] Request data: Email={updateRequest.User?.Email}, FirstName={updateRequest.User?.FirstName}, LastName={updateRequest.User?.LastName}, IsVerified={updateRequest.User?.IsVerified}");

                // Ensure Profile object exists
                if (existingUser.Profile == null)
                {
                    existingUser.Profile = new UserProfile
                    {
                        UserId = userId,
                        Avatar = string.Empty,
                        Timezone = "UTC",
                        Language = "en-US",
                        Bio = string.Empty
                    };
                }

                // Update user data
                if (updateRequest.User != null)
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
                }

                // Update profile data
                if (updateRequest.Profile != null)
                {
                    // Update profile fields
                    if (updateRequest.Profile.Avatar != null)
                        existingUser.Profile.Avatar = updateRequest.Profile.Avatar;

                    if (updateRequest.Profile.Timezone != null)
                        existingUser.Profile.Timezone = updateRequest.Profile.Timezone;

                    if (updateRequest.Profile.Language != null)
                        existingUser.Profile.Language = updateRequest.Profile.Language;

                    if (updateRequest.Profile.Bio != null)
                        existingUser.Profile.Bio = updateRequest.Profile.Bio;

                    // Update profile in database
                    var updatedProfile = await _userProfileService.UpdateAsync(existingUser.Profile, userId);
                    existingUser.Profile = updatedProfile; // Ensure we use the updated profile
                }

                Console.WriteLine($"[DEBUG] Existing user before update: Email={existingUser.Email}, FirstName={existingUser.FirstName}, LastName={existingUser.LastName}, IsVerified={existingUser.IsVerified}");

                // Update user in database
                var result = await _userService.UpdateAsync(existingUser, userId);

                // Ensure we have the latest profile data
                if (result.Profile == null)
                {
                    result.Profile = await _userProfileService.GetByUserIdAsync(userId);
                }

                Console.WriteLine($"[DEBUG] Result after update: Email={result.Email}, FirstName={result.FirstName}, LastName={result.LastName}, IsVerified={result.IsVerified}");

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
                    Avatar = result.Profile?.Avatar ?? string.Empty,
                    Timezone = result.Profile?.Timezone ?? "UTC",
                    Language = result.Profile?.Language ?? "en-US",
                    Bio = result.Profile?.Bio ?? string.Empty
                };

                Console.WriteLine($"[DEBUG] Response data: UserId={response.UserId}, Email={response.Email}, FirstName={response.FirstName}, LastName={response.LastName}, IsVerified={response.IsVerified}, SubscriptionTier={response.SubscriptionTier}");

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
                return BadRequest($"Invalid JSON format: {ex.Message}");
            }
            catch (Exception ex)
            {
           
                //test
                Console.WriteLine($"[ERROR] Exception: {ex.Message}");
                Console.WriteLine($"[ERROR] StackTrace: {ex.StackTrace}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(new ApiResponse<string>
                    {
                        Success = false,
                        Message = "Internal Server Error",
                        Error = ex.Message
                    })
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