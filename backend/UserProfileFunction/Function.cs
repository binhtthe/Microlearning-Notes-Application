using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using System.Text.Json;
using Amazon.DynamoDBv2;
using Common.Repositories;
using Common.Models;
using System.Net;
using UserProfileFunction.Services;
using UserProfileFunction.Handlers;

// Assembly attribute to enable the Lambda function's JSON input to be converted into a .NET class
[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace UserProfileFunction;
//test
//test
public class Function
{
    private readonly IHandler _getUserByIdHandler;
    private readonly IHandler _getAllUsersHandler;
    private readonly IHandler _createUserHandler;
    private readonly IHandler _updateUserHandler;
    private readonly IHandler _deleteUserHandler;
    private readonly IHandler _getUserPreferenceByIdHandler;
    private readonly IHandler _createUserPreferenceHandler;
    private readonly IHandler _updateUserPreferenceHandler;
    private readonly IHandler _deleteUserPreferenceHandler;
    private readonly UploadUserAvatarHandler _uploadUserAvatarHandler;

    private static IAmazonDynamoDB _dynamoDbClient;

    public Function()
    {
        // Initialize DynamoDB client only when actually needed (not during deployment)
        // Use lazy initialization pattern to avoid connections during class loading
        _dynamoDbClient ??= new AmazonDynamoDBClient();

        // Initialize repositories
        var userRepository = new UserRepository(_dynamoDbClient);
        var userProfileRepository = new UserProfileRepository(_dynamoDbClient);
        var userPreferenceRepository = new UserPreferenceRepository(_dynamoDbClient);
        var noteRepository = new NoteRepository(_dynamoDbClient);
        var atomRepository = new AtomRepository(_dynamoDbClient);

        // Initialize services with cascade deletion support
        var userService = new UserService(
            userRepository,
            userProfileRepository,
            userPreferenceRepository,
            noteRepository,
            atomRepository);
        var userProfileService = new UserProfileService(userProfileRepository);
        var userPreferenceService = new UserPreferenceService(userPreferenceRepository);

        // Initialize handlers
        _getUserByIdHandler = new GetUserByIdHandler(userService, userProfileService);
        _getAllUsersHandler = new GetAllUsersHandler(userService, userProfileService);
        _createUserHandler = new CreateUserHandler(userService, userProfileService);
        _updateUserHandler = new UpdateUserHandler(userService, userProfileService);
        _deleteUserHandler = new DeleteUserHandler(userService, userProfileService);

        // Initialize user preference handlers
        _getUserPreferenceByIdHandler = new GetUserPreferenceByIdHandler(userPreferenceService);
        _createUserPreferenceHandler = new CreateUserPreferenceHandler(userPreferenceService);
        _updateUserPreferenceHandler = new UpdateUserPreferenceHandler(userPreferenceService);
        _deleteUserPreferenceHandler = new DeleteUserPreferenceHandler(userPreferenceService);

        _uploadUserAvatarHandler = new UploadUserAvatarHandler();
    }

    // Constructor for testing with dependency injection
    public Function(IUserRepository userRepository, IUserProfileRepository userProfileRepository, IUserPreferenceRepository userPreferenceRepository, INoteRepository noteRepository = null, IAtomRepository atomRepository = null)
    {
        var userService = new UserService(userRepository, userProfileRepository, userPreferenceRepository, noteRepository, atomRepository);
        var userProfileService = new UserProfileService(userProfileRepository);
        var userPreferenceService = new UserPreferenceService(userPreferenceRepository);

        // Initialize handlers
        _getUserByIdHandler = new GetUserByIdHandler(userService, userProfileService);
        _getAllUsersHandler = new GetAllUsersHandler(userService, userProfileService);
        _createUserHandler = new CreateUserHandler(userService, userProfileService);
        _updateUserHandler = new UpdateUserHandler(userService, userProfileService);
        _deleteUserHandler = new DeleteUserHandler(userService, userProfileService);

        // Initialize user preference handlers
        _getUserPreferenceByIdHandler = new GetUserPreferenceByIdHandler(userPreferenceService);
        _createUserPreferenceHandler = new CreateUserPreferenceHandler(userPreferenceService);
        _updateUserPreferenceHandler = new UpdateUserPreferenceHandler(userPreferenceService);
        _deleteUserPreferenceHandler = new DeleteUserPreferenceHandler(userPreferenceService);

        _uploadUserAvatarHandler = new UploadUserAvatarHandler();
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        context.Logger.LogInformation($"Processing request for {request.RouteKey}");

        // Route the request to the appropriate handler based on HTTP method and path
        return request.RouteKey switch
        {
            //test
        
            // User routes with integrated profile handling
            "GET /users/profile/{userId}" => await _getUserByIdHandler.HandleAsync(request),
            "GET /users/profile" => await _getAllUsersHandler.HandleAsync(request),
            "POST /users/profile" => await _createUserHandler.HandleAsync(request),
            "PUT /users/profile/{userId}" => await _updateUserHandler.HandleAsync(request),
            "DELETE /users/profile/{userId}" => await _deleteUserHandler.HandleAsync(request),

            // User preference routes
            "GET /users/preferences/{userId}" => await _getUserPreferenceByIdHandler.HandleAsync(request),
            "POST /users/preferences" => await _createUserPreferenceHandler.HandleAsync(request),
            "PUT /users/preferences/{userId}" => await _updateUserPreferenceHandler.HandleAsync(request),
            "DELETE /users/preferences/{userId}" => await _deleteUserPreferenceHandler.HandleAsync(request),

            // Avatar upload route
            "POST /users/profile/{userId}/avatar" => await _uploadUserAvatarHandler.HandleAsync(request, context),

            _ => new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.NotFound,
                Body = JsonSerializer.Serialize(new { message = "Route not found" }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            }
        };
    }
}

// Custom JSON converter for DateOnly type
public class DateOnlyJsonConverter : System.Text.Json.Serialization.JsonConverter<DateOnly>
{
    public override DateOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String)
        {
            var dateString = reader.GetString();
            if (DateOnly.TryParse(dateString, out var date))
            {
                return date;
            }
        }
        return DateOnly.FromDateTime(DateTime.UtcNow);
    }

    public override void Write(Utf8JsonWriter writer, DateOnly value, JsonSerializerOptions options)
    {
        writer.WriteStringValue(value.ToString("yyyy-MM-dd"));
    }
}
