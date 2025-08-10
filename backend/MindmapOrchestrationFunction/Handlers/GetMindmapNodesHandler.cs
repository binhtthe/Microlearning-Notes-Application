using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Microsoft.Extensions.Logging;
using MindmapOrchestrationFunction.Services;
using Common.Helpers;
using Common.Responses;
using System.Net;

namespace MindmapOrchestrationFunction.Handlers
{
    public class GetMindmapNodesHandler
    {
        private readonly MindmapNodeService _mindmapNodeService;
        private readonly ILogger<GetMindmapNodesHandler> _logger;

        public GetMindmapNodesHandler(MindmapNodeService mindmapNodeService, ILogger<GetMindmapNodesHandler> logger)
        {
            _mindmapNodeService = mindmapNodeService;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                _logger.LogInformation("GetMindmapNodesHandler: Processing request");

                // Extract noteId from query parameters
                if (!request.QueryStringParameters?.ContainsKey("noteId") == true)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = (int)HttpStatusCode.BadRequest,
                        Body = JsonHelper.Serialize(new { message = "noteId parameter is required" }),
                        Headers = GetCorsHeaders()
                    };
                }

                var noteId = request.QueryStringParameters["noteId"];
                _logger.LogInformation("GetMindmapNodesHandler: Getting nodes for noteId: {NoteId}", noteId);

                var nodes = await _mindmapNodeService.GetNodesByNoteIdAsync(noteId);

                var response = new MindmapNodeResponses.GetNodesResponse
                {
                    Nodes = nodes,
                    TotalCount = nodes.Count
                };

                _logger.LogInformation("GetMindmapNodesHandler: Retrieved {Count} nodes for noteId: {NoteId}", nodes.Count, noteId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Body = JsonHelper.Serialize(response),
                    Headers = GetCorsHeaders()
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "GetMindmapNodesHandler: Error processing request");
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
