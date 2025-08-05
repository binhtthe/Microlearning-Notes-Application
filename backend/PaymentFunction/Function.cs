using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using PaymentFunction.Handlers;
using PaymentFunction.Services;
using Common.Repositories;
using System.Threading.Tasks;
using System.Collections.Generic;
using System;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class.
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace PaymentFunction
{
    public class Function
    {
        // Payment Creation Handlers
        private readonly CreatePaymentHandler _createPaymentHandler;
        private readonly ConfirmPaymentHandler _confirmPaymentHandler;

        // Payment Status Handlers
        private readonly GetPaymentStatusHandler _getPaymentStatusHandler;
        private readonly VerifyPaymentHandler _verifyPaymentHandler;
        private readonly CancelPaymentHandler _cancelPaymentHandler;

        // Payment History Handlers
        private readonly GetPaymentHistoryHandler _getPaymentHistoryHandler;
        private readonly GetPaymentStatsHandler _getPaymentStatsHandler;

        // Subscription Handlers
        private readonly GetUserSubscriptionsHandler _getUserSubscriptionsHandler;
        private readonly GetActiveSubscriptionsHandler _getActiveSubscriptionsHandler;

        // Subscription Plans Handlers
        private readonly GetUserActivePlansHandler _getUserActivePlansHandler;
        private readonly GetUserExpiredPlansHandler _getUserExpiredPlansHandler;

        // Transaction Management Handlers
        private readonly DeleteTransactionHandler _deleteTransactionHandler;

        // User Management Handlers
        private readonly GetUserProfileHandler _getUserProfileHandler;
        private readonly DowngradeUserHandler _downgradeUserHandler;

        public Function()
        {
            // Initialize dependencies
            var dynamoDbClient = new AmazonDynamoDBClient();
            var paymentRepository = new PaymentRepository(dynamoDbClient);
            var userRepository = new UserRepository(dynamoDbClient);
            var userService = new UserService(userRepository);

            // Stripe configuration
            var secretKey = Environment.GetEnvironmentVariable("STRIPE_SECRET_KEY") ?? "sk_test_51Rkht6EEYxmGNZD1b1isKZRtRgowyDG3vSXkyyYk7VyCcYYz92MzgUwaQ7xHyOOEcDspjxCpOUfXLKQliTEXpvme00RGxyalKV";
            var webhookSecret = Environment.GetEnvironmentVariable("STRIPE_WEBHOOK_SECRET") ?? "whsec_test_secret";
            var stripeService = new StripeService(secretKey, webhookSecret);

            // Initialize Payment Creation Handlers
            _createPaymentHandler = new CreatePaymentHandler(paymentRepository, stripeService);
            _confirmPaymentHandler = new ConfirmPaymentHandler(paymentRepository, stripeService, userService);

            // Initialize Payment Status Handlers
            _getPaymentStatusHandler = new GetPaymentStatusHandler(paymentRepository);
            _verifyPaymentHandler = new VerifyPaymentHandler(paymentRepository, stripeService);
            _cancelPaymentHandler = new CancelPaymentHandler(paymentRepository);

            // Initialize Payment History Handlers
            _getPaymentHistoryHandler = new GetPaymentHistoryHandler(paymentRepository);
            _getPaymentStatsHandler = new GetPaymentStatsHandler(paymentRepository);

            // Initialize Subscription Handlers
            _getUserSubscriptionsHandler = new GetUserSubscriptionsHandler(paymentRepository);
            _getActiveSubscriptionsHandler = new GetActiveSubscriptionsHandler(paymentRepository);

            // Initialize Subscription Plans Handlers
            _getUserActivePlansHandler = new GetUserActivePlansHandler(paymentRepository);
            _getUserExpiredPlansHandler = new GetUserExpiredPlansHandler(paymentRepository);

            // Initialize Transaction Management Handlers
            _deleteTransactionHandler = new DeleteTransactionHandler(paymentRepository);

            // Initialize User Management Handlers
            _getUserProfileHandler = new GetUserProfileHandler(userService);
            _downgradeUserHandler = new DowngradeUserHandler(userService);
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var path = request.RawPath?.Split('?')[0].ToLower();
            var method = (request.RequestContext?.Http?.Method ?? "").ToUpper();

            context.Logger.LogInformation($"Incoming Payment Request: Path={path}, Method={method}");

            var corsHeaders = new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
            };

            APIGatewayHttpApiV2ProxyResponse response;

            // Payment Creation routes
            if (path == "/payment/create" && method == "POST")
                response = await _createPaymentHandler.CreatePaymentAsync(request, context);
            else if (path == "/payment/confirm" && method == "POST")
                response = await _confirmPaymentHandler.ConfirmPaymentAsync(request, context);

            // Payment Status routes
            else if (path.StartsWith("/payment/status/") && method == "GET")
                response = await _getPaymentStatusHandler.GetPaymentStatusAsync(request, context);
            else if (path.StartsWith("/payment/verify/") && method == "POST")
                response = await _verifyPaymentHandler.VerifyPaymentAsync(request, context);
            else if (path.StartsWith("/payment/cancel/") && method == "POST")
                response = await _cancelPaymentHandler.CancelPaymentAsync(request, context);

            // Payment History routes
            else if (path.StartsWith("/payment/history/") && method == "GET")
                response = await _getPaymentHistoryHandler.GetPaymentHistoryAsync(request, context);
            else if (path.StartsWith("/payment/stats/") && method == "GET")
                response = await _getPaymentStatsHandler.GetPaymentStatsAsync(request, context);

            // Subscription routes
            else if (path.StartsWith("/payment/subscriptions/") && method == "GET")
                response = await _getUserSubscriptionsHandler.GetUserSubscriptionsAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/active") && method == "GET")
                response = await _getActiveSubscriptionsHandler.GetActiveSubscriptionsWithDetailsAsync(request, context);

            // Subscription Plans routes
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/active-plans") && method == "GET")
                response = await _getUserActivePlansHandler.GetUserActivePlansAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/expired-plans") && method == "GET")
                response = await _getUserExpiredPlansHandler.GetUserExpiredPlansAsync(request, context);

            // Transaction Management routes
            else if (path.StartsWith("/payment/transaction/") && method == "DELETE")
                response = await _deleteTransactionHandler.DeleteTransactionAsync(request, context);

            // User Management routes
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/profile") && method == "GET")
                response = await _getUserProfileHandler.GetUserProfileAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/downgrade") && method == "POST")
                response = await _downgradeUserHandler.DowngradeUserAsync(request, context);

            // CORS preflight
            else if (method == "OPTIONS")
            {
                response = new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = "{\"message\": \"CORS preflight\"}"
                };
            }
            else
            {
                context.Logger.LogWarning($"Unknown route: {path} {method}");
                response = new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = "{\"error\": \"Payment endpoint not found\"}"
                };
            }

            // Add CORS headers to all responses
            response.Headers = corsHeaders;
            return response;
        }
    }
}