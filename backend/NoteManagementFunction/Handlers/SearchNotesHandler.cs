using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Newtonsoft.Json;
using NeuroBrain.Common.Requests;
using NeuroBrain.Common.Responses;
using NeuroBrain.NoteManagementFunction.Services;
using Common.Responses;

namespace NeuroBrain.NoteManagementFunction.Handlers
{
    public class SearchNotesHandler
    {
        private readonly NoteService _noteService;

        public SearchNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            var searchRequest = new SearchNotesRequest();

            if (request.QueryStringParameters != null)
            {
                var q = request.QueryStringParameters;

                if (q.TryGetValue("query", out var query))
                    searchRequest.Query = query;

                if (q.TryGetValue("includeContent", out var includeContentStr) &&
                    bool.TryParse(includeContentStr, out var includeContent))
                    searchRequest.IncludeContent = includeContent;

                if (q.TryGetValue("includeArchived", out var includeArchivedStr) &&
                    bool.TryParse(includeArchivedStr, out var includeArchived))
                    searchRequest.IncludeArchived = includeArchived;

                if (q.TryGetValue("page", out var pageStr) &&
                    int.TryParse(pageStr, out var page))
                    searchRequest.Page = page;

                if (q.TryGetValue("pageSize", out var pageSizeStr) &&
                    int.TryParse(pageSizeStr, out var pageSize))
                    searchRequest.PageSize = pageSize;

                if (q.TryGetValue("tags", out var tagsStr))
                    searchRequest.Tags = tagsStr.Split(',').Select(t => t.Trim()).ToList();
            }

            if (string.IsNullOrWhiteSpace(searchRequest.Query))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonConvert.SerializeObject(new { message = "Search query is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            var results = await _noteService.SearchNotesAsync(searchRequest, userId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonConvert.SerializeObject(new ApiResponse<NoteListResponse>
                {
                    Success = true,
                    Data = results,
                    Message = "Search completed successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }

}
