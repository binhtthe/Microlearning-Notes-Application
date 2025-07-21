using System;
using System.ComponentModel.DataAnnotations;

namespace Common.Requests
{
    public class CreatePaymentRequest
    {
        [Required]
        public string UserId { get; set; }

        [Required]
        [Range(0.01, double.MaxValue, ErrorMessage = "Amount must be greater than 0")]
        public decimal Amount { get; set; }

        [Required]
        [RegularExpression("^(premium)$", ErrorMessage = "Only 'premium' subscription type is allowed")]
        public string SubscriptionType { get; set; } = "premium"; // Only Premium available

        [Required]
        [Range(1, 12, ErrorMessage = "BillingCycle must be 1 (monthly) or 12 (yearly)")]
        public int BillingCycle { get; set; } // 1 = monthly, 12 = yearly
    }

    public class ConfirmPaymentRequest
    {
        [Required]
        public string PaymentIntentId { get; set; }

        public string TransactionId { get; set; }
    }

    // Backward compatibility - can be removed if not used
    public class VnPayPaymentRequest
    {
        public string TxnRef { get; set; }
        public decimal Amount { get; set; }
        public string OrderInfo { get; set; }
        public DateTime CreatedDate { get; set; }
        public string IpAddress { get; set; }
    }
}