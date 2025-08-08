using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Services;
using System.Text.Json;
using Common.Helpers;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers
{
    public class CreateAtomHandler
    {
        private readonly AtomService _atomService;
        private readonly HybridTitleGenerationService _titleGenerationService;

        public CreateAtomHandler(AtomService atomService, HybridTitleGenerationService titleGenerationService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
            _titleGenerationService = titleGenerationService ?? throw new ArgumentNullException(nameof(titleGenerationService));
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

                // Check if content is provided (content is required, title can be auto-generated)
                if (string.IsNullOrEmpty(createRequest.UserId) || string.IsNullOrEmpty(createRequest.Content))
                {
                    context.Logger.LogError("Missing required fields - UserId or Content");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "UserId and Content are required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Auto-generate title if not provided or not meaningful
                context.Logger.LogInformation($"[ATOM TITLE DEBUG] Starting title generation check...");
                context.Logger.LogInformation($"[ATOM TITLE DEBUG] Original title: '{createRequest.Title}'");
                context.Logger.LogInformation($"[ATOM TITLE DEBUG] Title is null/empty: {string.IsNullOrWhiteSpace(createRequest.Title)}");
                context.Logger.LogInformation($"[ATOM TITLE DEBUG] Title generation service available: {_titleGenerationService != null}");

                if (string.IsNullOrWhiteSpace(createRequest.Title) || !_titleGenerationService.IsMeaningfulTitle(createRequest.Title))
                {
                    context.Logger.LogInformation($"[ATOM TITLE DEBUG] IsMeaningfulTitle result: {!string.IsNullOrWhiteSpace(createRequest.Title) && _titleGenerationService.IsMeaningfulTitle(createRequest.Title)}");
                    context.Logger.LogInformation($"[ATOM TITLE DEBUG] Starting title generation...");

                    var options = new TitleGenerationOptions
                    {
                        ContentType = "atom",
                        AllowAI = true,
                        UseHybridApproach = true
                    };

                    var generatedTitle = await _titleGenerationService.GenerateTitleAsync(createRequest.Content, options);
                    context.Logger.LogInformation($"[ATOM TITLE DEBUG] Generated title: '{generatedTitle}'");
                    context.Logger.LogInformation($"Auto-generated atom title: '{generatedTitle}' from content");
                    createRequest.Title = generatedTitle;
                }
                else
                {
                    context.Logger.LogInformation($"[ATOM TITLE DEBUG] Using original title: '{createRequest.Title}'");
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