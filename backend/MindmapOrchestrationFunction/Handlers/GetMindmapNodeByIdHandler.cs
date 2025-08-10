using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class GetMindmapNodeByIdHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<GetMindmapNodeByIdHandler> _logger;

        public GetMindmapNodeByIdHandler(MindmapNodeService mindmapNodeService, ILogger<GetMindmapNodeByIdHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("GetMindmapNodeByIdHandler: Processing request");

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

                _logger.LogInformation("GetMindmapNodeByIdHandler: Getting node: {NodeId}", nodeId);

                var node = await _mindmapNodeService.GetNodeByIdAsync(nodeId);

                if (node == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.NotFound,
                        Body = JsonHelper.Serialize(new { message = "Node not found" }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("GetMindmapNodeByIdHandler: Retrieved node: {NodeId}", nodeId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = JsonHelper.Serialize(node),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "GetMindmapNodeByIdHandler: Error processing request");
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
