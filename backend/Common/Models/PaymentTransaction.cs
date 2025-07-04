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
        public string Currency { get; set; } = "VND";

        [DynamoDBProperty]
        public string PaymentMethod { get; set; } = "VNPay";

        [DynamoDBProperty]
        public string Status { get; set; } = "Pending"; // Store as string instead of enum

        [DynamoDBProperty]
        public string VnpTxnRef { get; set; }

        [DynamoDBProperty]
        public string VnpTransactionNo { get; set; }

        [DynamoDBProperty]
        public string VnpResponseCode { get; set; }

        [DynamoDBProperty]
        public string VnpOrderInfo { get; set; }

        [DynamoDBProperty]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [DynamoDBProperty]
        public DateTime? UpdatedAt { get; set; }

        [DynamoDBProperty]
        public DateTime? CompletedAt { get; set; }

        [DynamoDBProperty]
        public string FailureReason { get; set; }

        [DynamoDBProperty]
        public string SubscriptionType { get; set; } // "Sync" hoặc "Publish"

        [DynamoDBProperty]
        public int BillingCycle { get; set; } // 1 = monthly, 12 = yearly

        // Helper property to work with enum (not stored in DynamoDB)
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