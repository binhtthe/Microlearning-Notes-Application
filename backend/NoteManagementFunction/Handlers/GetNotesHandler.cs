using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Newtonsoft.Json;
using NeuroBrain.Common.Requests;
using NeuroBrain.Common.Responses;
using NeuroBrain.NoteManagementFunction.Services;
using Common.Responses;

namespace NeuroBrain.NoteManagementFunction.Handlers
{
    public class GetNotesHandler
    {
        private readonly NoteService _noteService;

        public GetNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            var getRequest = new GetNotesRequest();

            // Parse query parameters
            if (request.QueryStringParameters != null)
            {
                var q = request.QueryStringParameters;

                if (q.TryGetValue("includeArchived", out var incArchivedStr) &&
                    bool.TryParse(incArchivedStr, out var includeArchived))
                    getRequest.IncludeArchived = includeArchived;

                if (q.TryGetValue("page", out var pageStr) &&
                    int.TryParse(pageStr, out var page))
                    getRequest.Page = page;

                if (q.TryGetValue("pageSize", out var pageSizeStr) &&
                    int.TryParse(pageSizeStr, out var pageSize))
                    getRequest.PageSize = pageSize;

                if (q.TryGetValue("sortBy", out var sortBy))
                    getRequest.SortBy = sortBy;

                if (q.TryGetValue("sortOrder", out var sortOrder))
                    getRequest.SortOrder = sortOrder;

                if (q.TryGetValue("tag", out var tag))
                    getRequest.Tag = tag;

                if (q.TryGetValue("format", out var format))
                    getRequest.Format = format;
            }

            var notes = await _noteService.GetNotesAsync(getRequest, userId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonConvert.SerializeObject(new ApiResponse<NoteListResponse>
                {
                    Success = true,
                    Data = notes,
                    Message = "Notes retrieved successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
} 