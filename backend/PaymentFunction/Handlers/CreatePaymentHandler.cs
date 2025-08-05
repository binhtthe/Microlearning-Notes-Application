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
    public class CreatePaymentHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;
        private readonly IStripeService _stripeService;

        public CreatePaymentHandler(IPaymentRepository paymentRepository, IStripeService stripeService)
        {
            _paymentRepository = paymentRepository;
            _stripeService = stripeService;
        }

        /// <summary>
        /// API: POST /payment/create
        /// Tạo Stripe Payment Intent
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> CreatePaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Processing create payment request");

                var createPaymentRequest = JsonHelper.Deserialize<CreatePaymentRequest>(request.Body);

                // Validate request
                if (createPaymentRequest == null || createPaymentRequest.Amount <= 0)
                {
                    context.Logger.LogError("Invalid payment request");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Invalid payment request");
                }

                // Validate subscription type - only allow "premium"
                if (!string.Equals(createPaymentRequest.SubscriptionType, "premium", StringComparison.OrdinalIgnoreCase))
                {
                    context.Logger.LogError($"Invalid subscription type: {createPaymentRequest.SubscriptionType}");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Only Premium subscription is available");
                }

                context.Logger.LogInformation($"Creating payment for user: {createPaymentRequest.UserId}, amount: {createPaymentRequest.Amount}");

                // Create payment transaction
                var transaction = new PaymentTransaction
                {
                    UserId = createPaymentRequest.UserId,
                    Amount = createPaymentRequest.Amount,
                    SubscriptionType = createPaymentRequest.SubscriptionType,
                    BillingCycle = createPaymentRequest.BillingCycle,
                    PaymentStatus = PaymentStatus.Pending
                };

                // Save transaction to get TransactionId
                await _paymentRepository.CreatePaymentTransactionAsync(transaction);
                context.Logger.LogInformation($"Created transaction: {transaction.TransactionId}");

                // Create Stripe Payment Intent
                var stripeResponse = await _stripeService.CreatePaymentIntentAsync(createPaymentRequest, transaction.TransactionId);

                if (!stripeResponse.Success)
                {
                    context.Logger.LogError($"Stripe payment intent creation failed: {stripeResponse.Message}");
                    return CreateErrorResponse(HttpStatusCode.InternalServerError, stripeResponse.Message);
                }

                // Update transaction with Stripe info
                transaction.StripePaymentIntentId = stripeResponse.PaymentIntentId;
                transaction.StripeClientSecret = stripeResponse.ClientSecret;
                await _paymentRepository.UpdatePaymentTransactionAsync(transaction);

                context.Logger.LogInformation($"Generated Stripe Payment Intent for transaction: {transaction.TransactionId}");

                var response = new CreateStripePaymentResponse
                {
                    ClientSecret = stripeResponse.ClientSecret,
                    PaymentIntentId = stripeResponse.PaymentIntentId,
                    TransactionId = transaction.TransactionId,
                    Success = true,
                    Message = "Payment intent created successfully"
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error creating payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}