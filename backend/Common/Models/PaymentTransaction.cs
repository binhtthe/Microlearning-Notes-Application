using Amazon.DynamoDBv2.DataModel;
using System;

namespace Common.Models
{
    [DynamoDBTable("PaymentTransactions")]
    public class PaymentTransaction
    {
        [DynamoDBHashKey]
        public string TransactionId { get; set; } = Guid.NewGuid().ToString();

        [DynamoDBProperty]
        public string UserId { get; set; }

        [DynamoDBProperty]
        public string OrderId { get; set; }

        [DynamoDBProperty]
        public decimal Amount { get; set; }

        [DynamoDBProperty]
        public string Currency { get; set; } = "USD";

        [DynamoDBProperty]
        public string PaymentMethod { get; set; } = "Stripe";

        [DynamoDBProperty]
        public string Status { get; set; } = "Pending";

        // Stripe-specific fields (thay thế VNPay fields)
        [DynamoDBProperty]
        public string StripePaymentIntentId { get; set; }

        [DynamoDBProperty]
        public string StripeClientSecret { get; set; }

        [DynamoDBProperty]
        public string StripeStatus { get; set; }

        // Giữ lại các fields chung
        [DynamoDBProperty]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty]
        public DateTime? UpdatedAt { get; set; }

        [DynamoDBProperty]
        public DateTime? CompletedAt { get; set; }

        [DynamoDBProperty]
        public string FailureReason { get; set; }

        [DynamoDBProperty]
        public string SubscriptionType { get; set; }

        [DynamoDBProperty]
        public int BillingCycle { get; set; }

        // Helper property để work with enum
        [DynamoDBIgnore]
        public PaymentStatus PaymentStatus
        {
            get => Enum.TryParse<PaymentStatus>(Status, out var result) ? result : PaymentStatus.Pending;
            set => Status = value.ToString();
        }
    }

    public enum PaymentStatus
    {
        Pending,
        Processing,
        Completed,
        Failed,
        Cancelled,
        Refunded
    }
}