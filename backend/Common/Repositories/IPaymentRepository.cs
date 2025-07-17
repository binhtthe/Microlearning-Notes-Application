// File: Common/Repositories/IPaymentRepository.cs
using Common.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Common.Repositories
{
    public interface IPaymentRepository
    {
        Task<PaymentTransaction> CreatePaymentTransactionAsync(PaymentTransaction transaction);
        Task<PaymentTransaction> GetPaymentTransactionAsync(string transactionId);
        Task<PaymentTransaction> GetPaymentTransactionByTxnRefAsync(string txnRef);
        Task<PaymentTransaction> UpdatePaymentTransactionAsync(PaymentTransaction transaction);
        Task<List<PaymentTransaction>> GetUserPaymentHistoryAsync(string userId);
        Task<List<PaymentTransaction>> GetActiveSubscriptionsAsync(string userId);
        Task<bool> DeletePaymentTransactionAsync(string transactionId);
        Task<PaymentTransaction> GetPaymentTransactionByStripeIdAsync(string stripePaymentIntentId);
    }
}