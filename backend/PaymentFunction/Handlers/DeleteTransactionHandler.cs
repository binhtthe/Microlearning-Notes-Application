using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Repositories;
using Common.Responses;
using PaymentFunction.Base;
using System;
using System.Net;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class DeleteTransactionHandler : BaseHandler
    {
        private readonly IPaymentRepository _paymentRepository;

        public DeleteTransactionHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        /// <summary>
        /// API: DELETE /payment/transaction/{transactionId}
        /// Xóa transaction
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> DeleteTransactionAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Attempting to delete transaction: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                // Chỉ cho phép xóa giao dịch Pending, Failed hoặc Cancelled
                if (transaction.PaymentStatus == PaymentStatus.Completed)
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest,
                        "Cannot delete completed transaction. Completed transactions cannot be deleted for audit purposes.");
                }

                if (transaction.PaymentStatus == PaymentStatus.Processing)
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest,
                        "Cannot delete transaction that is currently being processed");
                }

                // Thực hiện xóa
                var isDeleted = await _paymentRepository.DeletePaymentTransactionAsync(transactionId);

                if (!isDeleted)
                {
                    return CreateErrorResponse(HttpStatusCode.InternalServerError, "Failed to delete transaction");
                }

                context.Logger.LogInformation($"Transaction deleted successfully: {transactionId}");

                var response = new DeleteTransactionResponse
                {
                    TransactionId = transactionId,
                    Success = true,
                    Message = "Transaction deleted successfully",
                    DeletedAt = DateTime.UtcNow
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error deleting transaction: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
    }
}