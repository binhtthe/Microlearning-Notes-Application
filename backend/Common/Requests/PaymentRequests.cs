using System;

namespace Common.Requests
{
    public class CreatePaymentRequest
    {
        public string UserId { get; set; }
        public decimal Amount { get; set; }
        public string SubscriptionType { get; set; } // "Premium" or "Teams"
        public int BillingCycle { get; set; } // 1 = monthly, 12 = yearly
    }

    // ✅ THÊM MỚI CHO STRIPE
    public class ConfirmPaymentRequest
    {
        public string PaymentIntentId { get; set; }
        public string TransactionId { get; set; }
    }

    // Giữ lại cho backward compatibility (nếu cần)
    public class VnPayPaymentRequest
    {
        public string TxnRef { get; set; }
        public decimal Amount { get; set; }
        public string OrderInfo { get; set; }
        public DateTime CreatedDate { get; set; }
        public string IpAddress { get; set; }
    }
}