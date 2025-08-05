using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Base;
using System;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class GetUserSubscriptionsHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetUserSubscriptionsHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/subscriptions/{userId}
        /// Lấy danh sách subscription của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserSubscriptionsAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting subscriptions for user: {userId}");

                var activeSubscriptions = await _paymentRepository.GetActiveSubscriptionsAsync(userId);

                var subscriptions = new List<SubscriptionInfo>();
                foreach (var s in activeSubscriptions)
                {
                    subscriptions.Add(new SubscriptionInfo
                    {
                        SubscriptionType = s.SubscriptionType,
                        BillingCycle = s.BillingCycle,
                        Amount = s.Amount,
                        CompletedAt = s.CompletedAt,
                        ExpiryDate = s.BillingCycle == 1
                            ? s.CompletedAt?.AddMonths(1)
                            : s.CompletedAt?.AddYears(1),
                        IsActive = true
                    });
                }

                var response = new UserSubscriptionsResponse
                {
                    Subscriptions = subscriptions
                };

                context.Logger.LogInformation($"Found {subscriptions.Count} active subscriptions for user: {userId}");
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user subscriptions: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}