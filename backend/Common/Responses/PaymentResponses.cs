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
    public class SubscriptionDetailResponse
    {
        public string TransactionId { get; set; }
        public string SubscriptionType { get; set; }
        public int BillingCycle { get; set; }
        public decimal Amount { get; set; }
        public DateTime? CompletedAt { get; set; }
        public DateTime? ExpiryDate { get; set; }
        public int DaysUntilExpiry { get; set; }
        public bool IsActive { get; set; }
        public string Status { get; set; } // "Active", "Expiring Soon", "Expired"
    }

    public class UserSubscriptionsDetailResponse
    {
        public string UserId { get; set; }
        public int TotalActiveSubscriptions { get; set; }
        public List<SubscriptionDetailResponse> Subscriptions { get; set; } = new List<SubscriptionDetailResponse>();
    }

    public class PaymentStatsResponse
    {
        public string UserId { get; set; }
        public int TotalTransactions { get; set; }
        public int CompletedTransactions { get; set; }
        public int FailedTransactions { get; set; }
        public int PendingTransactions { get; set; }
        public decimal TotalAmountSpent { get; set; }
        public int ActiveSubscriptions { get; set; }
        public DateTime? FirstPaymentDate { get; set; }
        public DateTime? LastPaymentDate { get; set; }
    }

    // Additional helper response
    public class PaymentVerificationResponse
    {
        public string TransactionId { get; set; }
        public string Status { get; set; }
        public bool IsVerified { get; set; }
        public string Message { get; set; }
        public DateTime? VerifiedAt { get; set; }
    }

    public class PaymentCancellationResponse
    {
        public string TransactionId { get; set; }
        public bool Success { get; set; }
        public string Message { get; set; }
        public DateTime? CancelledAt { get; set; }
    }

    public class DeleteTransactionResponse
    {
        public string TransactionId { get; set; }
        public bool Success { get; set; }
        public string Message { get; set; }
        public DateTime DeletedAt { get; set; }
    }

    /// <summary>
    /// Response cho danh sách gói đã hết hạn
    /// </summary>
    public class ExpiredPlansResponse
    {
        public string UserId { get; set; }
        public int TotalExpiredPlans { get; set; }
        public List<object> ExpiredPlans { get; set; } = new List<object>();
    }

}