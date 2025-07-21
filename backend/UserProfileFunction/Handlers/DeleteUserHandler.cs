using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using System.Threading.Tasks;
using UserProfileFunction.Services;
using System;
using System.Collections.Generic;

namespace UserProfileFunction.Handlers
{
    public class DeleteUserHandler : BaseHandler, IHandler
    {
        private readonly IUserService _userService;
        private readonly IUserProfileService _userProfileService;

        public DeleteUserHandler(IUserService userService, IUserProfileService userProfileService)
        {
            _userService = userService;
            _userProfileService = userProfileService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            string userId = null;
            try
            {
                if (!request.PathParameters.TryGetValue("userId", out userId))
                {
                    return BadRequest("User ID is required");
                }

                // First check if user exists
                var user = await _userService.GetByIdAsync(userId);
                if (user == null)
                {
                    return NotFound($"User with ID {userId} not found");
                }

                Console.WriteLine($"[INFO] Starting cascade deletion for user {userId}");

                // Track deletion results for detailed reporting
                var deletionResults = new List<string>();
                var hasErrors = false;

                // Step 1: Delete user preferences
                try
                {
                    var preferencesDeleted = await _userService.DeleteUserPreferencesAsync(userId);
                    if (preferencesDeleted)
                    {
                        deletionResults.Add("user preferences");
                    }
                    else
                    {
                        deletionResults.Add("user preferences (with warnings)");
                        hasErrors = true;
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ERROR] Failed to delete user preferences: {ex.Message}");
                    deletionResults.Add("user preferences (failed)");
                    hasErrors = true;
                }

                // Step 2: Delete user content (notes and atoms)
                try
                {
                    var contentDeleted = await _userService.DeleteUserContentAsync(userId);
                    if (contentDeleted)
                    {
                        deletionResults.Add("notes and atoms");
                    }
                    else
                    {
                        deletionResults.Add("notes and atoms (with warnings)");
                        hasErrors = true;
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ERROR] Failed to delete user content: {ex.Message}");
                    deletionResults.Add("notes and atoms (failed)");
                    hasErrors = true;
                }

                // Step 3: Delete user profile
                try
                {
                    await _userProfileService.DeleteAsync(userId);
                    deletionResults.Add("user profile");
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ERROR] Failed to delete user profile: {ex.Message}");
                    deletionResults.Add("user profile (failed)");
                    hasErrors = true;
                }

                // Step 4: Finally delete the user record
                var userDeleted = await _userService.DeleteAsync(userId);
                if (!userDeleted)
                {
                    return InternalServerError("Failed to delete user account record");
                }

                deletionResults.Add("user account");

                // Prepare success message
                var deletedItems = string.Join(", ", deletionResults);
                var message = hasErrors
                    ? $"User account deleted with some warnings. Deleted: {deletedItems}"
                    : $"User account and all associated data deleted successfully. Deleted: {deletedItems}";

                Console.WriteLine($"[INFO] Cascade deletion completed for user {userId}. Status: {(hasErrors ? "WITH WARNINGS" : "SUCCESS")}");

                return Ok(new ApiResponse<bool>
                {
                    Success = true,
                    Data = true,
                    Message = message
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Critical error during cascade deletion for user {userId}: {ex.Message}");
                return InternalServerError($"An error occurred while deleting user account: {ex.Message}");
            }
        }
    }
}