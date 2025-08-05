using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Base;
using System;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class GetPaymentStatsHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetPaymentStatsHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/stats/{userId}
        /// Get payment statistics for user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentStatsAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting payment stats for user: {userId}");

                var paymentHistory = await _paymentRepository.GetUserPaymentHistoryAsync(userId);
                var activeSubscriptions = await _paymentRepository.GetActiveSubscriptionsAsync(userId);

                var stats = new PaymentStatsResponse
                {
                    UserId = userId,
                    TotalTransactions = paymentHistory.Count,
                    CompletedTransactions = paymentHistory.Count(p => p.PaymentStatus == PaymentStatus.Completed),
                    FailedTransactions = paymentHistory.Count(p => p.PaymentStatus == PaymentStatus.Failed),
                    PendingTransactions = paymentHistory.Count(p => p.PaymentStatus == PaymentStatus.Pending),
                    TotalAmountSpent = paymentHistory
                        .Where(p => p.PaymentStatus == PaymentStatus.Completed)
                        .Sum(p => p.Amount),
                    ActiveSubscriptions = activeSubscriptions.Count,
                    FirstPaymentDate = paymentHistory
                        .Where(p => p.PaymentStatus == PaymentStatus.Completed)
                        .OrderBy(p => p.CreatedAt)
                        .FirstOrDefault()?.CreatedAt,
                    LastPaymentDate = paymentHistory
                        .Where(p => p.PaymentStatus == PaymentStatus.Completed)
                        .OrderByDescending(p => p.CreatedAt)
                        .FirstOrDefault()?.CreatedAt
                };

                return CreateSuccessResponse(stats);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment stats: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}