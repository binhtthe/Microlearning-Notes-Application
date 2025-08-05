using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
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
    public class GetUserExpiredPlansHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetUserExpiredPlansHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/user/{userId}/expired-plans
        /// Lấy danh sách các gói đã hết hạn của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserExpiredPlansAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting expired plans for user: {userId}");

                // Lấy tất cả completed subscriptions
                var completedSubscriptions = await _paymentRepository.GetUserPaymentHistoryAsync(userId);
                var successfulSubscriptions = completedSubscriptions
                    .Where(s => s.PaymentStatus == PaymentStatus.Completed && s.CompletedAt.HasValue)
                    .ToList();

                var expiredPlans = new List<object>();
                var now = DateTime.UtcNow;

                // Group by subscription type để check từng loại
                var groupedByType = successfulSubscriptions.GroupBy(s => s.SubscriptionType);

                foreach (var group in groupedByType)
                {
                    // Lấy tất cả subscriptions của type này, sắp xếp theo thời gian
                    var subscriptionsOfType = group.OrderByDescending(s => s.CompletedAt).ToList();

                    foreach (var subscription in subscriptionsOfType)
                    {
                        // Tính expiry date
                        var expiryDate = subscription.BillingCycle == 1
                            ? subscription.CompletedAt.Value.AddMonths(1)
                            : subscription.CompletedAt.Value.AddYears(1);

                        // Chỉ add vào expiredPlans nếu đã hết hạn
                        if (now > expiryDate)
                        {
                            var daysExpired = (int)(now - expiryDate).TotalDays;

                            expiredPlans.Add(new
                            {
                                TransactionId = subscription.TransactionId,
                                SubscriptionType = subscription.SubscriptionType,
                                BillingCycle = subscription.BillingCycle,
                                Amount = subscription.Amount,
                                CompletedAt = subscription.CompletedAt,
                                ExpiryDate = expiryDate,
                                DaysExpired = daysExpired,
                                IsExpired = true,
                                CanRenew = true
                            });
                        }
                    }
                }

                // Sắp xếp theo thời gian hết hạn (gần nhất trước)
                expiredPlans = expiredPlans.OrderByDescending(p => ((dynamic)p).ExpiryDate).ToList();

                context.Logger.LogInformation($"Found {expiredPlans.Count} expired plans for user: {userId}");

                var response = new ExpiredPlansResponse
                {
                    UserId = userId,
                    TotalExpiredPlans = expiredPlans.Count,
                    ExpiredPlans = expiredPlans
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user expired plans: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}