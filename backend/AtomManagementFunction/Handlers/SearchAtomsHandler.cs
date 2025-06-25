using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using AtomManagementFunction.Services;
using NoteManagementFunction.Services;
using Common.Helpers;

namespace AtomManagementFunction.Handlers
{
    public class SearchAtomsHandler
    {
        private readonly AtomService _atomService;
        private readonly LuceneSearchService _luceneSearchService;

        public SearchAtomsHandler(AtomService atomService, LuceneSearchService luceneSearchService)
        {
            _atomService = atomService;
            _luceneSearchService = luceneSearchService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Log raw body for debugging
                Console.WriteLine($"[DEBUG] Raw body: {request.Body}");
                // Parse request body or query params
                var searchRequest = new SearchAtomsRequest();
                if (!string.IsNullOrEmpty(request.Body))
                {
                    try
                    {
                        var bodyRequest = JsonHelper.Deserialize<SearchAtomsRequest>(request.Body);
                        if (bodyRequest != null)
                            searchRequest = bodyRequest;
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[ERROR] Failed to parse request body: {ex.Message}");
                    }
                }
                // Log parsed searchRequest for debugging
                Console.WriteLine($"[DEBUG] Parsed searchRequest: query={searchRequest.Query}, userId={searchRequest.UserId}, includeArchived={searchRequest.IncludeArchived}, page={searchRequest.Page}, pageSize={searchRequest.PageSize}, searchType={searchRequest.SearchType}");
                if (request.QueryStringParameters != null)
                {
                    if (string.IsNullOrEmpty(searchRequest.Query) && request.QueryStringParameters.ContainsKey("query"))
                        searchRequest.Query = request.QueryStringParameters["query"];
                    if (request.QueryStringParameters.ContainsKey("includeArchived"))
                    {
                        bool includeArchived;
                        if (bool.TryParse(request.QueryStringParameters["includeArchived"], out includeArchived))
                            searchRequest.IncludeArchived = includeArchived;
                    }
                    if (request.QueryStringParameters.ContainsKey("page"))
                    {
                        int page;
                        if (int.TryParse(request.QueryStringParameters["page"], out page))
                            searchRequest.Page = page;
                    }
                    if (request.QueryStringParameters.ContainsKey("pageSize"))
                    {
                        int pageSize;
                        if (int.TryParse(request.QueryStringParameters["pageSize"], out pageSize))
                            searchRequest.PageSize = pageSize;
                    }
                    if (request.QueryStringParameters.ContainsKey("searchType"))
                        searchRequest.SearchType = request.QueryStringParameters["searchType"].ToLowerInvariant();
                    if (string.IsNullOrEmpty(searchRequest.UserId) && request.QueryStringParameters.ContainsKey("userId"))
                        searchRequest.UserId = request.QueryStringParameters["userId"];
                }
                // Validate
                if (string.IsNullOrWhiteSpace(searchRequest.Query))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "Search query is required" })
                    };
                }
                if (string.IsNullOrWhiteSpace(searchRequest.UserId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "UserId is required" })
                    };
                }
                if (searchRequest.Page <= 0) searchRequest.Page = 1;
                if (searchRequest.PageSize <= 0) searchRequest.PageSize = 20;
                if (string.IsNullOrEmpty(searchRequest.SearchType)) searchRequest.SearchType = "basic";

                AtomResponses.GetAllAtomsResponse result = null;
                string searchMethod = string.Empty;
                if (searchRequest.SearchType == "fulltext")
                {
                    result = await _atomService.SearchAtomsFulltextAsync(searchRequest.Query, searchRequest.UserId, searchRequest.IncludeArchived, searchRequest.Page, searchRequest.PageSize, _luceneSearchService);
                    searchMethod = "Fulltext";
                }
                else if (searchRequest.SearchType == "phonetic")
                {
                    result = await _atomService.SearchAtomsPhoneticAsync(searchRequest.Query, searchRequest.UserId, searchRequest.IncludeArchived, searchRequest.Page, searchRequest.PageSize, _luceneSearchService);
                    searchMethod = "Phonetic";
                }
                else
                {
                    result = await _atomService.SearchAtomsBasicAsync(searchRequest.Query, searchRequest.UserId, searchRequest.IncludeArchived, searchRequest.Page, searchRequest.PageSize);
                    searchMethod = "Basic";
                }
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new
                    {
                        success = true,
                        atoms = result.Atoms,
                        totalCount = result.TotalCount,
                        page = searchRequest.Page,
                        pageSize = searchRequest.PageSize,
                        searchType = searchRequest.SearchType,
                        message = $"{searchMethod} atom search completed successfully. Found {result.TotalCount} results."
                    })
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Atom search handler failed: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error during atom search" })
                };
            }
        }
    }

    // Request model for atom search
    public class SearchAtomsRequest
    {
        public string Query { get; set; }
        public string UserId { get; set; }
        public bool IncludeArchived { get; set; } = false;
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;
        public string SearchType { get; set; } = "basic";
    }
} 