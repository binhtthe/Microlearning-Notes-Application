using System;
using System.Collections.Generic;

namespace Common.Responses
{
    public class CreatePaymentResponse
    {
        public string PaymentUrl { get; set; }
        public string TransactionId { get; set; }
        public bool Success { get; set; }
        public string Message { get; set; }
    }

    public class VnPayPaymentResponse
    {
        public bool Success { get; set; }
        public string VnpTxnRef { get; set; }
        public string VnpTransactionNo { get; set; }
        public string VnpResponseCode { get; set; }
        public bool IsValidSignature { get; set; }
        public string Message { get; set; }
    }

    public class PaymentStatusResponse
    {
        public string TransactionId { get; set; }
        public string Status { get; set; }
        public decimal Amount { get; set; }
        public string SubscriptionType { get; set; }
        public int BillingCycle { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? CompletedAt { get; set; }
        public string FailureReason { get; set; }
    }

    public class UserSubscriptionsResponse
    {
        public List<SubscriptionInfo> Subscriptions { get; set; } = new List<SubscriptionInfo>();
    }

    public class SubscriptionInfo
    {
        public string SubscriptionType { get; set; }
        public int BillingCycle { get; set; }
        public decimal Amount { get; set; }
        public DateTime? CompletedAt { get; set; }
        public DateTime? ExpiryDate { get; set; }
        public bool IsActive { get; set; }
    }
}