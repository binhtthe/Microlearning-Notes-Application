using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class DeleteUserPreferenceHandler : BaseHandler, IHandler
    {
        private readonly IUserPreferenceService _userPreferenceService;

        public DeleteUserPreferenceHandler(IUserPreferenceService userPreferenceService)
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
                await _userPreferenceService.DeleteUserPreferenceAsync(userId);
                return Ok(new { message = "User preferences deleted successfully." });
            }
            catch (Exception ex)
            {
                return BadRequest("An error occurred while deleting user preferences.");
            }
        }
    }
} 