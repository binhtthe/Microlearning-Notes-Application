using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using UserProfileFunction.Services;
using System;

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
                Console.WriteLine($"Request body: {request.Body}");
                var updateRequest = JsonHelper.Deserialize<UpdateUserPreferenceRequest>(request.Body);
                if (updateRequest == null)
                {
                    return BadRequest("Invalid request body format.");
                }

                Console.WriteLine($"Deserialized request: {JsonHelper.SerializePretty(updateRequest)}");
                var updatedPreference = await _userPreferenceService.UpdateUserPreferenceAsync(userId, updateRequest);
                
                if (updatedPreference == null)
                {
                    return NotFound("User preferences not found for this user.");
                }

                return Ok(updatedPreference);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in UpdateUserPreferenceHandler: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"Inner exception: {ex.InnerException.Message}");
                    Console.WriteLine($"Inner exception stack trace: {ex.InnerException.StackTrace}");
                }
                return BadRequest($"An error occurred while updating user preferences: {ex.Message}");
            }
        }
    }
} 