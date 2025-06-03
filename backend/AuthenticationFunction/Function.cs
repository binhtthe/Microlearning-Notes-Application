using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using System.Text.Json;
using Amazon.SimpleEmail;
using Amazon.SimpleEmail.Model;
using System.IdentityModel.Tokens.Jwt;
using Google.Apis.Auth;
using AuthenticationFunction.Handlers;


// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace AuthenticationFunction;

public class Function
{
    private readonly DynamoDBContext _dbContext;
    private readonly string _jwtSecret;
    private readonly string _emailSource;

    public Function()
    {
        var client = new AmazonDynamoDBClient();
        _dbContext = new DynamoDBContext(client);
        _jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? throw new Exception("JWT_SECRET is not set");
        _emailSource = Environment.GetEnvironmentVariable("EMAIL_SOURCE") ?? throw new Exception("EMAIL_SOURCE is not set");
    }

    public async Task<object> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        var path = request.RawPath?.ToLower();
        var method = request.RequestContext.Http.Method?.ToUpper();

        Console.WriteLine($"RawPath: {path}, Method: {method}");

        var corsHeaders = new Dictionary<string, string>
    {
        { "Content-Type", "application/json" },
        { "Access-Control-Allow-Origin", "http://localhost:3000" },
        { "Access-Control-Allow-Headers", "Content-Type, Authorization" },
        { "Access-Control-Allow-Methods", "OPTIONS,POST,PUT,GET" }
    };

        if (method == "OPTIONS")
        {
            return new { StatusCode = 200, Headers = corsHeaders, Body = string.Empty };
        }

        var knownStages = new[] { "/dev", "/prod", "/default" };
        foreach (var stage in knownStages)
        {
            if (path.StartsWith(stage))
            {
                path = path[stage.Length..];
                break;
            }
        }

