using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;

namespace AuthenticationFunction.Handlers
{
    public class HandleRegister
    {
        private readonly DynamoDBContext _dbContext;
        private readonly string _emailSource;

        public HandleRegister(DynamoDBContext dbContext, string emailSource)
        {
            _dbContext = dbContext;
            _emailSource = emailSource;
        }

        public async Task<object> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
        {
            try
            {
                var registerRequest = JsonSerializer.Deserialize<RegisterRequest>(request.Body);

                var existingUsers = await _dbContext.ScanAsync<User>(new[]
                {
                    new ScanCondition(nameof(User.Email), ScanOperator.Equal, registerRequest.Email)
                }).GetRemainingAsync();

                if (existingUsers.Count > 0)
                {
                    return BuildResponse(400, corsHeaders, "Email already exists");
                }

                var verificationCode = new Random().Next(100000, 999999).ToString();
                var verificationExpiry = DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds(); // Increased to 15 minutes

                var user = new User
                {
                    UserId = Guid.NewGuid().ToString(),
                    Email = registerRequest.Email,
                    FirstName = registerRequest.FirstName,
                    LastName = registerRequest.LastName,
                    PasswordHash = PasswordHelper.HashPassword(registerRequest.Password),
                    CreatedAt = DateTime.UtcNow.AddHours(7),
                    IsVerified = false,
                    VerificationCode = verificationCode,
                    VerificationExpiry = verificationExpiry
                };

                await _dbContext.SaveAsync(user);

                // Try to send verification email
                try
                {
                    var sesClient = new Amazon.SimpleEmail.AmazonSimpleEmailServiceClient();
                    await sesClient.SendEmailAsync(new Amazon.SimpleEmail.Model.SendEmailRequest
                    {
                        Source = _emailSource,
                        Destination = new Amazon.SimpleEmail.Model.Destination { ToAddresses = new List<string> { user.Email } },
                        Message = new Amazon.SimpleEmail.Model.Message
                        {
                            Subject = new Amazon.SimpleEmail.Model.Content("Verify Your Email - MicroNotes"),
                            Body = new Amazon.SimpleEmail.Model.Body
                            {
                                Html = new Amazon.SimpleEmail.Model.Content($@"
                                    <html>
                                    <body style='font-family: Arial, sans-serif;'>
                                        <h2>Welcome to MicroNotes!</h2>
                                        <p>Thank you for registering. Your verification code is:</p>
                                        <h1 style='background-color: #f0f0f0; padding: 20px; text-align: center; letter-spacing: 5px;'>{verificationCode}</h1>
                                        <p>This code will expire in 15 minutes.</p>
                                        <p>If you didn't create this account, please ignore this email.</p>
                                    </body>
                                    </html>
                                "),
                                Text = new Amazon.SimpleEmail.Model.Content($"Welcome to MicroNotes! Your verification code is: {verificationCode}. This code will expire in 15 minutes.")
                            }
                        }
                    });

                    return new
                    {
                        statusCode = 201,
                        headers = corsHeaders,
                        body = JsonSerializer.Serialize(new { message = "User registered successfully. Verification email sent." })
                    };
                }
                catch (Amazon.SimpleEmail.Model.MessageRejectedException ex)
                {
                    Console.WriteLine($"Email sending failed: {ex.Message}");
                    
                    // For development: Still return success but inform about email issue
                    return new
                    {
                        statusCode = 201,
                        headers = corsHeaders,
                        body = JsonSerializer.Serialize(new { 
                            message = "User registered successfully. Email verification is currently unavailable in development mode.",
                            verificationCode = verificationCode, // Only for development!
                            note = "Please contact administrator to verify your email."
                        })
                    };
                }
                catch (Exception emailEx)
                {
                    Console.WriteLine($"Unexpected email error: {emailEx.Message}");
                    
                    return new
                    {
                        statusCode = 201,
                        headers = corsHeaders,
                        body = JsonSerializer.Serialize(new { 
                            message = "User registered successfully. Verification email failed to send.",
                            verificationCode = verificationCode // Only for development!
                        })
                    };
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Registration error: {ex.Message}");
                return BuildResponse(500, corsHeaders, "Internal server error during registration");
            }
        }

        private static object BuildResponse(int statusCode, Dictionary<string, string> headers, string message)
        {
            return new
            {
                //test
                statusCode,
                headers,
                body = JsonSerializer.Serialize(new { message })
            };
        }
    }
}

