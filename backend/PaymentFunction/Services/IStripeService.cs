using Common.Requests;
using Common.Responses;
using System.Threading.Tasks;

namespace PaymentFunction.Services
{
    public interface IStripeService
    {
        Task<CreateStripePaymentResponse> CreatePaymentIntentAsync(CreatePaymentRequest request, string transactionId);
        Task<StripePaymentResponse> GetPaymentIntentAsync(string paymentIntentId);
    }
}