using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using System.Text.Json;
using AuthenticationFunction.Handlers;

[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace AuthenticationFunction;

public class Function
{
    private readonly DynamoDBContext _dbContext;
    private readonly string _jwtSecret;

    public Function()
    {
        var client = new AmazonDynamoDBClient();
        _dbContext = new DynamoDBContext(client);
        _jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET") ?? throw new Exception("JWT_SECRET is not set");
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
            "/auth/register" => method == "POST" ? await new RegisterHandler(_dbContext).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/login" => method == "POST" ? await new LoginHandler(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/google-login" => method == "POST" ? await new GoogleLoginHandler(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/refresh" => method == "POST" ? await new RefreshHandler(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/verify" => method == "POST" ? await new VerifyHandler(_dbContext).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/resend-code" => method == "POST" ? await new ResendCodeHandler(_dbContext).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/password-reset" => method == "POST" ? await new PasswordResetHandler(_dbContext).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/password-reset-confirm" => method == "POST" ? await new PasswordResetConfirmHandler(_dbContext).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/password-change" => method == "PUT" ? await new ChangePasswordHandler(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/cleanup" => method == "POST" ? await new QuickCleanupHandler(_dbContext).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/logout" => method == "POST" ? await new LogoutHandler(_dbContext, _jwtSecret).HandleAsync(request, corsHeaders) : NotFound(corsHeaders),
            "/auth/check-email" when method == "POST" => await new CheckEmailHandler(_dbContext).HandleAsync(request, corsHeaders),
            _ => NotFound(corsHeaders)
        };
    }

    private static object NotFound(Dictionary<string, string> headers)
    {
        return new
        {
            statusCode = 404,
            headers,
            body = JsonSerializer.Serialize(new { message = "Not Found" })
        };
    }
}
