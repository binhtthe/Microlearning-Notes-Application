using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using System.Text.Json;
using Common.Helpers;
using System.Text.RegularExpressions;

namespace AuthenticationFunction.Handlers
{
    public class CheckEmailHandler
    {
        private readonly DynamoDBContext _dbContext;

        public CheckEmailHandler(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            try
            {
                Console.WriteLine($"Request body: {request.Body}");

                // Parse the request body to get the email
                var requestBody = JsonHelper.Deserialize<CheckEmailRequest>(request.Body);

                Console.WriteLine($"Parsed email: {requestBody?.Email}");

                if (string.IsNullOrWhiteSpace(requestBody?.Email))
                {
                    Console.WriteLine("Email is empty or null");
                    return BuildResponse(400, corsHeaders, false, "Email is required");
                }

                // Validate email format
                if (!IsValidEmail(requestBody.Email))
                {
                    Console.WriteLine("Invalid email format");
                    return BuildResponse(400, corsHeaders, false, "Please enter a valid email address");
                }



                // Normalize email (trim and lowercase)
                var normalizedEmail = EmailHelper.NormalizeEmail(requestBody.Email);

                Console.WriteLine($"Checking normalized email: {normalizedEmail}");

                // Check if email exists in the database
                var existingUsers = await _dbContext.ScanAsync<User>(new[]
                {
                    new ScanCondition(nameof(User.Email), ScanOperator.Equal, normalizedEmail)
                }).GetRemainingAsync();

                var emailExists = existingUsers.Count > 0;
                var message = emailExists ? "Email already exists" : "Email is available";

                Console.WriteLine($"Email check result: exists={emailExists}, message={message}");

                return BuildResponse(200, corsHeaders, emailExists, message);
            }
            catch (JsonException ex)
            {
                Console.WriteLine($"JSON parsing error: {ex.Message}");
                return BuildResponse(400, corsHeaders, false, "Invalid request format");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error checking email: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return BuildResponse(500, corsHeaders, false, "Internal server error");
            }
        }

        private bool IsValidEmail(string email)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(email))
                    return false;

                if (email.Length > 254) // RFC 5321 limit
                    return false;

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

                // Additional checks
                var parts = email.Split('@');
                if (parts.Length != 2)
                    return false;

                var localPart = parts[0];
                var domainPart = parts[1];

                // Local part validation
                if (localPart.Length == 0 || localPart.Length > 64)
                    return false;

                if (localPart.StartsWith(".") || localPart.EndsWith("."))
                    return false;

                if (localPart.Contains(".."))
                    return false;

                // Domain part validation
                if (domainPart.Length == 0 || domainPart.Length > 255)
                    return false;

                if (domainPart.StartsWith("-") || domainPart.EndsWith("-"))
                    return false;

                if (domainPart.StartsWith(".") || domainPart.EndsWith("."))
                    return false;

                if (domainPart.Contains(".."))
                    return false;

                // Validate TLD
                var domainParts = domainPart.Split('.');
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

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, bool exists, string message)
        {
            return new
            {
                statusCode,
                headers,
                body = JsonSerializer.Serialize(new { exists, message })
            };
        }
    }
}