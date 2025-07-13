using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;
using Common.Repositories;
using System.Linq;
using System.Text.Json;

namespace NoteManagementFunction.Handlers
{
    public class GetUserNotesRequest
    {
        public string UserId { get; set; }
        public bool SortByTime { get; set; } = false;
        public bool IncludeAtoms { get; set; } = true;
        public bool IncludeArchived { get; set; } = false;
        // Add tag filter
        public string Tag { get; set; } // Optional: filter notes by tag
    }

    public class GetUserNotesHandler
    {
        private readonly NoteService _noteService;
        private readonly IAtomRepository _atomRepository;

        public GetUserNotesHandler(NoteService noteService, IAtomRepository atomRepository)
        {
            _noteService = noteService;
            _atomRepository = atomRepository;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Parse request body
                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Request body is required"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var getUserNotesRequest = JsonSerializer.Deserialize<GetUserNotesRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (string.IsNullOrEmpty(getUserNotesRequest?.UserId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "UserId is required"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                string userId = getUserNotesRequest.UserId;
                bool sortByTime = getUserNotesRequest.SortByTime;
                bool includeAtoms = getUserNotesRequest.IncludeAtoms;
                bool includeArchived = getUserNotesRequest.IncludeArchived;
                
                Console.WriteLine($"[DEBUG] GetUserNotesHandler received userId: {userId}");
                Console.WriteLine($"[DEBUG] Request parameters: sortByTime={sortByTime}, includeAtoms={includeAtoms}, includeArchived={includeArchived}");

                List<NoteResponse> notes;
                
                if (includeAtoms)
                {
                    Console.WriteLine("[DEBUG] Getting notes with atoms");
                    notes = await _noteService.GetNotesByUserIdWithAtomsAsync(userId, _atomRepository, includeArchived);
                    
                    if (sortByTime)
                    {
                        Console.WriteLine("[DEBUG] Sorting notes by time");
                        notes = notes.OrderByDescending(n => n.UpdatedAt != default ? n.UpdatedAt : n.CreatedAt)
                            .ThenByDescending(n => n.CreatedAt)
                            .ToList();
                    }
                }
                else if (sortByTime)
                {
                    Console.WriteLine("[DEBUG] Getting notes sorted by time without atoms");
                    notes = await _noteService.GetNotesByUserIdSortedByTimeAsync(userId, includeArchived);
                }
                else
                {
                    Console.WriteLine("[DEBUG] Getting notes without sorting or atoms");
                    notes = await _noteService.GetNotesByUserIdAsync(userId, includeArchived);
                }
                
                // Filter by tag if provided
                if (!string.IsNullOrWhiteSpace(getUserNotesRequest.Tag))
                {
                    var tagFilter = getUserNotesRequest.Tag.Trim().ToLowerInvariant();
                    notes = notes.Where(n => n.Tags != null && n.Tags.Any(t => t != null && t.ToLowerInvariant().Contains(tagFilter))).ToList();
                }
                
                Console.WriteLine($"[DEBUG] Retrieved {notes.Count} notes for user {userId}");
                
                if (notes.Count > 0)
                {
                    Console.WriteLine($"[DEBUG] First note: {notes[0].Title} (ID: {notes[0].NoteId})");
                    if (includeAtoms && notes[0].Atoms != null)
                    {
                        Console.WriteLine($"[DEBUG] First note has {notes[0].Atoms.Count} atoms");
                    }
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<List<NoteResponse>>
                    {
                        Success = true,
                        Data = notes,
                        Message = "Notes retrieved successfully"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (JsonException ex)
            {
                Console.WriteLine($"[ERROR] Invalid JSON in request body: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Invalid JSON in request body",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to get notes: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Failed to retrieve notes",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
