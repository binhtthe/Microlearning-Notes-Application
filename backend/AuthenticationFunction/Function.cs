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
            "/auth/logout" when method == "POST" => await new HandleLogout(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders),
            "/auth/check-email" when method == "POST" => await new HandleCheckEmail(_dbContext).HandleAsync(request, corsHeaders),
            _ => new
            {
                statusCode = 404,
                headers = corsHeaders,
                body = JsonSerializer.Serialize(new { message = "Not Found" })
            }
        };
    }

}

