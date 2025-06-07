using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class HandleCheckEmail
    {
        private readonly DynamoDBContext _dbContext;

        public HandleCheckEmail(DynamoDBContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            try
            {
                // Parse the request body to get the email
                var requestBody = JsonSerializer.Deserialize<CheckEmailRequest>(request.Body);
                
                if (string.IsNullOrEmpty(requestBody?.Email))
                {
                    return BuildResponse(400, corsHeaders, false, "Email is required");
                }

                // Check if email exists in the database
                var existingUsers = await _dbContext.ScanAsync<User>(new[]
                {
                    new ScanCondition(nameof(User.Email), ScanOperator.Equal, requestBody.Email)
                }).GetRemainingAsync();

                var emailExists = existingUsers.Count > 0;
                var message = emailExists ? "Email already exists" : "Email is available";

                return BuildResponse(200, corsHeaders, emailExists, message);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error checking email: {ex.Message}");
                return BuildResponse(500, corsHeaders, false, "Internal server error");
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

    // Request model for email checking
    public class CheckEmailRequest
    {
        public string Email { get; set; } = string.Empty;
    }
}
