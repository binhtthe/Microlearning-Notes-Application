using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Requests;
using Common.Models;
using Common.Helpers;
using NoteManagementFunction.Services;
using Lucene.Net.Analysis.Phonetic;
using Lucene.Net.Analysis;
using Lucene.Net.Analysis.TokenAttributes;
using Lucene.Net.Util;
using System.IO;

namespace NoteManagementFunction.Handlers
{
    /// <summary>
    /// Search handler that supports both basic text matching and full-text search using Lucene.
    /// </summary>
    public class SearchNotesHandler
    {
        private readonly NoteService _noteService;
        private readonly LuceneSearchService _luceneSearchService;

        public SearchNotesHandler(NoteService noteService, LuceneSearchService luceneSearchService)
        {
            _noteService = noteService;
            _luceneSearchService = luceneSearchService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                var searchRequest = new SearchNotesRequest();

                // Try to parse from request body first
                if (!string.IsNullOrEmpty(request.Body))
                {
                    try
                    {
                        var bodyRequest = JsonHelper.Deserialize<SearchNotesRequest>(request.Body);
                        if (bodyRequest != null)
                        {
                            searchRequest = bodyRequest;
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[ERROR] Failed to parse request body: {ex.Message}");
                    }
                }

                // Parse query parameters if body parsing failed or parameters are missing
                if (request.QueryStringParameters != null)
                {
                    if (string.IsNullOrEmpty(searchRequest.Query) && request.QueryStringParameters.ContainsKey("query"))
                        searchRequest.Query = request.QueryStringParameters["query"];

                    if (request.QueryStringParameters.ContainsKey("includeArchived"))
                    {
                        bool.TryParse(request.QueryStringParameters["includeArchived"], out var includeArchived);
                        searchRequest.IncludeArchived = includeArchived;
                    }

                    if (request.QueryStringParameters.ContainsKey("page"))
                    {
                        if (int.TryParse(request.QueryStringParameters["page"], out var page))
                        {
                            searchRequest.Page = page;
                        }
                    }

                    if (request.QueryStringParameters.ContainsKey("pageSize"))
                    {
                        if (int.TryParse(request.QueryStringParameters["pageSize"], out var pageSize))
                        {
                            searchRequest.PageSize = pageSize;
                        }
                    }

                    if (request.QueryStringParameters.ContainsKey("searchType"))
                    {
                        searchRequest.SearchType = request.QueryStringParameters["searchType"].ToLowerInvariant();
                    }

                    if (string.IsNullOrEmpty(searchRequest.UserId) && request.QueryStringParameters.ContainsKey("userId"))
                    {
                        searchRequest.UserId = request.QueryStringParameters["userId"];
                    }
                }

                // Validate required fields
                if (string.IsNullOrWhiteSpace(searchRequest.Query))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "Search query is required" }),
                        Headers = new Dictionary<string, string> 
                        { 
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" },
                            { "Access-Control-Allow-Headers", "Content-Type,Authorization" },
                            { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                        }
                    };
                }

