using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class DeleteMindmapNodeHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<DeleteMindmapNodeHandler> _logger;

        public DeleteMindmapNodeHandler(MindmapNodeService mindmapNodeService, ILogger<DeleteMindmapNodeHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("DeleteMindmapNodeHandler: Processing request");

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

                _logger.LogInformation("DeleteMindmapNodeHandler: Deleting node: {NodeId}", nodeId);

                var response = await _mindmapNodeService.DeleteNodeAsync(nodeId);

                if (!response.Success)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.NotFound,
                        Body = JsonHelper.Serialize(new { message = response.Message }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("DeleteMindmapNodeHandler: Deleted node: {NodeId}", nodeId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = JsonHelper.Serialize(response),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "DeleteMindmapNodeHandler: Error processing request");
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
