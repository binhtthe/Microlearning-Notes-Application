using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using System.Text.Json;
using Amazon.DynamoDBv2;
using Common.Repositories;
using Common.Models;
using Common.Responses;
using System.Net;
using UserManagementFunction.Handlers;
using UserManagementFunction.Services;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace UserManagementFunction;
//test

public class Function
{
    private readonly IUserService _userService;
    private readonly GetUserHandler _getUserHandler;
    private readonly CreateUserHandler _createUserHandler;
    private readonly UpdateUserHandler _updateUserHandler;
    private readonly DeleteUserHandler _deleteUserHandler;
    
    public Function()
    {
        var dynamoDbClient = new AmazonDynamoDBClient();
        var userRepository = new UserRepository(dynamoDbClient);
        _userService = new UserService(userRepository);
        
        _getUserHandler = new GetUserHandler(_userService);
        _createUserHandler = new CreateUserHandler(_userService);
        _updateUserHandler = new UpdateUserHandler(_userService);
        _deleteUserHandler = new DeleteUserHandler(_userService);
    }
    
    // Constructor for testing with dependency injection
    public Function(IUserRepository userRepository)
    {
        _userService = new UserService(userRepository);
        
        _getUserHandler = new GetUserHandler(_userService);
        _createUserHandler = new CreateUserHandler(_userService);
        _updateUserHandler = new UpdateUserHandler(_userService);
        _deleteUserHandler = new DeleteUserHandler(_userService);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        context.Logger.LogInformation("Processing request in UserManagementFunction");
        
        try
        {
            //test
            // Extract the path and method for easier routing
            var path = request.RawPath.ToLower();
            var method = request.RequestContext.Http.Method.ToUpper();
            
            // Route the request based on HTTP method and path
            if (path.EndsWith("/users") && method == "GET")
            {
                return await _getUserHandler.GetAllUsersAsync();
            }
            else if (path.StartsWith("/users/") && method == "GET" && path.Split('/').Length == 3)
            {
                var userId = path.Split('/')[2];
                return await _getUserHandler.GetUserByIdAsync(userId);
            }
            else if (path.EndsWith("/users") && method == "POST")
            {
                return await _createUserHandler.CreateUserAsync(request);
            }
            else if (path.StartsWith("/users/") && method == "PUT" && path.Split('/').Length == 3)
            {
                var userId = path.Split('/')[2];
                return await _updateUserHandler.UpdateUserAsync(request, userId);
            }
            else if (path.StartsWith("/users/") && method == "DELETE" && path.Split('/').Length == 3)
            {
                var userId = path.Split('/')[2];
                return await _deleteUserHandler.DeleteUserAsync(userId);
            }
            
            // If no route matches
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.NotFound,
                Body = JsonSerializer.Serialize(new ApiResponse
                {
                    Success = false,
                    Message = "Route not found"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"Error processing request: {ex.Message}");
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.InternalServerError,
                Body = JsonSerializer.Serialize(new ApiResponse
                {
                    Success = false,
                    Message = "An error occurred processing your request"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
} 