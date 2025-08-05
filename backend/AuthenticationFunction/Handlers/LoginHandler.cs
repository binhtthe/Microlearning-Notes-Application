using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace AuthenticationFunction.Handlers
{
    public class LoginHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public LoginHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            AuthRequests? loginRequest;
            try
            {
                loginRequest = JsonHelper.Deserialize<AuthRequests>(request.Body);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Deserialization error: {ex.Message}");
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            // 🔍 ENHANCED VALIDATION
            if (loginRequest == null)
            {
                return BuildResponse(400, corsHeaders, "Request body is required");
            }

            // Validate Email
            if (string.IsNullOrWhiteSpace(loginRequest.Email))
            {
                return BuildResponse(400, corsHeaders, "Email is required");
            }

            if (!IsValidEmail(loginRequest.Email))
            {
                return BuildResponse(400, corsHeaders, "Please enter a valid email address");
            }

            if (loginRequest.Email.Length > 254)
            {
                return BuildResponse(400, corsHeaders, "Email address is too long");
            }

            // Validate Password
            if (string.IsNullOrWhiteSpace(loginRequest.Password))
            {
                return BuildResponse(400, corsHeaders, "Password is required");
            }

            if (loginRequest.Password.Length < 8)
            {
                return BuildResponse(400, corsHeaders, "Password must be at least 8 characters long");
            }

            if (loginRequest.Password.Length > 128)
            {
                return BuildResponse(400, corsHeaders, "Password is too long");
            }

            try
            {
                var normalizedEmail = EmailHelper.NormalizeEmail(loginRequest.Email);

                var users = await _dbContext.ScanAsync<User>(new[]
                {
            new ScanCondition(nameof(User.Email), ScanOperator.Equal, normalizedEmail)
        }).GetRemainingAsync();

                var user = users.FirstOrDefault();

                // ❌ Check if user exists and password is correct
                if (user == null || string.IsNullOrEmpty(user.PasswordHash) || !PasswordHelper.VerifyPassword(loginRequest.Password, user.PasswordHash))
                {
                    return BuildResponse(401, corsHeaders, "Invalid email or password");
                }

                // 🔐 NEW: Check if email is verified
                if (!user.IsVerified)
                {
                    Console.WriteLine($"⚠️ Login attempt with unverified email: {user.Email}");

                    // Generate new verification code if current one is expired or doesn't exist
                    var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                    if (string.IsNullOrEmpty(user.VerificationCode) ||
                        !user.VerificationExpiry.HasValue ||
                        user.VerificationExpiry.Value < now)
                    {
                        var newCode = new Random().Next(100000, 999999).ToString();
                        user.VerificationCode = newCode;
                        user.VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds();

                        await _dbContext.SaveAsync(user);

                        // Send new verification email
                        await EmailHelper.SendVerificationEmailAsync(user.Email, newCode);

                        Console.WriteLine($"📧 New verification code sent to unverified user: {user.Email}");
                    }

                    return new
                    {
                        statusCode = 403, // 403 Forbidden - Valid credentials but email not verified
                        headers = corsHeaders,
                        body = JsonSerializer.Serialize(new
                        {
                            message = "Please verify your email before logging in. We've sent a verification code to your email.",
                            requiresVerification = true,
                            email = user.Email
                        })
                    };
                }

                Console.WriteLine($"✅ Verified user logged in: {user.Email}");
                Console.WriteLine($"User Data: FirstName = {user.FirstName}, LastName = {user.LastName}, Role = {user.Role}");

                // Generate tokens for verified user
                var token = JwtHelper.GenerateToken(user.UserId, user.Email, user.FirstName, user.LastName, user.Role, _jwtSecret);
                var refreshToken = JwtHelper.GenerateRefreshToken();
                user.RefreshToken = refreshToken;
                user.RefreshTokenExpiry = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds();
                await _dbContext.SaveAsync(user);

                return new
                {
                    statusCode = 200,
                    headers = corsHeaders,
                    body = JsonSerializer.Serialize(new
                    {
                        token,
                        refreshToken,
                        role = user.Role,
                        message = "Login successful",
                        requiresVerification = false
                    })
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in LoginHandler: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return BuildResponse(500, corsHeaders, "Internal server error occurred");
            }
        }

        private bool IsValidEmail(string email)
        {
            try
            {
                // List of valid top-level domains
                var validTLDs = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                {
                    "com", "org", "net", "edu", "gov", "mil", "int", "co", "io", "ai",
                    "us", "uk", "ca", "au", "de", "fr", "jp", "cn", "in", "br", "mx",
                    "info", "biz", "name", "pro", "museum", "coop", "aero", "jobs",
                    "mobi", "travel", "tel", "asia", "cat", "post", "xxx", "arpa",
                    "vn", "sg", "my", "th", "ph", "id", "kr", "tw", "hk", "mo"
                };

                // Basic email regex pattern
                var emailPattern = @"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$";
                if (!Regex.IsMatch(email, emailPattern, RegexOptions.IgnoreCase))
                    return false;

                // Extract and validate TLD
                var parts = email.Split('@');
                if (parts.Length != 2)
                    return false;

                var domain = parts[1];
                var domainParts = domain.Split('.');
                if (domainParts.Length < 2)
                    return false;

                var tld = domainParts[domainParts.Length - 1];
                if (!validTLDs.Contains(tld))
                    return false;

                return true;
            }
            catch
            {
                return false;
            }
        }

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, string message)
        {
            return new
            {
                statusCode,
                headers,
                body = JsonSerializer.Serialize(new { message })
            };
        }
    }
}