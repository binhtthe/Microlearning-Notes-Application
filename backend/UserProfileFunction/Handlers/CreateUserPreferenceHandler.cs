using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class CreateUserPreferenceHandler : BaseHandler, IHandler
    {
        private readonly IUserPreferenceService _userPreferenceService;

        public CreateUserPreferenceHandler(IUserPreferenceService userPreferenceService)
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
                var createRequest = JsonHelper.Deserialize<CreateUserPreferenceRequest>(request.Body);
                if (createRequest == null)
                {
                    return BadRequest("Invalid request body format.");
                }

                var createdPreference = await _userPreferenceService.CreateUserPreferenceAsync(userId, createRequest);
                return Created(createdPreference);
            }
            catch (Exception ex)
            {
                return BadRequest("An error occurred while creating user preferences.");
            }
        }
    }
} 