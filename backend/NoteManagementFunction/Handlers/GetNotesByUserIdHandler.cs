using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;
using Common.Repositories;

namespace NoteManagementFunction.Handlers
{
    public class GetNotesByUserIdHandler
    {
        private readonly NoteService _noteService;
        private readonly IAtomRepository _atomRepository;

        public GetNotesByUserIdHandler(NoteService noteService, IAtomRepository atomRepository)
        {
            _noteService = noteService;
            _atomRepository = atomRepository;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] GetNotesByUserIdHandler received userId: {userId}");
            
            bool sortByTime = false;
            bool includeAtoms = true; // Default to include atoms
            bool includeArchived = false; // Default to not include archived notes
            
            // Check query parameters
            if (request.QueryStringParameters != null)
            {
                if (request.QueryStringParameters.ContainsKey("sortByTime"))
                {
                    bool.TryParse(request.QueryStringParameters["sortByTime"], out sortByTime);
                }
                
                if (request.QueryStringParameters.ContainsKey("includeAtoms"))
                {
                    bool.TryParse(request.QueryStringParameters["includeAtoms"], out includeAtoms);
                }
                
                if (request.QueryStringParameters.ContainsKey("includeArchived"))
                {
                    bool.TryParse(request.QueryStringParameters["includeArchived"], out includeArchived);
                }
            }
            
            Console.WriteLine($"[DEBUG] Query parameters: sortByTime={sortByTime}, includeAtoms={includeAtoms}, includeArchived={includeArchived}");
            
            try
            {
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
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to get notes for user {userId}: {ex.Message}");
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