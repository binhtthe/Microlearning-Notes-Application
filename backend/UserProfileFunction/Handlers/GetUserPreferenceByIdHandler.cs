using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class GetUserPreferenceByIdHandler : BaseHandler, IHandler
    {
        private readonly IUserPreferenceService _userPreferenceService;

        public GetUserPreferenceByIdHandler(IUserPreferenceService userPreferenceService)
        {
            _userPreferenceService = userPreferenceService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            if (!request.PathParameters.TryGetValue("userId", out var userId) || string.IsNullOrEmpty(userId))
            {
                return BadRequest("User ID is missing.");
            }

            try
            {
                var userPreference = await _userPreferenceService.GetUserPreferenceByIdAsync(userId);

                if (userPreference == null)
                {
                    return NotFound("User preferences not found for this user.");
                }

                return Ok(userPreference);
            }
            catch (Exception ex)
            {
                return BadRequest("An error occurred while retrieving user preferences.");
            }
        }
    }
} 