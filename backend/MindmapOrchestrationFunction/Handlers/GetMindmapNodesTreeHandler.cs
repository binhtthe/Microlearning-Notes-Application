using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using Common.Responses;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class GetMindmapNodesTreeHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<GetMindmapNodesTreeHandler> _logger;

        public GetMindmapNodesTreeHandler(MindmapNodeService mindmapNodeService, ILogger<GetMindmapNodesTreeHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("GetMindmapNodesTreeHandler: Processing request");

                // Extract noteId from path parameters
                var pathSegments = request.RequestContext.Http.Path.Split('/');
                var noteId = pathSegments[pathSegments.Length - 2]; // /nodes/{noteId}/tree

                if (string.IsNullOrEmpty(noteId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "noteId is required in path" }),
                        Headers = GetCorsHeaders()
                    };
                }

                _logger.LogInformation("GetMindmapNodesTreeHandler: Getting tree for noteId: {NoteId}", noteId);

                var treeResponse = await _mindmapNodeService.GetNodesTreeAsync(noteId);

                _logger.LogInformation("GetMindmapNodesTreeHandler: Retrieved tree with {Count} root nodes for noteId: {NoteId}", 
                    treeResponse.Tree.Count, noteId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = JsonHelper.Serialize(treeResponse),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "GetMindmapNodesTreeHandler: Error processing request");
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
