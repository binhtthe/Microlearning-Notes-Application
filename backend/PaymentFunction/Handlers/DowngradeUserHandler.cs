using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using PaymentFunction.Services;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class DowngradeUserHandler : BaseHandler
    {
        private readonly IUserService _userService;

        public DowngradeUserHandler(IUserService userService)
        {
            _userService = userService;
        }

        /// <summary>
        /// API: POST /payment/user/{userId}/downgrade
        /// Manually downgrade user to basic (for admin use)
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> DowngradeUserAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Downgrading user to basic: {userId}");

                var user = await _userService.DowngradeUserToBasicAsync(userId);

                var result = new
                {
                    UserId = user.UserId,
                    NewRole = user.Role,
                    NewSubscriptionTier = user.SubscriptionTier,
                    UpdatedAt = DateTime.UtcNow,
                    Message = "User successfully downgraded to basic"
                };

                return CreateSuccessResponse(result);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error downgrading user: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message);
            }
        }
    }
}