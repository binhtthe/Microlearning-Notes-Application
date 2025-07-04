using System;

namespace Common.Requests
{
    public class CreatePaymentRequest
    {
        public string UserId { get; set; }
        public decimal Amount { get; set; }
        public string SubscriptionType { get; set; } // "Sync" or "Publish"
        public int BillingCycle { get; set; } // 1 = monthly, 12 = yearly
    }

    public class VnPayPaymentRequest
    {
        public string TxnRef { get; set; }
        public decimal Amount { get; set; }
        public string OrderInfo { get; set; }
        public DateTime CreatedDate { get; set; }
        public string IpAddress { get; set; }
    }
}