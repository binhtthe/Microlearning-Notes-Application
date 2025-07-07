using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using PaymentFunction.Handlers;
using System.Threading.Tasks;
using System.Collections.Generic;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class.
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace PaymentFunction
{
    public class Function
    {
        private readonly PaymentHandler _paymentHandler;

        public Function()
        {
            _paymentHandler = new PaymentHandler();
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

            // Payment routing
            if (path == "/payment/create" && method == "POST")
                response = await _paymentHandler.CreatePaymentAsync(request, context);
            else if (path == "/payment/callback" && method == "GET")
                response = await _paymentHandler.PaymentCallbackAsync(request, context);
            else if (path.StartsWith("/payment/status/ref/") && method == "GET") // ? THÊM DÒNG NÀY
                response = await _paymentHandler.GetPaymentStatusByRefAsync(request, context);
            else if (path.StartsWith("/payment/status/") && method == "GET")
                response = await _paymentHandler.GetPaymentStatusAsync(request, context);
            else if (path.StartsWith("/payment/verify/") && method == "POST")
                response = await _paymentHandler.VerifyPaymentAsync(request, context);
            else if (path.StartsWith("/payment/cancel/") && method == "POST")
                response = await _paymentHandler.CancelPaymentAsync(request, context);
            else if (path.StartsWith("/payment/subscriptions/") && method == "GET")
                response = await _paymentHandler.GetUserSubscriptionsAsync(request, context);
            else if (path.StartsWith("/payment/history/") && method == "GET")
                response = await _paymentHandler.GetPaymentHistoryAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/active-plans") && method == "GET")
                response = await _paymentHandler.GetUserActivePlansAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/active") && method == "GET")
                response = await _paymentHandler.GetActiveSubscriptionsWithDetailsAsync(request, context);
            else if (path.StartsWith("/payment/stats/") && method == "GET")
                response = await _paymentHandler.GetPaymentStatsAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/profile") && method == "GET")
                response = await _paymentHandler.GetUserProfileAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/downgrade") && method == "POST")
                response = await _paymentHandler.DowngradeUserAsync(request, context);
            else if (path.StartsWith("/payment/transaction/") && method == "DELETE")
                response = await _paymentHandler.DeleteTransactionAsync(request, context);
            else if (path.StartsWith("/payment/user/") && path.EndsWith("/expired-plans") && method == "GET")
                response = await _paymentHandler.GetUserExpiredPlansAsync(request, context);
            else if (method == "OPTIONS")
            {
                // Handle CORS preflight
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

        /// <summary>
        /// Legacy method - kept for backward compatibility
        /// </summary>
        public string FunctionHandlerLegacy(string input, ILambdaContext context)
        {
            return input.ToUpper();
        }
    }
}