using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Requests;
using Common.Models;
using Common.Helpers;
using NoteManagementFunction.Services;
using Newtonsoft.Json;

namespace NoteManagementFunction.Handlers
{
    /// <summary>
    /// Basic search handler that performs simple text matching without Lucene full-text search.
    /// This is a temporary implementation while full-text search is being separated.
    /// </summary>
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

            // Parse query parameters
            if (request.QueryStringParameters != null)
            {
                if (request.QueryStringParameters.ContainsKey("query"))
                    searchRequest.Query = request.QueryStringParameters["query"];

                if (request.QueryStringParameters.ContainsKey("includeArchived"))
                    bool.TryParse(request.QueryStringParameters["includeArchived"], out var includeArchived);

                if (request.QueryStringParameters.ContainsKey("page"))
                {
                    if (int.TryParse(request.QueryStringParameters["page"], out var page))
                    {
                        searchRequest.Page = page;
                    }
                    else
                    {
                        searchRequest.Page = 1; // Default page if parsing fails
                    }
                }

                if (request.QueryStringParameters.ContainsKey("pageSize"))
                {
                    if (int.TryParse(request.QueryStringParameters["pageSize"], out var pageSize))
                    {
                        searchRequest.PageSize = pageSize;
                    }
                    else
                    {
                        searchRequest.PageSize = 20; // Default page size if parsing fails
                    }
                }

                if (string.IsNullOrWhiteSpace(searchRequest.Query))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "Search query is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }

            // Perform basic search using NoteService instead of Lucene
            var allUserNotes = await _noteService.GetNotesByUserIdAsync(userId, searchRequest.IncludeArchived);

            // Simple text matching - search in title and content
            var query = searchRequest.Query.ToLowerInvariant();
            var filteredNotes = allUserNotes.Where(note =>
                (note.Title.ToLowerInvariant().Contains(query) ||
                 note.Content.ToLowerInvariant().Contains(query) ||
                 note.Tags.Any(tag => tag.ToLowerInvariant().Contains(query)))
            ).ToList();

            // Apply pagination
            var totalCount = filteredNotes.Count;
            var skip = (searchRequest.Page - 1) * searchRequest.PageSize;
            var noteResponses = filteredNotes.Skip(skip).Take(searchRequest.PageSize).ToList();

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new
                    {
                        Notes = noteResponses,
                        TotalCount = totalCount,
                        Page = searchRequest.Page,
                        PageSize = searchRequest.PageSize,
                        TotalPages = (int)Math.Ceiling((double)totalCount / searchRequest.PageSize)
                    },
                    Message = $"Basic search completed successfully. Found {totalCount} results."
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        private NoteResponse MapToResponse(Note note)
        {
            return new NoteResponse
            {
                NoteId = note.NoteId,
                Title = note.Title,
                Content = note.Content,
                Format = note.Format,
                Tags = note.Tags.ToList(),
                CreatedAt = note.CreatedAt,
                UpdatedAt = note.UpdatedAt,
                IsArchived = note.IsArchived,
                SourceType = note.SourceType,
                SourceUrl = note.SourceUrl,
                QualityScore = note.QualityScore,
                KnowledgeDensity = note.KnowledgeDensity,
                WordCount = note.WordCount,
                AtomCount = note.AtomCount
            };
        }
    }
}
