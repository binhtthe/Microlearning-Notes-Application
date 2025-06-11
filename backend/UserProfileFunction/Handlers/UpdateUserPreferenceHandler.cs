using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class UpdateUserPreferenceHandler : BaseHandler, IHandler
    {
        private readonly IUserPreferenceService _userPreferenceService;

        public UpdateUserPreferenceHandler(IUserPreferenceService userPreferenceService)
        {
            _userPreferenceService = userPreferenceService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            if (!request.PathParameters.TryGetValue("userId", out var userId) || string.IsNullOrEmpty(userId))
            {
                return BadRequest("User ID is missing.");
            }

            if (string.IsNullOrEmpty(request.Body))
            {
                return BadRequest("Request body is required.");
            }

            try
            {
                var updateRequest = JsonHelper.Deserialize<UpdateUserPreferenceRequest>(request.Body);
                if (updateRequest == null)
                {
                    return BadRequest("Invalid request body format.");
                }

                var updatedPreference = await _userPreferenceService.UpdateUserPreferenceAsync(userId, updateRequest);
                
                if (updatedPreference == null)
                {
                    return NotFound("User preferences not found for this user.");
                }

                return Ok(updatedPreference);
            }
            catch (Exception ex)
            {
                return BadRequest("An error occurred while updating user preferences.");
            }
        }
    }
} 