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
    public class GetPaymentHistoryHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetPaymentHistoryHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/history/{userId}
        /// Lấy lịch sử thanh toán của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentHistoryAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting payment history for user: {userId}");

                var paymentHistory = await _paymentRepository.GetUserPaymentHistoryAsync(userId);

                var historyResponse = new List<PaymentStatusResponse>();
                foreach (var p in paymentHistory)
                {
                    historyResponse.Add(new PaymentStatusResponse
                    {
                        TransactionId = p.TransactionId,
                        Status = p.Status,
                        Amount = p.Amount,
                        SubscriptionType = p.SubscriptionType,
                        BillingCycle = p.BillingCycle,
                        CreatedAt = p.CreatedAt,
                        CompletedAt = p.CompletedAt,
                        FailureReason = p.FailureReason
                    });
                }

                // Sort by CreatedAt descending
                historyResponse = historyResponse.OrderByDescending(p => p.CreatedAt).ToList();

                context.Logger.LogInformation($"Found {historyResponse.Count} payment records for user: {userId}");
                return CreateSuccessResponse(historyResponse);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment history: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}