using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Helpers;
using Common.Responses;
using PaymentFunction.Services;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Text.Json;
using System.Threading.Tasks;

namespace PaymentFunction.Handlers
{
    public class PaymentHandler
    {
        private readonly IPaymentRepository _paymentRepository;
        private readonly VNPayService _vnPayService;
        private readonly UserService _userService;
        private readonly IUserRepository _userRepository;

        public PaymentHandler()
        {
            var dynamoDbClient = new AmazonDynamoDBClient();
            _paymentRepository = new PaymentRepository(dynamoDbClient);
            _userRepository = new UserRepository(dynamoDbClient);
            _userService = new UserService(_userRepository);

            // VNPay configuration với thông tin test thực tế của bạn
            var tmnCode = Environment.GetEnvironmentVariable("VNPAY_TMN_CODE") ?? "R1XED7O6";
            var hashSecret = Environment.GetEnvironmentVariable("VNPAY_HASH_SECRET") ?? "68LDJFA0SCPJ7OUKOM9OI21JX0N8VEMA";
            var baseUrl = Environment.GetEnvironmentVariable("VNPAY_BASE_URL") ?? "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
            var returnUrl = Environment.GetEnvironmentVariable("VNPAY_RETURN_URL") ?? "https://microlearning-note-study-app.vercel.app/payment/callback";

            _vnPayService = new VNPayService(tmnCode, hashSecret, baseUrl, returnUrl);
        }

        /// <summary>
        /// API: POST /payment/create
        /// Tạo URL thanh toán VNPay
        /// </summary>
        /// <summary>
        /// API: GET /payment/status/ref/{vnpTxnRef}
        /// Lấy trạng thái thanh toán theo VnpTxnRef
        /// </summary>
        /// 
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

        /// <summary>
        /// API: GET /payment/user/{userId}/expired-plans
        /// Lấy danh sách các gói đã hết hạn của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserExpiredPlansAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting expired plans for user: {userId}");

                // Lấy tất cả completed subscriptions
                var completedSubscriptions = await _paymentRepository.GetUserPaymentHistoryAsync(userId);
                var successfulSubscriptions = completedSubscriptions
                    .Where(s => s.PaymentStatus == PaymentStatus.Completed && s.CompletedAt.HasValue)
                    .ToList();

                var expiredPlans = new List<object>();
                var now = DateTime.UtcNow;

                // Group by subscription type để check từng loại
                var groupedByType = successfulSubscriptions.GroupBy(s => s.SubscriptionType);

                foreach (var group in groupedByType)
                {
                    // Lấy tất cả subscriptions của type này, sắp xếp theo thời gian
                    var subscriptionsOfType = group.OrderByDescending(s => s.CompletedAt).ToList();

                    foreach (var subscription in subscriptionsOfType)
                    {
                        // Tính expiry date
                        var expiryDate = subscription.BillingCycle == 1
                            ? subscription.CompletedAt.Value.AddMonths(1)
                            : subscription.CompletedAt.Value.AddYears(1);

                        // Chỉ add vào expiredPlans nếu đã hết hạn
                        if (now > expiryDate)
                        {
                            var daysExpired = (int)(now - expiryDate).TotalDays;

                            expiredPlans.Add(new
                            {
                                TransactionId = subscription.TransactionId,
                                SubscriptionType = subscription.SubscriptionType,
                                BillingCycle = subscription.BillingCycle,
                                Amount = subscription.Amount,
                                CompletedAt = subscription.CompletedAt,
                                ExpiryDate = expiryDate,
                                DaysExpired = daysExpired,
                                IsExpired = true,
                                CanRenew = true
                            });
                        }
                    }
                }

                // Sắp xếp theo thời gian hết hạn (gần nhất trước)
                expiredPlans = expiredPlans.OrderByDescending(p => ((dynamic)p).ExpiryDate).ToList();

                context.Logger.LogInformation($"Found {expiredPlans.Count} expired plans for user: {userId}");

