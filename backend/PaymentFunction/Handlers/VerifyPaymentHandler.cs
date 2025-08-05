using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Services;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class VerifyPaymentHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;
        private readonly IStripeService _stripeService;

        public VerifyPaymentHandler(IPaymentRepository paymentRepository, IStripeService stripeService)
        {
            _paymentRepository = paymentRepository;
            _stripeService = stripeService;
        }

        /// <summary>
        /// API: POST /payment/verify/{transactionId}
        /// Verify payment
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> VerifyPaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Verifying payment for: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                // If already completed or failed, return current status
                if (transaction.PaymentStatus == PaymentStatus.Completed || transaction.PaymentStatus == PaymentStatus.Failed)
                {
                    var response = new PaymentVerificationResponse
                    {
                        TransactionId = transaction.TransactionId,
                        Status = transaction.Status,
                        IsVerified = transaction.PaymentStatus == PaymentStatus.Completed,
                        Message = transaction.PaymentStatus == PaymentStatus.Completed ? "Payment verified successfully" : $"Payment failed: {transaction.FailureReason}",
                        VerifiedAt = DateTime.UtcNow
                    };

                    return CreateSuccessResponse(response);
                }

                // For pending transactions, check with Stripe
                if (!string.IsNullOrEmpty(transaction.StripePaymentIntentId))
                {
                    var stripeResponse = await _stripeService.GetPaymentIntentAsync(transaction.StripePaymentIntentId);

                    // Update transaction based on Stripe status
                    transaction.StripeStatus = stripeResponse.Status;
                    transaction.UpdatedAt = DateTime.UtcNow;

                    if (stripeResponse.Success && stripeResponse.Status == "succeeded")
                    {
                        transaction.PaymentStatus = PaymentStatus.Completed;
                        transaction.CompletedAt = DateTime.UtcNow;
                    }
                    else if (stripeResponse.Status == "canceled" || stripeResponse.Status == "payment_failed")
                    {
                        transaction.PaymentStatus = PaymentStatus.Failed;
                        transaction.FailureReason = stripeResponse.Message ?? "Payment failed";
                    }

                    await _paymentRepository.UpdatePaymentTransactionAsync(transaction);
                }

                context.Logger.LogInformation($"Transaction {transactionId} status: {transaction.Status}");

                var pendingResponse = new PaymentVerificationResponse
                {
                    TransactionId = transaction.TransactionId,
                    Status = transaction.Status,
                    IsVerified = transaction.PaymentStatus == PaymentStatus.Completed,
                    Message = transaction.PaymentStatus == PaymentStatus.Completed ? "Payment verified successfully" :
                             transaction.PaymentStatus == PaymentStatus.Failed ? $"Payment failed: {transaction.FailureReason}" :
                             "Transaction is still pending verification",
                    VerifiedAt = transaction.PaymentStatus == PaymentStatus.Completed ? DateTime.UtcNow : null
                };

                return CreateSuccessResponse(pendingResponse);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error verifying payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}