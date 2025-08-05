using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Helpers;
using Common.Responses;
using PaymentFunction.Services;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class ConfirmPaymentHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;
        private readonly IStripeService _stripeService;
        private readonly UserService _userService;

        public ConfirmPaymentHandler(IPaymentRepository paymentRepository, StripeService stripeService, UserService userService)
        {
            _paymentRepository = paymentRepository;
            _stripeService = stripeService;
            _userService = userService;
        }

        /// <summary>
        /// API: POST /payment/confirm
        /// Confirm payment status from client-side
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> ConfirmPaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Processing payment confirmation");

                var confirmRequest = JsonHelper.Deserialize<ConfirmPaymentRequest>(request.Body);
                if (confirmRequest == null || string.IsNullOrEmpty(confirmRequest.PaymentIntentId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Invalid confirmation request");
                }

                // Get payment intent from Stripe
                var stripeResponse = await _stripeService.GetPaymentIntentAsync(confirmRequest.PaymentIntentId);

                // Find transaction by Stripe Payment Intent ID
                var transaction = await _paymentRepository.GetPaymentTransactionByStripeIdAsync(confirmRequest.PaymentIntentId);
                if (transaction == null)
                {
                    context.Logger.LogError($"Transaction not found for Payment Intent: {confirmRequest.PaymentIntentId}");
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                // Update transaction status
                transaction.StripeStatus = stripeResponse.Status;
                transaction.UpdatedAt = DateTime.UtcNow;

                if (stripeResponse.Success && stripeResponse.Status == "succeeded")
                {
                    transaction.PaymentStatus = PaymentStatus.Completed;
                    transaction.CompletedAt = DateTime.UtcNow;
                    context.Logger.LogInformation($"Payment completed successfully: {transaction.TransactionId}");

                    // Update user subscription
                    try
                    {
                        context.Logger.LogInformation($"Updating user subscription for user: {transaction.UserId}");

                        var updatedUser = await _userService.RefreshUserSubscriptionAsync(
                            transaction.UserId,
                            transaction.SubscriptionType,
                            transaction.BillingCycle
                        );

                        context.Logger.LogInformation($"User subscription updated successfully for user: {transaction.UserId}");
                    }
                    catch (Exception userUpdateEx)
                    {
                        context.Logger.LogError($"Failed to update user subscription: {userUpdateEx.Message}");
                    }
                }
                else
                {
                    transaction.PaymentStatus = PaymentStatus.Failed;
                    transaction.FailureReason = stripeResponse.Message ?? "Payment failed";
                    context.Logger.LogWarning($"Payment failed: {transaction.TransactionId}, Reason: {stripeResponse.Message}");
                }

                await _paymentRepository.UpdatePaymentTransactionAsync(transaction);

                var response = new StripePaymentResponse
                {
                    Success = stripeResponse.Success,
                    PaymentIntentId = stripeResponse.PaymentIntentId,
                    Status = stripeResponse.Status,
                    Message = stripeResponse.Success ? "Payment confirmed successfully" : stripeResponse.Message
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error confirming payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}