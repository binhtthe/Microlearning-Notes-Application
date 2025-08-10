using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using Common.Requests;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class UpdateNodePositionHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<UpdateNodePositionHandler> _logger;

        public UpdateNodePositionHandler(MindmapNodeService mindmapNodeService, ILogger<UpdateNodePositionHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("UpdateNodePositionHandler: Processing request");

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
                var nodeId = pathSegments[pathSegments.Length - 2]; // /nodes/{nodeId}/position

                if (string.IsNullOrEmpty(nodeId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "NodeId is required in path" }),
                        Headers = GetCorsHeaders()
                    };
                }

                var positionRequest = JsonHelper.Deserialize<MindmapNodeRequests.UpdateNodePositionRequest>(request.Body);

                if (positionRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "Invalid request body" }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("UpdateNodePositionHandler: Updating position for node: {NodeId}, X: {X}, Y: {Y}", 
                    nodeId, positionRequest.PositionX, positionRequest.PositionY);

                var success = await _mindmapNodeService.UpdateNodePositionAsync(nodeId, positionRequest.PositionX, positionRequest.PositionY);

                if (!success)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.NotFound,
                        Body = JsonHelper.Serialize(new { message = "Node not found" }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("UpdateNodePositionHandler: Updated position for node: {NodeId}", nodeId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = JsonHelper.Serialize(new { message = "Position updated successfully" }),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "UpdateNodePositionHandler: Error processing request");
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