        return path switch
        {
            "/auth/register" when method == "POST" => await new HandleRegister(_dbContext, _emailSource).HandleAsync(request, corsHeaders),
            "/auth/login" when method == "POST" => await new HandleLogin(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders),
            "/auth/google-login" when method == "POST" => await new HandleGoogleLogin(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders),
            "/auth/refresh" when method == "POST" => await new HandleRefresh(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders),
            "/auth/verify" when method == "POST" => await new HandleVerify(_dbContext).HandleAsync(request, corsHeaders),
            "/auth/resend-code" when method == "POST" => await new HandleResendCode(_dbContext, _emailSource).HandleAsync(request, corsHeaders),
            "/auth/password-reset" when method == "POST" => await new HandlePasswordReset(_dbContext, _emailSource).HandleAsync(request, corsHeaders),
            "/auth/password-reset-confirm" when method == "POST" => await new HandlePasswordResetConfirm(_dbContext).HandleAsync(request, corsHeaders),
            "/auth/password-change" when method == "PUT" => await new HandleChangePassword(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders),

            _ => new
            {
                statusCode = 404,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Not Found" })
            }
        };
    }

    //private async Task<object> HandleGoogleLogin(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
    //{
    //    var json = JsonDocument.Parse(request.Body);
    //    if (!json.RootElement.TryGetProperty("credential", out var credentialElement))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = corsHeaders,
    //            body = JsonSerializer.Serialize(new { message = "Missing credential" })
    //        };
    //    }

    //    var credential = credentialElement.GetString();

    //    GoogleJsonWebSignature.Payload payload;
    //    try
    //    {
    //        payload = await GoogleJsonWebSignature.ValidateAsync(credential);
    //    }
    //    catch (Exception ex)
    //    {
    //        Console.WriteLine($"Token validation failed: {ex.Message}");
    //        return new
    //        {
    //            statusCode = 401,
    //            headers = corsHeaders,
    //            body = JsonSerializer.Serialize(new { message = "Invalid Google token" })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, payload.Email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();

    //    if (user == null)
    //    {
    //        user = new User
    //        {
    //            UserId = Guid.NewGuid().ToString(),
    //            Email = payload.Email,
    //            FirstName = payload.GivenName ?? "",
    //            LastName = payload.FamilyName ?? "",
    //            Role = "user", // mặc định role
    //        };
    //    }

    //    var token = JwtHelper.GenerateToken(user.UserId, user.Email, user.Role, user.FirstName, user.LastName, _jwtSecret);
    //    var refreshToken = JwtHelper.GenerateRefreshToken();
    //    var refreshTokenExpiry = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds();

    //    user.RefreshToken = refreshToken;
    //    user.RefreshTokenExpiry = refreshTokenExpiry;
    //    await _dbContext.SaveAsync(user);

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = corsHeaders,
    //        body = JsonSerializer.Serialize(new
    //        {
    //            token,
    //            refreshToken,
    //            role = user.Role,
    //            message = "Google login successful"
    //        })
    //    };
    //}

    //private async Task<object> HandleLogin(APIGatewayHttpApiV2ProxyRequest request, Dictionary<string, string> corsHeaders)
    //{
    //    AuthRequests? loginRequest;
    //    try
    //    {
    //        loginRequest = JsonSerializer.Deserialize<AuthRequests>(request.Body);
    //    }
    //    catch
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = corsHeaders,
    //            body = JsonSerializer.Serialize(new { message = "Invalid request format" })
    //        };
    //    }

    //    if (loginRequest == null || string.IsNullOrEmpty(loginRequest.Email) || string.IsNullOrEmpty(loginRequest.Password))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = corsHeaders,
    //            body = JsonSerializer.Serialize(new { message = "Email and password are required" })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, loginRequest.Email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();
    //    if (user == null || !PasswordHelper.VerifyPassword(loginRequest.Password, user.PasswordHash))
    //    {
    //        return new
    //        {
    //            statusCode = 401,
    //            headers = corsHeaders,
    //            body = JsonSerializer.Serialize(new { message = "Invalid credentials" })
    //        };
    //    }

    //    var token = JwtHelper.GenerateToken(user.UserId, user.Email, user.Role, user.FirstName, user.LastName, _jwtSecret);


    //    var refreshToken = JwtHelper.GenerateRefreshToken();
    //    var refreshTokenExpiry = DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds();

    //    user.RefreshToken = refreshToken;
    //    user.RefreshTokenExpiry = refreshTokenExpiry;
    //    await _dbContext.SaveAsync(user);

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = corsHeaders,
    //        body = JsonSerializer.Serialize(new
    //        {
    //            token,
    //            refreshToken,
    //            role=user.Role,
    //            message = "Login successful"
    //        })
    //    };
    //}


    //private async Task<object> HandleResendCode(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    var requestBody = JsonSerializer.Deserialize<VerifyRequest>(request.Body);
    //    if (string.IsNullOrEmpty(requestBody?.Email))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Email is required." })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, requestBody.Email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();
    //    if (user == null)
    //    {
    //        return new
    //        {
    //            statusCode = 404,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "User not found." })
    //        };
    //    }

    //    var newCode = new Random().Next(100000, 999999).ToString();
    //    user.VerificationCode = newCode;
    //    user.VerificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds();

    //    await _dbContext.SaveAsync(user);

    //    var sesClient = new AmazonSimpleEmailServiceClient();
    //    await sesClient.SendEmailAsync(new SendEmailRequest
    //    {
    //        Source = _emailSource,
    //        Destination = new Destination { ToAddresses = new List<string> { user.Email } },
    //        Message = new Message
    //        {
    //            Subject = new Content("Resend Verification Code"),
    //            Body = new Body
    //            {
    //                Text = new Content($"Your new verification code is: {newCode}")
    //            }
    //        }
    //    });

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //        body = JsonSerializer.Serialize(new { message = "Verification code resent successfully." })
    //    };
    //}


    //private async Task<object> HandleRegister(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    var registerRequest = JsonSerializer.Deserialize<RegisterRequest>(request.Body);

    //    var existingUsers = await _dbContext.ScanAsync<User>(new[]
    //    {
    //        new ScanCondition(nameof(User.Email), ScanOperator.Equal, registerRequest.Email)
    //    }).GetRemainingAsync();

    //    if (existingUsers.Count > 0)
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string>
    //            {
    //                { "Content-Type", "application/json" }
    //            },
    //            body = JsonSerializer.Serialize(new { message = "Email already exists" })
    //        };
    //    }

    //    var verificationCode = new Random().Next(100000, 999999).ToString();
    //    var verificationExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds();

    //    var user = new User
    //    {
    //        UserId = Guid.NewGuid().ToString(),
    //        Email = registerRequest.Email,
    //        FirstName = registerRequest.FirstName,
    //        LastName = registerRequest.LastName,
    //        PasswordHash = PasswordHelper.HashPassword(registerRequest.Password),
    //        CreatedAt = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
    //        IsVerified = false,
    //        VerificationCode = verificationCode,
    //        VerificationExpiry = verificationExpiry
    //    };

    //    await _dbContext.SaveAsync(user);

    //    var sesClient = new AmazonSimpleEmailServiceClient();
    //    await sesClient.SendEmailAsync(new SendEmailRequest
    //    {
    //        Source = _emailSource,
    //        Destination = new Destination { ToAddresses = new List<string> { user.Email } },
    //        Message = new Message
    //        {
    //            Subject = new Content("Verify Your Email"),
    //            Body = new Body
    //            {
    //                Text = new Content($"Your verification code is: {verificationCode}")
    //            }
    //        }
    //    });

    //    return new
    //    {
    //        statusCode = 201,
    //        headers = new Dictionary<string, string>
    //        {
    //            { "Content-Type", "application/json" }
    //        },
    //        body = JsonSerializer.Serialize(new { message = "User registered successfully. Verification email sent." })
    //    };
    //}



    //private async Task<object> HandleRefresh(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    var body = JsonSerializer.Deserialize<RefreshTokenRequest>(request.Body);
    //    if (body?.RefreshToken == null)
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Refresh token is required" })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //        new ScanCondition(nameof(User.RefreshToken), ScanOperator.Equal, body.RefreshToken)
    //    }).GetRemainingAsync();

    //    var user = users.FirstOrDefault();

    //    if (user == null || user.RefreshTokenExpiry < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
    //    {
    //        return new
    //        {
    //            statusCode = 403,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid or expired refresh token" })
    //        };
    //    }

    //    var newToken = JwtHelper.GenerateToken(user.UserId, user.Email, user.FirstName, user.LastName, user.Role, _jwtSecret);

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //        body = JsonSerializer.Serialize(new
    //        {
    //            token = newToken,
    //            message = "Token refreshed successfully"
    //        })
    //    };
    //}

    //private async Task<object> HandleVerify(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    Console.WriteLine("Verify Request Body: " + request.Body);

    //    VerifyRequest? verifyRequest;
    //    try
    //    {
    //        verifyRequest = JsonSerializer.Deserialize<VerifyRequest>(request.Body);
    //    }
    //    catch (Exception ex)
    //    {
    //        Console.WriteLine("Deserialization error: " + ex.Message);
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid request format." })
    //        };
    //    }

    //    if (string.IsNullOrWhiteSpace(verifyRequest?.Email) || string.IsNullOrWhiteSpace(verifyRequest?.Code))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Email and code are required." })
    //        };
    //    }

    //    Console.WriteLine("Parsed Email: " + verifyRequest.Email);
    //    Console.WriteLine("Parsed Code: " + verifyRequest.Code);

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, verifyRequest.Email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();

    //    if (user == null || user.VerificationCode != verifyRequest.Code)
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid verification code." })
    //        };
    //    }

    //    var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    //    if (user.VerificationExpiry < now)
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Verification code expired." })
    //        };
    //    }

    //    user.IsVerified = true;
    //    user.VerificationCode = null;
    //    user.VerificationExpiry = null;

    //    await _dbContext.SaveAsync(user);

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //        body = JsonSerializer.Serialize(new { message = "Email verified successfully!" })
    //    };
    //}
    //private async Task<object> HandlePasswordReset(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    var body = JsonSerializer.Deserialize<ResetPasswordRequest>(request.Body);
    //    if (string.IsNullOrWhiteSpace(body?.Email))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Email is required." })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, body.Email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();
    //    if (user == null)
    //    {
    //        return new
    //        {
    //            statusCode = 404,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "User not found." })
    //        };
    //    }

    //    var resetCode = new Random().Next(100000, 999999).ToString();
    //    user.ResetCode = resetCode;
    //    user.ResetCodeExpiry = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds();
    //    await _dbContext.SaveAsync(user);

    //    var sesClient = new AmazonSimpleEmailServiceClient();
    //    await sesClient.SendEmailAsync(new SendEmailRequest
    //    {
    //        Source = _emailSource,
    //        Destination = new Destination { ToAddresses = new List<string> { user.Email } },
    //        Message = new Message
    //        {
    //            Subject = new Content("Reset Password Code"),
    //            Body = new Body
    //            {
    //                Text = new Content($"Your password reset code is: {resetCode}")
    //            }
    //        }
    //    });

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //        body = JsonSerializer.Serialize(new { message = "Reset code sent to email." })
    //    };
    //}


    //private async Task<object> HandlePasswordResetConfirm(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    var body = JsonSerializer.Deserialize<ConfirmResetPasswordRequest>(request.Body);
    //    if (string.IsNullOrWhiteSpace(body?.Email) || string.IsNullOrWhiteSpace(body?.Code) || string.IsNullOrWhiteSpace(body?.NewPassword))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Email, code, and new password are required." })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, body.Email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();
    //    if (user == null || user.ResetCode != body.Code || user.ResetCodeExpiry < DateTimeOffset.UtcNow.ToUnixTimeSeconds())
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid or expired reset code." })
    //        };
    //    }

    //    user.PasswordHash = PasswordHelper.HashPassword(body.NewPassword);
    //    user.ResetCode = null;
    //    user.ResetCodeExpiry = null;
    //    await _dbContext.SaveAsync(user);

    //    return new
    //    {
    //        statusCode = 200,
    //        headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //        body = JsonSerializer.Serialize(new { message = "Password reset successful." })
    //    };
    //}
    //private async Task<object> HandleChangePassword(APIGatewayHttpApiV2ProxyRequest request)
    //{
    //    Console.WriteLine("HandleChangePassword started");

    //    var token = request.Headers
    //.FirstOrDefault(h => h.Key.Equals("Authorization", StringComparison.OrdinalIgnoreCase))
    //.Value?
    //.Replace("Bearer ", "")?.Trim();


    //    Console.WriteLine("Authorization Token: " + token);

    //    if (string.IsNullOrEmpty(token))
    //    {
    //        Console.WriteLine("Missing token");
    //        return new
    //        {
    //            statusCode = 401,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Missing or invalid token." })
    //        };
    //    }

    //    string? email;
    //    try
    //    {
    //        email = JwtHelper.GetEmailFromToken(token, _jwtSecret);
    //        Console.WriteLine("Decoded Email: " + email);
    //    }
    //    catch (Exception ex)
    //    {
    //        Console.WriteLine("Token decoding error: " + ex.Message);
    //        return new
    //        {
    //            statusCode = 403,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid token." })
    //        };
    //    }

    //    if (string.IsNullOrWhiteSpace(email))
    //    {
    //        Console.WriteLine("Email is null or empty after token decoding");
    //        return new
    //        {
    //            statusCode = 403,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid token." })
    //        };
    //    }

    //    Console.WriteLine("Request Body: " + request.Body);
    //    var changeRequest = JsonSerializer.Deserialize<ChangePasswordRequest>(request.Body);
    //    if (string.IsNullOrWhiteSpace(changeRequest?.OldPassword) || string.IsNullOrWhiteSpace(changeRequest?.NewPassword))
    //    {
    //        return new
    //        {
    //            statusCode = 400,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Old and new passwords are required." })
    //        };
    //    }

    //    var users = await _dbContext.ScanAsync<User>(new[]
    //    {
    //    new ScanCondition(nameof(User.Email), ScanOperator.Equal, email)
    //}).GetRemainingAsync();

    //    var user = users.FirstOrDefault();
    //    if (user == null || !PasswordHelper.VerifyPassword(changeRequest.OldPassword, user.PasswordHash))
    //    {
    //        Console.WriteLine("User not found or old password incorrect.");
    //        return new
    //        {
    //            statusCode = 401,
    //            headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //            body = JsonSerializer.Serialize(new { message = "Invalid current password." })
    //        };
    //    }

    //    user.PasswordHash = PasswordHelper.HashPassword(changeRequest.NewPassword);
    //    await _dbContext.SaveAsync(user);

    //    Console.WriteLine("Password changed successfully for: " + email);
    //    return new
    //    {
    //        statusCode = 200,
    //        headers = new Dictionary<string, string> { { "Content-Type", "application/json" } },
    //        body = JsonSerializer.Serialize(new { message = "Password changed successfully." })
    //    };
    //}


}

