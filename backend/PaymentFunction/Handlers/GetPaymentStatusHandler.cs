using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class GetPaymentStatusHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetPaymentStatusHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: GET /payment/status/{transactionId}
        /// Lấy trạng thái thanh toán
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentStatusAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Getting payment status for: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    context.Logger.LogWarning($"Transaction not found: {transactionId}");
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                var response = new PaymentStatusResponse
                {
                    TransactionId = transaction.TransactionId,
                    Status = transaction.Status,
                    Amount = transaction.Amount,
                    SubscriptionType = transaction.SubscriptionType,
                    BillingCycle = transaction.BillingCycle,
                    CreatedAt = transaction.CreatedAt,
                    CompletedAt = transaction.CompletedAt,
                    FailureReason = transaction.FailureReason
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment status: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}