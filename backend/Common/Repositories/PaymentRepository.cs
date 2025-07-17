using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Common.Repositories
{
    public class PaymentRepository : IPaymentRepository
    {
        private readonly DynamoDBContext _context;

        public PaymentRepository(IAmazonDynamoDB dynamoDbClient)
        {
            _context = new DynamoDBContext(dynamoDbClient);
        }

        public async Task<PaymentTransaction> CreatePaymentTransactionAsync(PaymentTransaction transaction)
        {
            await _context.SaveAsync(transaction);
            return transaction;
        }

        public async Task<PaymentTransaction> GetPaymentTransactionAsync(string transactionId)
        {
            return await _context.LoadAsync<PaymentTransaction>(transactionId);
        }
        public async Task<PaymentTransaction> GetPaymentTransactionByStripeIdAsync(string stripePaymentIntentId)
        {
            // Use Scan with filter conditions
            var scanConditions = new List<ScanCondition>
    {
        new ScanCondition("StripePaymentIntentId", ScanOperator.Equal, stripePaymentIntentId)
    };

            var search = _context.ScanAsync<PaymentTransaction>(scanConditions);
            var results = await search.GetRemainingAsync();

            return results.FirstOrDefault();
        }

        public async Task<PaymentTransaction> GetPaymentTransactionByTxnRefAsync(string txnRef)
        {
            // Use Scan with filter conditions
            var scanConditions = new List<ScanCondition>
            {
                new ScanCondition("VnpTxnRef", ScanOperator.Equal, txnRef)
            };

            var search = _context.ScanAsync<PaymentTransaction>(scanConditions);
            var results = await search.GetRemainingAsync();

            return results.FirstOrDefault();
        }
        // Thêm implementation
        public async Task<bool> DeletePaymentTransactionAsync(string transactionId)
        {
            try
            {
                await _context.DeleteAsync<PaymentTransaction>(transactionId);
                return true;
            }
            catch (Exception)
            {
                return false;
            }
        }

        public async Task<PaymentTransaction> UpdatePaymentTransactionAsync(PaymentTransaction transaction)
        {
            transaction.UpdatedAt = DateTime.UtcNow;
            await _context.SaveAsync(transaction);
            return transaction;
        }

        public async Task<List<PaymentTransaction>> GetUserPaymentHistoryAsync(string userId)
        {
            // Use Scan with filter conditions
            var scanConditions = new List<ScanCondition>
            {
                new ScanCondition("UserId", ScanOperator.Equal, userId)
            };

            var search = _context.ScanAsync<PaymentTransaction>(scanConditions);
            return await search.GetRemainingAsync();
        }

        public async Task<List<PaymentTransaction>> GetActiveSubscriptionsAsync(string userId)
        {
            // Use Scan with filter conditions
            var scanConditions = new List<ScanCondition>
            {
                new ScanCondition("UserId", ScanOperator.Equal, userId),
                new ScanCondition("Status", ScanOperator.Equal, "Completed")
            };

            var search = _context.ScanAsync<PaymentTransaction>(scanConditions);
            var results = await search.GetRemainingAsync();

            // Filter active subscriptions (completed within billing cycle)
            var activeSubscriptions = new List<PaymentTransaction>();
            foreach (var transaction in results)
            {
                if (transaction.CompletedAt.HasValue)
                {
                    var expiryDate = transaction.BillingCycle == 1
                        ? transaction.CompletedAt.Value.AddMonths(1)
                        : transaction.CompletedAt.Value.AddYears(1);

                    if (DateTime.UtcNow <= expiryDate)
                    {
                        activeSubscriptions.Add(transaction);
                    }
                }
            }

            return activeSubscriptions;
        }
    }
}