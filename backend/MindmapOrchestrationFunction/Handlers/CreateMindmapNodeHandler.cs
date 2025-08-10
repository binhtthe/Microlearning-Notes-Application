using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using Common.Requests;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class CreateMindmapNodeHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<CreateMindmapNodeHandler> _logger;

        public CreateMindmapNodeHandler(MindmapNodeService mindmapNodeService, ILogger<CreateMindmapNodeHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("CreateMindmapNodeHandler: Processing request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "Request body is required" }),
                        Headers = GetCorsHeaders()
                    };
                }

                var createRequest = JsonHelper.Deserialize<MindmapNodeRequests.CreateMindmapNodeRequest>(request.Body);

                if (createRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "Invalid request body" }),
                        Headers = GetCorsHeaders()
                    };
                }

                // Validate required fields
                if (string.IsNullOrEmpty(createRequest.NoteId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "NoteId is required" }),
                        Headers = GetCorsHeaders()
                    };
                }

                if (string.IsNullOrEmpty(createRequest.Content))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "Content is required" }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("CreateMindmapNodeHandler: Creating node for noteId: {NoteId}", createRequest.NoteId);

                var response = await _mindmapNodeService.CreateNodeAsync(createRequest);

                _logger.LogInformation("CreateMindmapNodeHandler: Created node with ID: {NodeId}", response.Node.NodeId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.Created,
                    Body = JsonHelper.Serialize(response),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "CreateMindmapNodeHandler: Error processing request");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.InternalServerError,
                    Body = JsonHelper.Serialize(new { message = "Internal server error", error = ex.Message }),
                    Headers = GetCorsHeaders()
                };
            }
        }

        private Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, x-user-id" },
                { "Access-Control-Max-Age", "86400" },
                { "Content-Type", "application/json" }
            };
        }
    }
}
