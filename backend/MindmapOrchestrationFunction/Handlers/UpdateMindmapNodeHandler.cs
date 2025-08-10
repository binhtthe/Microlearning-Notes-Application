using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using Common.Requests;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class UpdateMindmapNodeHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<UpdateMindmapNodeHandler> _logger;

        public UpdateMindmapNodeHandler(MindmapNodeService mindmapNodeService, ILogger<UpdateMindmapNodeHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("UpdateMindmapNodeHandler: Processing request");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "Request body is required" }),
                        Headers = GetCorsHeaders()
                    };
                }

                // Extract nodeId from path
                var pathSegments = request.RequestContext.Http.Path.Split('/');
                var nodeId = pathSegments[pathSegments.Length - 1]; // /nodes/{nodeId}

                if (string.IsNullOrEmpty(nodeId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "NodeId is required in path" }),
                        Headers = GetCorsHeaders()
                    };
                }

                var updateRequest = JsonHelper.Deserialize<MindmapNodeRequests.UpdateMindmapNodeRequest>(request.Body);

                if (updateRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "Invalid request body" }),
                        Headers = GetCorsHeaders()
                    };
                }

                updateRequest.NodeId = nodeId;

                _logger.LogInformation("UpdateMindmapNodeHandler: Updating node: {NodeId}", nodeId);

                var response = await _mindmapNodeService.UpdateNodeAsync(updateRequest);

                if (response == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.NotFound,
                        Body = JsonHelper.Serialize(new { message = "Node not found" }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("UpdateMindmapNodeHandler: Updated node: {NodeId}", nodeId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = JsonHelper.Serialize(response),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "UpdateMindmapNodeHandler: Error processing request");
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
