using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Repositories;
using PaymentFunction.Base;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class GetUserActivePlansHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetUserActivePlansHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/user/{userId}/active-plans
        /// Lấy danh sách các plan đang active của user (chưa hết hạn)
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserActivePlansAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting active plans for user: {userId}");

                // Lấy tất cả completed subscriptions
                var completedSubscriptions = await _paymentRepository.GetUserPaymentHistoryAsync(userId);
                var successfulSubscriptions = completedSubscriptions
                    .Where(s => s.PaymentStatus == PaymentStatus.Completed && s.CompletedAt.HasValue)
                    .ToList();

                var activePlans = new List<object>();
                var now = DateTime.UtcNow;

                // Group by subscription type để check từng loại
                var groupedByType = successfulSubscriptions.GroupBy(s => s.SubscriptionType);

                foreach (var group in groupedByType)
                {
                    // Lấy subscription gần nhất của type này
                    var latestSubscription = group.OrderByDescending(s => s.CompletedAt).First();

                    // Tính expiry date
                    var expiryDate = latestSubscription.BillingCycle == 1
                        ? latestSubscription.CompletedAt.Value.AddMonths(1)
                        : latestSubscription.CompletedAt.Value.AddYears(1);

                    // Chỉ add vào activePlans nếu chưa hết hạn
                    if (now <= expiryDate)
                    {
                        activePlans.Add(new
                        {
                            SubscriptionType = latestSubscription.SubscriptionType,
                            IsActive = true,
                            ExpiryDate = expiryDate,
                            DaysUntilExpiry = (int)(expiryDate - now).TotalDays,
                            TransactionId = latestSubscription.TransactionId
                        });
                    }
                }

                context.Logger.LogInformation($"Found {activePlans.Count} active plans for user: {userId}");
                return CreateSuccessResponse(new { activePlans });
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user active plans: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}