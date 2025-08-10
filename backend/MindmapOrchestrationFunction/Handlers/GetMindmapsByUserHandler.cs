using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Microsoft.Extensions.Logging;
using System.Text;

namespace MindmapOrchestrationFunction.Handlers
{
    public class GetMindmapsByUserHandler
    {
        private readonly NoteRepository _noteRepository;
        private readonly IMindmapNodeRepository _mindmapNodeRepository;
        private readonly ILogger<GetMindmapsByUserHandler> _logger;

        public GetMindmapsByUserHandler(NoteRepository noteRepository,
                                        IMindmapNodeRepository mindmapNodeRepository,
                                        ILogger<GetMindmapsByUserHandler> logger)
        {
            _noteRepository = noteRepository;
            _mindmapNodeRepository = mindmapNodeRepository;
            _logger = logger;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                var body = request.IsBase64Encoded
                    ? Encoding.UTF8.GetString(Convert.FromBase64String(request.Body))
                    : request.Body;

                var payload = JsonHelper.Deserialize<GetMindmapsByUserRequest>(body);
                if (payload == null || string.IsNullOrWhiteSpace(payload.UserId))
                {
                    return BuildResponse(400, new { message = "Missing userId" });
                }

                // Fetch user's notes (non-archived, non-deleted)
                var notes = await _noteRepository.GetByUserIdAsync(payload.UserId, includeArchived: false, includeDeleted: false);

                var list = new List<MindmapOverviewItem>();
                foreach (var note in notes)
                {
                    bool hasMindmap = false;

                    // Strategy 1: check Mindmap field on Note
                    if (!string.IsNullOrWhiteSpace(note.Mindmap))
                    {
                        hasMindmap = true;
                    }
                    else
                    {
                        // Strategy 2: check any nodes in MindmapNodes table for this note
                        try
                        {
                            var nodes = await _mindmapNodeRepository.GetByNoteIdAsync(note.NoteId);
                            hasMindmap = nodes != null && nodes.Count > 0;
                        }
                        catch (Exception ex)
                        {
                            _logger.LogWarning(ex, "Failed checking MindmapNodes for NoteId {NoteId}", note.NoteId);
                            hasMindmap = false;
                        }
                    }

                    list.Add(new MindmapOverviewItem
                    {
                        NoteId = note.NoteId,
                        NoteTitle = note.Title ?? "Untitled",
                        HasMindmap = hasMindmap,
                        CreatedAt = note.CreatedAt
                    });
                }

                return BuildResponse(200, new { data = list });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in GetMindmapsByUserHandler");
                return BuildResponse(500, new { message = "Internal server error", error = ex.Message });
            }
        }

        private APIGatewayHttpApiV2ProxyResponse BuildResponse(int statusCode, object payload)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Body = JsonHelper.Serialize(payload),
                Headers = new Dictionary<string, string>
                {
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                    { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, x-user-id" },
                    { "Access-Control-Max-Age", "86400" },
                    { "Content-Type", "application/json" }
                }
            };
        }

        private class GetMindmapsByUserRequest
        {
            public string UserId { get; set; }
        }

        private class MindmapOverviewItem
        {
            public string NoteId { get; set; }
            public string NoteTitle { get; set; }
            public bool HasMindmap { get; set; }
            public DateTime CreatedAt { get; set; }
        }
    }
}