                if (string.IsNullOrWhiteSpace(searchRequest.UserId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "UserId is required" }),
                        Headers = new Dictionary<string, string> 
                        { 
                            { "Content-Type", "application/json" },
                            { "Access-Control-Allow-Origin", "*" },
                            { "Access-Control-Allow-Headers", "Content-Type,Authorization" },
                            { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                        }
                    };
                }

                // Set default values if not provided
                if (searchRequest.Page <= 0) searchRequest.Page = 1;
                if (searchRequest.PageSize <= 0) searchRequest.PageSize = 20;
                if (string.IsNullOrEmpty(searchRequest.SearchType)) searchRequest.SearchType = "basic";

                List<Note> searchResults = new List<Note>();
                string searchMethod = string.Empty;

                if (searchRequest.SearchType == "fulltext")
                {
                    try
                    {
                        // Perform full text search without reindexing all notes
                        // The index should be maintained separately and updated when notes are created/updated
                        searchResults = await _luceneSearchService.SearchAsync(
                            searchRequest.Query,
                            searchRequest.UserId,  // Use userId from request
                            searchRequest.IncludeArchived,
                            searchRequest.Page,
                            searchRequest.PageSize,
                            "fulltext"
                        );
                        searchMethod = "Full text";
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[ERROR] Fulltext search failed: {ex.Message}");
                        Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                        
                        // Fallback to basic search
                        var allUserNotes = await _noteService.GetAllNotesAsync(searchRequest.UserId);
                        if (!searchRequest.IncludeArchived)
                        {
                            allUserNotes = allUserNotes.Where(n => !n.IsArchived).ToList();
                        }

                        // Simple text matching - search in title and content
                        var query = searchRequest.Query.ToLowerInvariant();
                        var filteredNotes = allUserNotes.Where(note =>
                            (note.Title.ToLowerInvariant().Contains(query) ||
                             note.Content.ToLowerInvariant().Contains(query) ||
                             note.Tags.Any(tag => tag.ToLowerInvariant().Contains(query)))
                        ).ToList();

                        // Apply pagination
                        var skip = (searchRequest.Page - 1) * searchRequest.PageSize;
                        searchResults = filteredNotes.Skip(skip).Take(searchRequest.PageSize).ToList();
                        searchMethod = "Basic (fallback)";
                    }
                }
                else if (searchRequest.SearchType == "phonetic")
                {
                    try
                    {
                        // Chuyển từng từ trong query sang mã DoubleMetaphone
                        string ToDoubleMetaphone(string word)
                        {
                            var analyzer = Analyzer.NewAnonymous((fieldName, reader) =>
                            {
                                var tokenizer = new Lucene.Net.Analysis.Standard.StandardTokenizer(LuceneVersion.LUCENE_48, reader);
                                TokenStream tokenStream = tokenizer;
                                tokenStream = new DoubleMetaphoneFilter(tokenStream, 4, true);
                                return new TokenStreamComponents(tokenizer, tokenStream);
                            });
                            using (var reader = new StringReader(word))
                            using (var tokenStream = analyzer.GetTokenStream("field", reader))
                            {
                                tokenStream.Reset();
                                var termAttr = tokenStream.AddAttribute<ICharTermAttribute>();
                                var result = new List<string>();
                                while (tokenStream.IncrementToken())
                                {
                                    result.Add(termAttr.ToString());
                                }
                                tokenStream.End();
                                return string.Join(" ", result);
                            }
                        }
                        // Tách query thành các từ, chuyển từng từ sang mã phonetic
                        var phoneticQuery = string.Join(" ", searchRequest.Query.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(ToDoubleMetaphone));
                        searchResults = await _luceneSearchService.SearchAsync(
                            phoneticQuery,
                            searchRequest.UserId,
                            searchRequest.IncludeArchived,
                            searchRequest.Page,
                            searchRequest.PageSize,
                            "phonetic"
                        );
                        searchMethod = "Phonetic";
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[ERROR] Phonetic search failed: {ex.Message}");
                        Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                        // Fallback to basic search
                        var allUserNotes = await _noteService.GetAllNotesAsync(searchRequest.UserId);
                        if (!searchRequest.IncludeArchived)
                        {
                            allUserNotes = allUserNotes.Where(n => !n.IsArchived).ToList();
                        }
                        var query = searchRequest.Query.ToLowerInvariant();
                        var filteredNotes = allUserNotes.Where(note =>
                            (note.Title.ToLowerInvariant().Contains(query) ||
                             note.Content.ToLowerInvariant().Contains(query) ||
                             note.Tags.Any(tag => tag.ToLowerInvariant().Contains(query)))
                        ).ToList();
                        var skip = (searchRequest.Page - 1) * searchRequest.PageSize;
                        searchResults = filteredNotes.Skip(skip).Take(searchRequest.PageSize).ToList();
                        searchMethod = "Basic (fallback)";
                    }
                }
                else
                {
                    // Perform basic search using NoteService
                    var allUserNotes = await _noteService.GetAllNotesAsync(searchRequest.UserId);
                    if (!searchRequest.IncludeArchived)
                    {
                        allUserNotes = allUserNotes.Where(n => !n.IsArchived).ToList();
                    }

                    // Simple text matching - search in title and content
                    var query = searchRequest.Query.ToLowerInvariant();
                    var filteredNotes = allUserNotes.Where(note =>
                        (note.Title.ToLowerInvariant().Contains(query) ||
                         note.Content.ToLowerInvariant().Contains(query) ||
                         note.Tags.Any(tag => tag.ToLowerInvariant().Contains(query)))
                    ).ToList();

                    // Apply pagination
                    var skip = (searchRequest.Page - 1) * searchRequest.PageSize;
                    searchResults = filteredNotes.Skip(skip).Take(searchRequest.PageSize).ToList();
                    searchMethod = "Basic";
                }

                // Map results to response only here
                var noteResponses = searchResults.Select(note => new NoteResponse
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
                }).ToList();

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = true,
                        Data = new
                        {
                            notes = noteResponses,
                            totalCount = noteResponses.Count,
                            page = searchRequest.Page,
                            pageSize = searchRequest.PageSize,
                            totalPages = (int)Math.Ceiling((double)noteResponses.Count / searchRequest.PageSize),
                            searchType = searchRequest.SearchType
                        },
                        Message = $"{searchMethod} search completed successfully. Found {noteResponses.Count} results."
                    }),
                    Headers = new Dictionary<string, string> 
                    { 
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Headers", "Content-Type,Authorization" },
                        { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                    }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Search handler failed: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { message = "Internal server error during search" }),
                    Headers = new Dictionary<string, string> 
                    { 
                        { "Content-Type", "application/json" },
                        { "Access-Control-Allow-Origin", "*" },
                        { "Access-Control-Allow-Headers", "Content-Type,Authorization" },
                        { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                    }
                };
            }
        }
    }
}
