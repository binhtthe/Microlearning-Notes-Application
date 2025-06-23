using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using System.Linq;
using System.Text.RegularExpressions;

namespace AuthenticationFunction.Handlers
{
    public class RegisterHandler
    {
        private readonly DynamoDBContext _dbContext;

        public RegisterHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            try
            {
                var registerRequest = JsonHelper.Deserialize<RegisterRequest>(request.Body);

                // Validate input
                var validationResult = ValidateRegisterRequest(registerRequest);
                if (!validationResult.IsValid)
                {
                    return BuildResponse(400, corsHeaders, validationResult.ErrorMessage);
                }

                // Check if email already exists (including unverified accounts)
                var existingUsers = await _dbContext.ScanAsync<User>(new[]
                {
                    new ScanCondition(nameof(User.Email), ScanOperator.Equal, registerRequest.Email.ToLower())
                }).GetRemainingAsync();

                var existingUser = existingUsers.FirstOrDefault();
                if (existingUser != null)
                {
                    // If user exists and is verified
                    if (existingUser.IsVerified)
                    {
                        return BuildResponse(400, corsHeaders, "Email already exists");
                    }

                    // If user exists but not verified, check if expired
                    var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                    if (existingUser.VerificationExpiry.HasValue && existingUser.VerificationExpiry.Value < now)
                    {
                        // 🗑️ AUTO DELETE expired unverified account
                        try
                        {
                            await _dbContext.DeleteAsync(existingUser);
                            var expiredTime = DateTimeOffset.FromUnixTimeSeconds(existingUser.VerificationExpiry.Value);
                            Console.WriteLine($"🗑️ AUTO-DELETED expired account during new registration: {existingUser.Email} (expired at: {expiredTime:yyyy-MM-dd HH:mm:ss} UTC)");
                        }
                        catch (Exception deleteEx)
                        {
                            Console.WriteLine($"❌ Failed to auto-delete expired account {existingUser.Email}: {deleteEx.Message}");
                            // Continue with registration process
                        }
                        // Proceed with new registration after deletion
                    }
                    else
                    {
                        // User exists and verification is still valid
                        return BuildResponse(400, corsHeaders, "Email already registered. Please check your email for verification code or wait for expiration.");
                    }
                }

                var verificationCode = new Random().Next(100000, 999999).ToString();
                var verificationExpiry = DateTimeOffset.UtcNow.AddMinutes(30).ToUnixTimeSeconds(); // Consistent 30 minutes

                var user = new User
                {
                    UserId = Guid.NewGuid().ToString(),
                    Email = registerRequest.Email.ToLower().Trim(),
                    FirstName = registerRequest.FirstName.Trim(),
                    LastName = registerRequest.LastName.Trim(),
                    PasswordHash = PasswordHelper.HashPassword(registerRequest.Password),
                    CreatedAt = DateTime.UtcNow.AddHours(7),
                    IsVerified = false,
                    VerificationCode = verificationCode,
                    VerificationExpiry = verificationExpiry
                };

                await _dbContext.SaveAsync(user);

                await EmailHelper.SendVerificationEmailAsync(user.Email, verificationCode);

                Console.WriteLine($"User registered successfully: {user.Email}");

                return new
                {
                    statusCode = 201,
                    headers = corsHeaders,
                    body = JsonHelper.Serialize(new { message = "User registered successfully. Verification email sent. You have 30 minutes to verify your email." })
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in RegisterHandler: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return BuildResponse(500, corsHeaders, "Internal server error occurred");
            }
        }

        private ValidationResult ValidateRegisterRequest(RegisterRequest request)
        {
            if (request == null)
            {
                return new ValidationResult(false, "Request body is required");
            }

            // Validate Email
            if (string.IsNullOrWhiteSpace(request.Email))
            {
                return new ValidationResult(false, "Email is required");
            }

            if (!IsValidEmail(request.Email))
            {
                return new ValidationResult(false, "Please enter a valid email address");
            }

            if (request.Email.Length > 254)
            {
                return new ValidationResult(false, "Email address is too long");
            }

            // Validate Password
            if (string.IsNullOrWhiteSpace(request.Password))
            {
                return new ValidationResult(false, "Password is required");
            }

            var passwordValidation = ValidatePassword(request.Password);
            if (!passwordValidation.IsValid)
            {
                return passwordValidation;
            }

            // Validate First Name
            if (string.IsNullOrWhiteSpace(request.FirstName))
            {
                return new ValidationResult(false, "First name is required");
            }

            var firstNameValidation = ValidateName(request.FirstName, "First name");
            if (!firstNameValidation.IsValid)
            {
                return firstNameValidation;
            }

            // Validate Last Name
            if (string.IsNullOrWhiteSpace(request.LastName))
            {
                return new ValidationResult(false, "Last name is required");
            }

            var lastNameValidation = ValidateName(request.LastName, "Last name");
            if (!lastNameValidation.IsValid)
            {
                return lastNameValidation;
            }

            return new ValidationResult(true, string.Empty);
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

        private ValidationResult ValidatePassword(string password)
        {
            if (password.Length < 8)
            {
                return new ValidationResult(false, "Password must be at least 8 characters long");
            }

            if (password.Length > 128)
            {
                return new ValidationResult(false, "Password is too long (maximum 128 characters)");
            }

            if (!Regex.IsMatch(password, @"[a-z]"))
            {
                return new ValidationResult(false, "Password must contain at least one lowercase letter");
            }

            if (!Regex.IsMatch(password, @"[A-Z]"))
            {
                return new ValidationResult(false, "Password must contain at least one uppercase letter");
            }

            if (!Regex.IsMatch(password, @"\d"))
            {
                return new ValidationResult(false, "Password must contain at least one number");
            }

            if (!Regex.IsMatch(password, @"[!@#$%^&*()_+\-=\[\]{};':""\\|,.<>?]"))
            {
                return new ValidationResult(false, "Password must contain at least one special character");
            }

            // Check for common weak passwords
            var commonPasswords = new[] { "password", "12345678", "qwerty123", "admin123" };
            if (commonPasswords.Any(cp => password.ToLower().Contains(cp)))
            {
                return new ValidationResult(false, "Password is too common, please choose a stronger password");
            }

            return new ValidationResult(true, string.Empty);
        }

        private ValidationResult ValidateName(string name, string fieldName)
        {
            var trimmedName = name.Trim();

            if (trimmedName.Length < 2)
            {
                return new ValidationResult(false, $"{fieldName} must be at least 2 characters long");
            }

            if (trimmedName.Length > 50)
            {
                return new ValidationResult(false, $"{fieldName} must be less than 50 characters");
            }

            // Allow letters, spaces, and common name characters like hyphens and apostrophes
            if (!Regex.IsMatch(trimmedName, @"^[a-zA-Z\s\-']+$"))
            {
                return new ValidationResult(false, $"{fieldName} must contain only letters, spaces, hyphens, and apostrophes");
            }

            // Prevent names with only spaces or special characters
            if (!Regex.IsMatch(trimmedName, @"[a-zA-Z]"))
            {
                return new ValidationResult(false, $"{fieldName} must contain at least one letter");
            }

            return new ValidationResult(true, string.Empty);
        }

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, string message)
        {
            return new
            {
                statusCode,
                headers,
                body = JsonHelper.Serialize(new { message })
            };
        }
    }

    public class ValidationResult
    {
        public bool IsValid { get; }
        public string ErrorMessage { get; }

        public ValidationResult(bool isValid, string errorMessage)
        {
            IsValid = isValid;
            ErrorMessage = errorMessage;
        }
    }
}