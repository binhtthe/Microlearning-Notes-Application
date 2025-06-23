using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace AuthenticationFunction.Handlers
{
    /// <summary>
    /// Quick cleanup function to delete expired unverified accounts
    /// Can be called as API: POST /auth/cleanup
    /// </summary>
    public class QuickCleanupHandler
    {
        private readonly DynamoDBContext _dbContext;

        public QuickCleanupHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            try
            {
                Console.WriteLine("🧹 QUICK CLEANUP STARTED");
                Console.WriteLine("========================");

                var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                var nowDateTime = DateTimeOffset.FromUnixTimeSeconds(now);

                Console.WriteLine($"⏰ Current time: {nowDateTime:yyyy-MM-dd HH:mm:ss} UTC");
                Console.WriteLine($"📊 Current timestamp: {now}");

                // Lấy tất cả tài khoản chưa verify
                var unverifiedUsers = await _dbContext.ScanAsync<User>(new[]
                {
                    new ScanCondition(nameof(User.IsVerified), ScanOperator.Equal, false)
                }).GetRemainingAsync();

                Console.WriteLine($"📋 Found {unverifiedUsers.Count} unverified accounts");

                // Debug: In ra từng account để kiểm tra
                foreach (var user in unverifiedUsers)
                {
                    var expiry = user.VerificationExpiry?.ToString() ?? "NULL";
                    var isExpired = user.VerificationExpiry.HasValue && user.VerificationExpiry.Value < now;
                    var status = isExpired ? "EXPIRED ❌" : "ACTIVE ✅";

                    Console.WriteLine($"  📧 {user.Email} | Expiry: {expiry} | {status}");

                    if (user.VerificationExpiry.HasValue)
                    {
                        var expiryDateTime = DateTimeOffset.FromUnixTimeSeconds(user.VerificationExpiry.Value);
                        Console.WriteLine($"      Expiry DateTime: {expiryDateTime:yyyy-MM-dd HH:mm:ss} UTC");
                    }
                }

                // Lọc expired accounts
                var expiredUsers = unverifiedUsers
                    .Where(u => u.VerificationExpiry.HasValue && u.VerificationExpiry.Value < now)
                    .ToList();

                Console.WriteLine($"🔥 {expiredUsers.Count} accounts are EXPIRED and will be DELETED");

                if (expiredUsers.Count == 0)
                {
                    Console.WriteLine("✅ No expired accounts found - nothing to delete");

                    return new
                    {
                        statusCode = 200,
                        headers = corsHeaders,
                        body = JsonHelper.Serialize(new
                        {
                            success = true,
                            message = "No expired accounts found",
                            totalUnverified = unverifiedUsers.Count,
                            deleted = 0,
                            accounts = unverifiedUsers.Select(u => new {
                                email = u.Email,
                                userId = u.UserId,
                                expiry = u.VerificationExpiry,
                                isExpired = u.VerificationExpiry.HasValue && u.VerificationExpiry.Value < now
                            })
                        })
                    };
                }

                // Xóa từng account expired
                var deletedAccounts = new List<object>();
                var errors = new List<object>();

                foreach (var user in expiredUsers)
                {
                    try
                    {
                        Console.WriteLine($"🗑️ Deleting: {user.Email} (UserId: {user.UserId})");

                        await _dbContext.DeleteAsync(user);

                        deletedAccounts.Add(new
                        {
                            email = user.Email,
                            userId = user.UserId,
                            expiry = user.VerificationExpiry,
                            expiryDateTime = DateTimeOffset.FromUnixTimeSeconds(user.VerificationExpiry.Value).ToString("yyyy-MM-dd HH:mm:ss UTC")
                        });

                        Console.WriteLine($"   ✅ Successfully deleted: {user.Email}");
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"   ❌ Failed to delete {user.Email}: {ex.Message}");
                        errors.Add(new
                        {
                            email = user.Email,
                            error = ex.Message
                        });
                    }
                }

                Console.WriteLine("========================");
                Console.WriteLine($"✨ CLEANUP COMPLETED!");
                Console.WriteLine($"📊 Deleted: {deletedAccounts.Count}/{expiredUsers.Count}");
                Console.WriteLine($"❌ Errors: {errors.Count}");

                var result = new
                {
                    success = true,
                    message = $"Cleanup completed! Deleted {deletedAccounts.Count} expired accounts",
                    timestamp = nowDateTime.ToString("yyyy-MM-dd HH:mm:ss UTC"),
                    currentTimestamp = now,
                    summary = new
                    {
                        totalUnverified = unverifiedUsers.Count,
                        totalExpired = expiredUsers.Count,
                        deleted = deletedAccounts.Count,
                        failed = errors.Count
                    },
                    deletedAccounts = deletedAccounts,
                    errors = errors
                };

                return new
                {
                    statusCode = 200,
                    headers = corsHeaders,
                    body = JsonHelper.Serialize(result)
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"💥 CLEANUP ERROR: {ex.Message}");
                Console.WriteLine($"📋 Stack trace: {ex.StackTrace}");

                return new
                {
                    statusCode = 500,
                    headers = corsHeaders,
                    body = JsonHelper.Serialize(new
                    {
                        success = false,
                        message = "Cleanup failed",
                        error = ex.Message,
                        timestamp = DateTimeOffset.UtcNow.ToString("yyyy-MM-dd HH:mm:ss UTC")
                    })
                };
            }
        }
    }
}