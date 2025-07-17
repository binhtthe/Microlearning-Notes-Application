using System.Collections.Generic;

namespace Common.Responses
{
    public class CreateStripePaymentResponse
    {
        public string ClientSecret { get; set; }
        public string PaymentIntentId { get; set; }
        public string TransactionId { get; set; }
        public bool Success { get; set; }
        public string Message { get; set; }
    }

    public class StripePaymentResponse
    {
        public bool Success { get; set; }
        public string PaymentIntentId { get; set; }
        public string Status { get; set; }
        public decimal Amount { get; set; }
        public Dictionary<string, string> Metadata { get; set; }
        public string Message { get; set; }
    }
}