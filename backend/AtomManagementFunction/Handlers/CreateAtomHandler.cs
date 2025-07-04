using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using System.Text.Json;
using Common.Helpers;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers
{
    public class CreateAtomHandler
    {
        //test
        private readonly AtomService _atomService;

        public CreateAtomHandler(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Creating new atom");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Request body is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                CreateAtomRequest createRequest;

                try
                {
                    createRequest = JsonHelper.Deserialize<CreateAtomRequest>(request.Body);
                    Console.WriteLine($"ParentAtomId: {createRequest.ParentAtomId}");
                    Console.WriteLine($"NoteId: {createRequest.NoteId}");
                    Console.WriteLine($"UserId: {createRequest.UserId}");
                    Console.WriteLine($"Content: {createRequest.Content}");
                }
                catch (JsonException ex)
                {
                    context.Logger.LogError($"Invalid JSON in request body: {ex.Message}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid JSON in request body" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                if (string.IsNullOrEmpty(createRequest.UserId) || string.IsNullOrEmpty(createRequest.Content))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "UserId and Content are required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var response = await _atomService.CreateAtomAsync(createRequest);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 201,
                    Body = JsonHelper.Serialize(response),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in CreateAtomHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 