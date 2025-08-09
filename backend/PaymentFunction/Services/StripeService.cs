using Stripe;
using Common.Requests;
using Common.Responses;
using System.Collections.Generic;
using System.Threading.Tasks;
using System;

namespace PaymentFunction.Services
{
    public class StripeService : IStripeService
    {
        private readonly string _secretKey;
        private readonly string _webhookSecret;

        public StripeService(string secretKey, string webhookSecret)
        {
            _secretKey = secretKey;
            _webhookSecret = webhookSecret;
            StripeConfiguration.ApiKey = _secretKey;
        }

        public async Task<CreateStripePaymentResponse> CreatePaymentIntentAsync(CreatePaymentRequest request, string transactionId)
        {
            try
            {
                var options = new PaymentIntentCreateOptions
                {
                    Amount = (long)(request.Amount * 100), // Convert to cents
                    Currency = "usd",
                    AutomaticPaymentMethods = new PaymentIntentAutomaticPaymentMethodsOptions
                    {
                        Enabled = true,
                    },
                    Metadata = new Dictionary<string, string>
                    {
                        { "userId", request.UserId },
                        { "subscriptionType", request.SubscriptionType },
                        { "billingCycle", request.BillingCycle.ToString() },
                        { "transactionId", transactionId }
                    }
                };

                var service = new PaymentIntentService();
                var paymentIntent = await service.CreateAsync(options);

                return new CreateStripePaymentResponse
                {
                    ClientSecret = paymentIntent.ClientSecret,
                    PaymentIntentId = paymentIntent.Id,
                    TransactionId = transactionId,
                    Success = true,
                    Message = "Payment intent created successfully"
                };
            }
            catch (StripeException e)
            {
                return new CreateStripePaymentResponse
                {
                    Success = false,
                    Message = $"Stripe error: {e.Message}"
                };
            }
        }

        public async Task<StripePaymentResponse> GetPaymentIntentAsync(string paymentIntentId)
        {
            try
            {
                var service = new PaymentIntentService();
                var paymentIntent = await service.GetAsync(paymentIntentId);

                return new StripePaymentResponse
                {
                    Success = paymentIntent.Status == "succeeded",
                    PaymentIntentId = paymentIntent.Id,
                    Status = paymentIntent.Status,
                    Amount = paymentIntent.Amount / 100m,
                    Metadata = paymentIntent.Metadata
                };
            }
            catch (StripeException e)
            {
                return new StripePaymentResponse
                {
                    Success = false,
                    Message = $"Stripe error: {e.Message}"
                };
            }
        }
    }
}