using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using PaymentFunction.Services;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class GetUserProfileHandler : BaseHandler
    {
        private readonly UserService _userService;

        public GetUserProfileHandler(UserService userService)
        {
            _userService = userService;
        }

        /// <summary>
        /// API: GET /payment/user/{userId}/profile
        /// Lấy thông tin user profile bao gồm role và subscription info
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserProfileAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting user profile for: {userId}");

                var userProfile = await _userService.GetUserProfileWithSubscriptionStatusAsync(userId);
                if (userProfile == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "User not found");
                }

                return CreateSuccessResponse(userProfile);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user profile: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}