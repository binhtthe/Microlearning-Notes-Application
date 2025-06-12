using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Requests;
using Common.Helpers;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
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
            Console.WriteLine($"[DEBUG] GetNotesHandler received userId: {userId}");
            Console.WriteLine($"[DEBUG] Request path: {request.RequestContext.Http.Path}");
            Console.WriteLine($"[DEBUG] Request method: {request.RequestContext.Http.Method}");
            Console.WriteLine($"[DEBUG] Query parameters: {JsonHelper.Serialize(request.QueryStringParameters)}");
            
            var getRequest = new GetNotesRequest();

            // Parse query parameters
            if (request.QueryStringParameters != null)
            {
                if (request.QueryStringParameters.ContainsKey("includeArchived"))
                    bool.TryParse(request.QueryStringParameters["includeArchived"], out var includeArchived);

                if (request.QueryStringParameters.ContainsKey("page"))
                {
                    if (int.TryParse(request.QueryStringParameters["page"], out var page))
                    {
                        getRequest.Page = page;
                    }
                    else
                    {
                        getRequest.Page = 1; // Default page if parsing fails
                    }
                }

                if (request.QueryStringParameters.ContainsKey("pageSize"))
                {
                    if (int.TryParse(request.QueryStringParameters["pageSize"], out var pageSize))
                    {
                        getRequest.PageSize = pageSize;
                    }
                    else
                    {
                        getRequest.PageSize = 20; // Default page size if parsing fails
                    }
                }

                if (request.QueryStringParameters.ContainsKey("sortBy"))
                    getRequest.SortBy = request.QueryStringParameters["sortBy"];

                if (request.QueryStringParameters.ContainsKey("sortOrder"))
                    getRequest.SortOrder = request.QueryStringParameters["sortOrder"];

                if (request.QueryStringParameters.ContainsKey("tag"))
                    getRequest.Tag = request.QueryStringParameters["tag"];
            }

            var notes = await _noteService.GetNotesAsync(getRequest, userId);
            
            Console.WriteLine($"[DEBUG] Retrieved {notes.Notes.Count} notes for user {userId}");
            Console.WriteLine($"[DEBUG] Total count: {notes.TotalCount}, Page: {notes.Page}, PageSize: {notes.PageSize}");
            
            if (notes.Notes.Count > 0)
            {
                Console.WriteLine($"[DEBUG] First note: {notes.Notes[0].Title} (ID: {notes.Notes[0].NoteId})");
            }

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<NoteListResponse>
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