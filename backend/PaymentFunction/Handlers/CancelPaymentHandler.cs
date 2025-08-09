using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class CancelPaymentHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public CancelPaymentHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: POST /payment/cancel/{transactionId}
        /// Cancel a pending payment transaction
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> CancelPaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Canceling payment for: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                // Only allow canceling pending transactions
                if (transaction.PaymentStatus != PaymentStatus.Pending)
                {
                    var response = new PaymentCancellationResponse
                    {
                        TransactionId = transactionId,
                        Success = false,
                        Message = $"Cannot cancel transaction with status: {transaction.Status}",
                        CancelledAt = null
                    };
                    return CreateSuccessResponse(response);
                }

                // Update transaction to cancelled
                transaction.PaymentStatus = PaymentStatus.Cancelled;
                transaction.UpdatedAt = DateTime.UtcNow;
                transaction.FailureReason = "Cancelled by user";

                await _paymentRepository.UpdatePaymentTransactionAsync(transaction);

                context.Logger.LogInformation($"Transaction cancelled: {transactionId}");

                var successResponse = new PaymentCancellationResponse
                {
                    TransactionId = transaction.TransactionId,
                    Success = true,
                    Message = "Transaction cancelled successfully",
                    CancelledAt = DateTime.UtcNow
                };

                return CreateSuccessResponse(successResponse);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error canceling payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}