                var response = new ExpiredPlansResponse
                {
                    UserId = userId,
                    TotalExpiredPlans = expiredPlans.Count,
                    ExpiredPlans = expiredPlans
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user expired plans: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentStatusByRefAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var vnpTxnRef = request.PathParameters?["vnpTxnRef"];
                if (string.IsNullOrEmpty(vnpTxnRef))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "VnpTxnRef is required");
                }

                context.Logger.LogInformation($"Getting payment status by VnpTxnRef: {vnpTxnRef}");

                var transaction = await _paymentRepository.GetPaymentTransactionByTxnRefAsync(vnpTxnRef);
                if (transaction == null)
                {
                    context.Logger.LogWarning($"Transaction not found by VnpTxnRef: {vnpTxnRef}");
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                var response = new PaymentStatusResponse
                {
                    TransactionId = transaction.TransactionId,
                    Status = transaction.Status,
                    Amount = transaction.Amount,
                    SubscriptionType = transaction.SubscriptionType,
                    BillingCycle = transaction.BillingCycle,
                    CreatedAt = transaction.CreatedAt,
                    CompletedAt = transaction.CompletedAt,
                    FailureReason = transaction.FailureReason
                };

                context.Logger.LogInformation($"Found transaction by VnpTxnRef: {vnpTxnRef}, TransactionId: {transaction.TransactionId}");
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment status by ref: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
        public async Task<APIGatewayHttpApiV2ProxyResponse> CreatePaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Processing create payment request");

                var createPaymentRequest = JsonHelper.Deserialize<CreatePaymentRequest>(request.Body);

                // Validate request
                if (createPaymentRequest == null || createPaymentRequest.Amount <= 0)
                {
                    context.Logger.LogError("Invalid payment request");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Invalid payment request");
                }

                context.Logger.LogInformation($"Creating payment for user: {createPaymentRequest.UserId}, amount: {createPaymentRequest.Amount}");

                // Create payment transaction
                var transaction = new PaymentTransaction
                {
                    UserId = createPaymentRequest.UserId,
                    Amount = createPaymentRequest.Amount,
                    SubscriptionType = createPaymentRequest.SubscriptionType,
                    BillingCycle = createPaymentRequest.BillingCycle,
                    VnpTxnRef = GenerateTxnRef(),
                    VnpOrderInfo = $"Thanh toan {createPaymentRequest.SubscriptionType} - {createPaymentRequest.BillingCycle} thang",
                    PaymentStatus = PaymentStatus.Pending
                };

                await _paymentRepository.CreatePaymentTransactionAsync(transaction);
                context.Logger.LogInformation($"Created transaction: {transaction.TransactionId}");

                // Create VNPay payment URL
                var vnpayRequest = new VnPayPaymentRequest
                {
                    TxnRef = transaction.VnpTxnRef,
                    Amount = transaction.Amount,
                    OrderInfo = transaction.VnpOrderInfo,
                    CreatedDate = DateTime.Now,
                    IpAddress = GetClientIpAddress(request)
                };

                var paymentUrl = _vnPayService.CreatePaymentUrl(vnpayRequest);
                context.Logger.LogInformation($"Generated payment URL for transaction: {transaction.TransactionId}");

                var response = new CreatePaymentResponse
                {
                    PaymentUrl = paymentUrl,
                    TransactionId = transaction.TransactionId,
                    Success = true,
                    Message = "Payment URL created successfully"
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error creating payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: POST /payment/callback
        /// Xử lý callback từ VNPay
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> PaymentCallbackAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Processing payment callback");

                var queryParams = request.QueryStringParameters ?? new Dictionary<string, string>();
                context.Logger.LogInformation($"Callback params count: {queryParams.Count}");

                IDictionary<string, string> vnpParams = queryParams;
                var paymentResponse = _vnPayService.ProcessPaymentReturn(vnpParams);
                context.Logger.LogInformation($"VNPay response processed: {paymentResponse.VnpTxnRef}, Success: {paymentResponse.Success}");
                if (string.IsNullOrWhiteSpace(paymentResponse.VnpTxnRef))
                {
                    context.Logger.LogError("❌ vnp_TxnRef is missing or empty!");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Missing or invalid vnp_TxnRef");
                }
                var transaction = await _paymentRepository.GetPaymentTransactionByTxnRefAsync(paymentResponse.VnpTxnRef);
                if (transaction == null)
                {
                    context.Logger.LogError($"Transaction not found: {paymentResponse.VnpTxnRef}");
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                transaction.VnpTransactionNo = paymentResponse.VnpTransactionNo;
                transaction.VnpResponseCode = paymentResponse.VnpResponseCode;
                transaction.UpdatedAt = DateTime.UtcNow;

                if (paymentResponse.Success)
                {
                    transaction.PaymentStatus = PaymentStatus.Completed;
                    transaction.CompletedAt = DateTime.UtcNow;
                    context.Logger.LogInformation($"Payment completed successfully: {transaction.TransactionId}");
                    // 🎯 CẬP NHẬT USER ROLE VÀ SUBSCRIPTION SAU KHI THANH TOÁN THÀNH CÔNG
                    try
                    {
                        context.Logger.LogInformation($"🔄 Updating user subscription for user: {transaction.UserId}");
                        context.Logger.LogInformation($"   - SubscriptionType: {transaction.SubscriptionType}");
                        context.Logger.LogInformation($"   - BillingCycle: {transaction.BillingCycle}");

                        var updatedUser = await _userService.RefreshUserSubscriptionAsync(
                         transaction.UserId,
                        transaction.SubscriptionType,
                         transaction.BillingCycle
                         );

                        context.Logger.LogInformation($"✅ User roles updated: {updatedUser.Role}");
                        context.Logger.LogInformation($"✅ User tier updated: {updatedUser.SubscriptionTier}");

                        context.Logger.LogInformation($"✅ User subscription updated successfully for user: {transaction.UserId}");
                        context.Logger.LogInformation($"   - New tier: {transaction.SubscriptionType}");
                        context.Logger.LogInformation($"   - Billing cycle: {transaction.BillingCycle} months");
                    }
                    catch (Exception userUpdateEx)
                    {
                        context.Logger.LogError($"❌ Failed to update user subscription: {userUpdateEx.Message}");
                        context.Logger.LogError($"   Stack trace: {userUpdateEx.StackTrace}");
                        // Note: Payment is still successful, just log the user update error
                    }
                }
                else
                {
                    transaction.PaymentStatus = PaymentStatus.Failed;
                    transaction.FailureReason = paymentResponse.Message;
                    context.Logger.LogWarning($"Payment failed: {transaction.TransactionId}, Reason: {paymentResponse.Message}");
                }

                await _paymentRepository.UpdatePaymentTransactionAsync(transaction);

                var response = new VnPayPaymentResponse
                {
                    Success = paymentResponse.Success,
                    VnpTxnRef = paymentResponse.VnpTxnRef,
                    VnpTransactionNo = paymentResponse.VnpTransactionNo,
                    VnpResponseCode = paymentResponse.VnpResponseCode,
                    IsValidSignature = paymentResponse.IsValidSignature,
                    Message = paymentResponse.Message
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error processing payment callback: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: GET /payment/status/{transactionId}
        /// Lấy trạng thái thanh toán
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentStatusAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Getting payment status for: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    context.Logger.LogWarning($"Transaction not found: {transactionId}");
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                var response = new PaymentStatusResponse
                {
                    TransactionId = transaction.TransactionId,
                    Status = transaction.Status,
                    Amount = transaction.Amount,
                    SubscriptionType = transaction.SubscriptionType,
                    BillingCycle = transaction.BillingCycle,
                    CreatedAt = transaction.CreatedAt,
                    CompletedAt = transaction.CompletedAt,
                    FailureReason = transaction.FailureReason
                };

                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment status: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
        /// <summary>
        /// API: GET /payment/user/{userId}/active-plans
        /// Lấy danh sách các plan đang active của user (chưa hết hạn)
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserActivePlansAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting active plans for user: {userId}");

                // Lấy tất cả completed subscriptions
                var completedSubscriptions = await _paymentRepository.GetUserPaymentHistoryAsync(userId);
                var successfulSubscriptions = completedSubscriptions
                    .Where(s => s.PaymentStatus == PaymentStatus.Completed && s.CompletedAt.HasValue)
                    .ToList();

                var activePlans = new List<object>();
                var now = DateTime.UtcNow;

                // Group by subscription type để check từng loại
                var groupedByType = successfulSubscriptions.GroupBy(s => s.SubscriptionType);

                foreach (var group in groupedByType)
                {
                    // Lấy subscription gần nhất của type này
                    var latestSubscription = group.OrderByDescending(s => s.CompletedAt).First();

                    // Tính expiry date
                    var expiryDate = latestSubscription.BillingCycle == 1
                        ? latestSubscription.CompletedAt.Value.AddMonths(1)
                        : latestSubscription.CompletedAt.Value.AddYears(1);

                    // Chỉ add vào activePlans nếu chưa hết hạn
                    if (now <= expiryDate)
                    {
                        activePlans.Add(new
                        {
                            SubscriptionType = latestSubscription.SubscriptionType,
                            IsActive = true,
                            ExpiryDate = expiryDate,
                            DaysUntilExpiry = (int)(expiryDate - now).TotalDays,
                            TransactionId = latestSubscription.TransactionId
                        });
                    }
                }

                context.Logger.LogInformation($"Found {activePlans.Count} active plans for user: {userId}");
                return CreateSuccessResponse(new { activePlans });
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user active plans: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }


        /// <summary>
        /// API: GET /payment/subscriptions/{userId}
        /// Lấy danh sách subscription của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserSubscriptionsAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting subscriptions for user: {userId}");

                var activeSubscriptions = await _paymentRepository.GetActiveSubscriptionsAsync(userId);

                var subscriptions = new List<SubscriptionInfo>();
                foreach (var s in activeSubscriptions)
                {
                    subscriptions.Add(new SubscriptionInfo
                    {
                        SubscriptionType = s.SubscriptionType,
                        BillingCycle = s.BillingCycle,
                        Amount = s.Amount,
                        CompletedAt = s.CompletedAt,
                        ExpiryDate = s.BillingCycle == 1
                            ? s.CompletedAt?.AddMonths(1)
                            : s.CompletedAt?.AddYears(1),
                        IsActive = true
                    });
                }

                var response = new UserSubscriptionsResponse
                {
                    Subscriptions = subscriptions
                };

                context.Logger.LogInformation($"Found {subscriptions.Count} active subscriptions for user: {userId}");
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user subscriptions: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: GET /payment/history/{userId}
        /// Lấy lịch sử thanh toán của user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentHistoryAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting payment history for user: {userId}");

                var paymentHistory = await _paymentRepository.GetUserPaymentHistoryAsync(userId);

                var historyResponse = new List<PaymentStatusResponse>();
                foreach (var p in paymentHistory)
                {
                    historyResponse.Add(new PaymentStatusResponse
                    {
                        TransactionId = p.TransactionId,
                        Status = p.Status,
                        Amount = p.Amount,
                        SubscriptionType = p.SubscriptionType,
                        BillingCycle = p.BillingCycle,
                        CreatedAt = p.CreatedAt,
                        CompletedAt = p.CompletedAt,
                        FailureReason = p.FailureReason
                    });
                }

                // Sort by CreatedAt descending
                historyResponse = historyResponse.OrderByDescending(p => p.CreatedAt).ToList();

                context.Logger.LogInformation($"Found {historyResponse.Count} payment records for user: {userId}");
                return CreateSuccessResponse(historyResponse);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment history: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }
        public async Task<APIGatewayHttpApiV2ProxyResponse> VerifyPaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Verifying payment for: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                // If already completed or failed, return current status
                if (transaction.PaymentStatus == PaymentStatus.Completed || transaction.PaymentStatus == PaymentStatus.Failed)
                {
                    var response = new PaymentVerificationResponse
                    {
                        TransactionId = transaction.TransactionId,
                        Status = transaction.Status,
                        IsVerified = transaction.PaymentStatus == PaymentStatus.Completed,
                        Message = transaction.PaymentStatus == PaymentStatus.Completed ? "Payment verified successfully" : $"Payment failed: {transaction.FailureReason}",
                        VerifiedAt = DateTime.UtcNow
                    };

                    return CreateSuccessResponse(response);
                }

                // For pending transactions, you could implement VNPay query API here
                // This would require additional VNPay API integration for transaction verification

                context.Logger.LogInformation($"Transaction {transactionId} is still pending");

                var pendingResponse = new PaymentVerificationResponse
                {
                    TransactionId = transaction.TransactionId,
                    Status = transaction.Status,
                    IsVerified = false,
                    Message = "Transaction is still pending verification",
                    VerifiedAt = null
                };

                return CreateSuccessResponse(pendingResponse);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error verifying payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: POST /payment/cancel/{transactionId}
        /// Cancel a pending payment transaction
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> CancelPaymentAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var transactionId = request.PathParameters?["transactionId"];
                if (string.IsNullOrEmpty(transactionId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Transaction ID is required");
                }

                context.Logger.LogInformation($"Canceling payment for: {transactionId}");

                var transaction = await _paymentRepository.GetPaymentTransactionAsync(transactionId);
                if (transaction == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "Transaction not found");
                }

                // Only allow canceling pending transactions
                if (transaction.PaymentStatus != PaymentStatus.Pending)
                {
                    var response = new PaymentCancellationResponse
                    {
                        TransactionId = transactionId,
                        Success = false,
                        Message = $"Cannot cancel transaction with status: {transaction.Status}",
                        CancelledAt = null
                    };
                    return CreateSuccessResponse(response);
                }

                // Update transaction to cancelled
                transaction.PaymentStatus = PaymentStatus.Cancelled;
                transaction.UpdatedAt = DateTime.UtcNow;
                transaction.FailureReason = "Cancelled by user";

                await _paymentRepository.UpdatePaymentTransactionAsync(transaction);

                context.Logger.LogInformation($"Transaction cancelled: {transactionId}");

                var successResponse = new PaymentCancellationResponse
                {
                    TransactionId = transaction.TransactionId,
                    Success = true,
                    Message = "Transaction cancelled successfully",
                    CancelledAt = DateTime.UtcNow
                };

                return CreateSuccessResponse(successResponse);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error canceling payment: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: GET /payment/user/{userId}/active
        /// Get all active subscriptions with expiry details
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetActiveSubscriptionsWithDetailsAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting active subscriptions with details for user: {userId}");

                var activeSubscriptions = await _paymentRepository.GetActiveSubscriptionsAsync(userId);

                var subscriptionsWithDetails = new List<SubscriptionDetailResponse>();
                foreach (var s in activeSubscriptions)
                {
                    var expiryDate = s.BillingCycle == 1
                        ? s.CompletedAt?.AddMonths(1)
                        : s.CompletedAt?.AddYears(1);

                    var daysUntilExpiry = expiryDate.HasValue
                        ? (int)(expiryDate.Value - DateTime.UtcNow).TotalDays
                        : 0;

                    subscriptionsWithDetails.Add(new SubscriptionDetailResponse
                    {
                        TransactionId = s.TransactionId,
                        SubscriptionType = s.SubscriptionType,
                        BillingCycle = s.BillingCycle,
                        Amount = s.Amount,
                        CompletedAt = s.CompletedAt,
                        ExpiryDate = expiryDate,
                        DaysUntilExpiry = daysUntilExpiry,
                        IsActive = daysUntilExpiry > 0,
                        Status = daysUntilExpiry > 7 ? "Active" : daysUntilExpiry > 0 ? "Expiring Soon" : "Expired"
                    });
                }

                var response = new UserSubscriptionsDetailResponse
                {
                    UserId = userId,
                    TotalActiveSubscriptions = subscriptionsWithDetails.Count(s => s.IsActive),
                    Subscriptions = subscriptionsWithDetails
                };

                context.Logger.LogInformation($"Found {subscriptionsWithDetails.Count} subscriptions for user: {userId}");
                return CreateSuccessResponse(response);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting active subscriptions: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: GET /payment/stats/{userId}
        /// Get payment statistics for user
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetPaymentStatsAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting payment stats for user: {userId}");

                var paymentHistory = await _paymentRepository.GetUserPaymentHistoryAsync(userId);
                var activeSubscriptions = await _paymentRepository.GetActiveSubscriptionsAsync(userId);

                var stats = new PaymentStatsResponse
                {
                    UserId = userId,
                    TotalTransactions = paymentHistory.Count,
                    CompletedTransactions = paymentHistory.Count(p => p.PaymentStatus == PaymentStatus.Completed),
                    FailedTransactions = paymentHistory.Count(p => p.PaymentStatus == PaymentStatus.Failed),
                    PendingTransactions = paymentHistory.Count(p => p.PaymentStatus == PaymentStatus.Pending),
                    TotalAmountSpent = paymentHistory
                        .Where(p => p.PaymentStatus == PaymentStatus.Completed)
                        .Sum(p => p.Amount),
                    ActiveSubscriptions = activeSubscriptions.Count,
                    FirstPaymentDate = paymentHistory
                        .Where(p => p.PaymentStatus == PaymentStatus.Completed)
                        .OrderBy(p => p.CreatedAt)
                        .FirstOrDefault()?.CreatedAt,
                    LastPaymentDate = paymentHistory
                        .Where(p => p.PaymentStatus == PaymentStatus.Completed)
                        .OrderByDescending(p => p.CreatedAt)
                        .FirstOrDefault()?.CreatedAt
                };

                return CreateSuccessResponse(stats);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting payment stats: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        // Helper Methods
        private string GenerateTxnRef()
        {
            return DateTime.Now.ToString("yyyyMMddHHmmss") + new Random().Next(1000, 9999);
        }

        private string GetClientIpAddress(APIGatewayHttpApiV2ProxyRequest request)
        {
            // HTTP API v2 có cấu trúc khác
            return request.Headers?.ContainsKey("x-forwarded-for") == true
                ? request.Headers["x-forwarded-for"].Split(',')[0].Trim()
                : request.RequestContext?.Http?.SourceIp ?? "127.0.0.1";
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonSerializer.Serialize(data, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                }),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                    { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                }
            };
        }
        /// <summary>
        /// API: GET /payment/user/{userId}/profile
        /// Lấy thông tin user profile bao gồm role và subscription info
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetUserProfileAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Getting user profile for: {userId}");

                var userProfile = await _userService.GetUserProfileWithSubscriptionStatusAsync(userId);
                if (userProfile == null)
                {
                    return CreateErrorResponse(HttpStatusCode.NotFound, "User not found");
                }

                return CreateSuccessResponse(userProfile);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting user profile: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Internal server error");
            }
        }

        /// <summary>
        /// API: POST /payment/user/{userId}/downgrade
        /// Manually downgrade user to basic (for admin use)
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> DowngradeUserAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var userId = request.PathParameters?["userId"];
                if (string.IsNullOrEmpty(userId))
                {
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "User ID is required");
                }

                context.Logger.LogInformation($"Downgrading user to basic: {userId}");

                var user = await _userService.DowngradeUserToBasicAsync(userId);

                var result = new
                {
                    UserId = user.UserId,
                    NewRole = user.Role,
                    NewSubscriptionTier = user.SubscriptionTier,
                    UpdatedAt = DateTime.UtcNow,
                    Message = "User successfully downgraded to basic"
                };

                return CreateSuccessResponse(result);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error downgrading user: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, ex.Message);
            }
        }

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(HttpStatusCode statusCode, string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)statusCode,
                Body = JsonSerializer.Serialize(new { error = message }),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                    { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                }
            };
        }
    }
}