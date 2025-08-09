using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Base;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class GetActiveSubscriptionsHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetActiveSubscriptionsHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/user/{userId}/active
        /// Get all active subscriptions with expiry details
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetActiveSubscriptionsWithDetailsAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting active subscriptions with details for user: {userId}");

                var activeSubscriptions = await _paymentRepository.GetActiveSubscriptionsAsync(userId);

                var subscriptionsWithDetails = new List<SubscriptionDetailResponse>();
                foreach (var s in activeSubscriptions)
                {
                    var expiryDate = s.BillingCycle == 1
                        ? s.CompletedAt?.AddMonths(1)
                        : s.CompletedAt?.AddYears(1);

                    var daysUntilExpiry = expiryDate.HasValue
                        ? (int)(expiryDate.Value - DateTime.UtcNow).TotalDays
                        : 0;

                    subscriptionsWithDetails.Add(new SubscriptionDetailResponse
                    {
                        TransactionId = s.TransactionId,
                        SubscriptionType = s.SubscriptionType,
                        BillingCycle = s.BillingCycle,
                        Amount = s.Amount,
                        CompletedAt = s.CompletedAt,
                        ExpiryDate = expiryDate,
                        DaysUntilExpiry = daysUntilExpiry,
                        IsActive = daysUntilExpiry > 0,
                        Status = daysUntilExpiry > 7 ? "Active" : daysUntilExpiry > 0 ? "Expiring Soon" : "Expired"
                    });
                }

                var response = new UserSubscriptionsDetailResponse
                {
                    UserId = userId,
                    TotalActiveSubscriptions = subscriptionsWithDetails.Count(s => s.IsActive),
                    Subscriptions = subscriptionsWithDetails
                };

                context.Logger.LogInformation($"Found {subscriptionsWithDetails.Count} subscriptions for user: {userId}");
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting active subscriptions: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}