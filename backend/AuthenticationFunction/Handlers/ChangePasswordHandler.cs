using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace AuthenticationFunction.Handlers
{
    public class ChangePasswordHandler
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _jwtSecret;

        public ChangePasswordHandler(DynamoDBContext dbContext, string jwtSecret)
        {
            _dbContext = dbContext;
            _jwtSecret = jwtSecret;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            // Validate Authorization Header
            var token = request.Headers
                .FirstOrDefault(h => h.Key.Equals("Authorization", StringComparison.OrdinalIgnoreCase))
                .Value?
                .Replace("Bearer ", "")?.Trim();

            if (string.IsNullOrEmpty(token))
            {
                return BuildResponse(401, corsHeaders, "Missing or invalid token.");
            }

            // Validate and Extract Email from Token
            string? email;
            try
            {
                email = JwtHelper.GetEmailFromToken(token, _jwtSecret);
            }
            catch
            {
                return BuildResponse(403, corsHeaders, "Invalid token.");
            }

            if (string.IsNullOrWhiteSpace(email))
            {
                return BuildResponse(403, corsHeaders, "Invalid token.");
            }

            // Parse Request Body
            ChangePasswordRequest? changeRequest;
            try
            {
                changeRequest = JsonHelper.Deserialize<ChangePasswordRequest>(request.Body);
            }
            catch
            {
                return BuildResponse(400, corsHeaders, "Invalid request format");
            }

            // Validate Request Data
            var validationResult = ValidateChangePasswordRequest(changeRequest);
            if (!validationResult.IsValid)
            {
                return BuildResponse(422, corsHeaders, validationResult.ErrorMessage);
            }

            // Get User from Database
            var users = await _dbContext.ScanAsync<User>(new[]
            {
                new ScanCondition(nameof(User.Email), ScanOperator.Equal, email)
            }).GetRemainingAsync();

            var user = users.FirstOrDefault();
            if (user == null)
            {
                return BuildResponse(404, corsHeaders, "User not found.");
            }

            // Verify Current Password
            if (!PasswordHelper.VerifyPassword(changeRequest!.OldPassword, user.PasswordHash))
            {
                return BuildResponse(401, corsHeaders, "Current password is incorrect.");
            }

            // Check if new password is different from current
            if (PasswordHelper.VerifyPassword(changeRequest.NewPassword, user.PasswordHash))
            {
                return BuildResponse(422, corsHeaders, "New password must be different from current password.");
            }

            try
            {
                // Update Password
                user.PasswordHash = PasswordHelper.HashPassword(changeRequest.NewPassword);
                //user.UpdatedAt = DateTime.UtcNow; // Add this if you have UpdatedAt field

                await _dbContext.SaveAsync(user);

                return new
                {
                    statusCode = 200,
                    headers = corsHeaders,
                    body = JsonSerializer.Serialize(new
                    {
                        message = "Password changed successfully.",
                        timestamp = DateTime.UtcNow
                    })
                };
            }
            catch (Exception ex)
            {
                // Log the exception (you might want to use a proper logging framework)
                Console.WriteLine($"Error updating password for user {email}: {ex.Message}");

                return BuildResponse(500, corsHeaders, "An error occurred while updating password. Please try again.");
            }
        }

        private static ValidationResult ValidateChangePasswordRequest(ChangePasswordRequest? request)
        {
            if (request == null)
            {
                return new ValidationResult(false, "Request body is required.");
            }

            // Check if passwords are provided
            if (string.IsNullOrWhiteSpace(request.OldPassword))
            {
                return new ValidationResult(false, "Current password is required.");
            }

            if (string.IsNullOrWhiteSpace(request.NewPassword))
            {
                return new ValidationResult(false, "New password is required.");
            }

            // Validate new password strength
            var passwordValidation = ValidatePasswordStrength(request.NewPassword);
            if (!passwordValidation.IsValid)
            {
                return passwordValidation;
            }

            // Check if passwords are the same
            if (request.OldPassword.Equals(request.NewPassword, StringComparison.Ordinal))
            {
                return new ValidationResult(false, "New password must be different from current password.");
            }

            return new ValidationResult(true, string.Empty);
        }

        private static ValidationResult ValidatePasswordStrength(string password)
        {
            if (string.IsNullOrWhiteSpace(password))
            {
                return new ValidationResult(false, "Password is required.");
            }

            // Minimum length check
            if (password.Length < 8)
            {
                return new ValidationResult(false, "Password must be at least 8 characters long.");
            }

            // Maximum length check (optional, for security)
            if (password.Length > 128)
            {
                return new ValidationResult(false, "Password must not exceed 128 characters.");
            }

            // Check for at least one lowercase letter
            if (!Regex.IsMatch(password, @"[a-z]"))
            {
                return new ValidationResult(false, "Password must contain at least one lowercase letter.");
            }

            // Check for at least one uppercase letter
            if (!Regex.IsMatch(password, @"[A-Z]"))
            {
                return new ValidationResult(false, "Password must contain at least one uppercase letter.");
            }

            // Check for at least one digit
            if (!Regex.IsMatch(password, @"\d"))
            {
                return new ValidationResult(false, "Password must contain at least one number.");
            }

            // Check for at least one special character
            if (!Regex.IsMatch(password, @"[!@#$%^&*()_+\-=\[\]{};':""\\|,.<>?]"))
            {
                return new ValidationResult(false, "Password must contain at least one special character (!@#$%^&*()_+-=[]{}|;':\",./<>?).");
            }

            // Check for common weak passwords (optional)
            var weakPasswords = new[]
            {
                "password", "12345678", "qwerty123", "admin123", "password123",
                "welcome123", "letmein123", "changeme123"
            };

            if (weakPasswords.Contains(password.ToLowerInvariant()))
            {
                return new ValidationResult(false, "Password is too common. Please choose a stronger password.");
            }

            // Check for sequential characters (optional)
            if (HasSequentialCharacters(password))
            {
                return new ValidationResult(false, "Password should not contain sequential characters like '123' or 'abc'.");
            }

            return new ValidationResult(true, string.Empty);
        }

        private static bool HasSequentialCharacters(string password)
        {
            const string numbers = "0123456789";
            const string lowerCase = "abcdefghijklmnopqrstuvwxyz";
            const string upperCase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
            const string keyboard = "qwertyuiopasdfghjklzxcvbnm";

            var sequences = new[] { numbers, lowerCase, upperCase, keyboard };

            foreach (var sequence in sequences)
            {
                for (int i = 0; i <= sequence.Length - 3; i++)
                {
                    var subSeq = sequence.Substring(i, 3);
                    if (password.ToLowerInvariant().Contains(subSeq))
                    {
                        return true;
                    }
                }
            }

            return false;
        }

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, string message)
        {
            return new
            {
                statusCode,
                headers,
                body = JsonSerializer.Serialize(new
                {
                    message,
                    timestamp = DateTime.UtcNow,
                    success = statusCode >= 200 && statusCode < 300
                })
            };
        }

        // Helper class for validation results
        private class ValidationResult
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
}