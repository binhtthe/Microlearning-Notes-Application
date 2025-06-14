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
    /// Full-text search handler using Lucene for advanced search capabilities.
    /// This handler is currently disabled due to Lucene index initialization issues.
    /// TODO: Implement proper Lucene index management and full-text search functionality.
    /// </summary>
    public class FullTextSearchNotesHandler
    {
        private readonly LuceneSearchService _luceneSearchService;
        private readonly NoteService _noteService;

        public FullTextSearchNotesHandler(LuceneSearchService luceneSearchService, NoteService noteService)
        {
            _luceneSearchService = luceneSearchService;
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] Starting full text search for user: {userId}");
            Console.WriteLine($"[DEBUG] Request body: {request.Body}");
            Console.WriteLine($"[DEBUG] Query parameters: {JsonConvert.SerializeObject(request.QueryStringParameters)}");

            var searchRequest = new SearchNotesRequest();

            // Parse query parameters
            if (request.QueryStringParameters != null)
            {
                if (request.QueryStringParameters.ContainsKey("query"))
                {
                    searchRequest.Query = request.QueryStringParameters["query"];
                    Console.WriteLine($"[DEBUG] Search query: {searchRequest.Query}");
                }

                if (request.QueryStringParameters.ContainsKey("includeArchived"))
                {
                    bool.TryParse(request.QueryStringParameters["includeArchived"], out var includeArchived);
                    searchRequest.IncludeArchived = includeArchived;
                    Console.WriteLine($"[DEBUG] Include archived: {searchRequest.IncludeArchived}");
                }

                if (request.QueryStringParameters.ContainsKey("page"))
                {
                    if (int.TryParse(request.QueryStringParameters["page"], out var page))
                    {
                        searchRequest.Page = page;
                    }
                    else
                    {
                        searchRequest.Page = 1;
                    }
                    Console.WriteLine($"[DEBUG] Page: {searchRequest.Page}");
                }

                if (request.QueryStringParameters.ContainsKey("pageSize"))
                {
                    if (int.TryParse(request.QueryStringParameters["pageSize"], out var pageSize))
                    {
                        searchRequest.PageSize = pageSize;
                    }
                    else
                    {
                        searchRequest.PageSize = 20;
                    }
                    Console.WriteLine($"[DEBUG] Page size: {searchRequest.PageSize}");
                }

                if (string.IsNullOrWhiteSpace(searchRequest.Query))
                {
                    Console.WriteLine("[WARN] Search query is empty");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "Search query is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }

            try
            {
                Console.WriteLine("[DEBUG] Calling LuceneSearchService.SearchAsync");
                var results = await _luceneSearchService.SearchAsync(
                    searchRequest.Query,
                    userId,
                    searchRequest.IncludeArchived,
                    searchRequest.Page,
                    searchRequest.PageSize
                );
                Console.WriteLine($"[DEBUG] Search returned {results.Count} results");

                var noteResponses = results.Select(MapToResponse).ToList();
                Console.WriteLine($"[DEBUG] Mapped {noteResponses.Count} results to response objects");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<NoteListResponse>
                    {
                        Success = true,
                        Data = new NoteListResponse 
                        { 
                            Notes = noteResponses,
                            TotalCount = noteResponses.Count,
                            Page = searchRequest.Page,
                            PageSize = searchRequest.PageSize,
                            TotalPages = (int)Math.Ceiling((double)noteResponses.Count / searchRequest.PageSize)
                        },
                        Message = "Full-text search completed successfully"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Search failed: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = $"Error during search: {ex.Message}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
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

        // TODO: Add methods for:
        // - Index initialization and validation
        // - Index rebuilding
        // - Advanced search features (fuzzy search, phrase search, etc.)
        // - Search result ranking and relevance scoring
        // - Search analytics and performance monitoring
    }
}
