using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using System.Text.Json;
using System.Collections.Generic;
using System;

namespace AtomManagementFunction.Handlers
{
    /// <summary>
    /// Handler to get atoms that belong to a specific note and are currently in trash state.
    /// This is used for pre-deletion analysis before permanently deleting a note.
    /// </summary>
    public class GetTrashedAtomsByNoteHandler
    {
        private readonly AtomService _atomService;

        public GetTrashedAtomsByNoteHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine("[DEBUG] GetTrashedAtomsByNoteHandler - Processing request");
                
                // Extract noteId from query parameters
                string noteId = null;
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("noteId"))
                {
                    noteId = request.QueryStringParameters["noteId"];
                }

                // Validate required parameters
                if (string.IsNullOrEmpty(noteId))
                {
                    Console.WriteLine("[DEBUG] GetTrashedAtomsByNoteHandler - Missing noteId parameter");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { message = "noteId parameter is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                Console.WriteLine($"[DEBUG] GetTrashedAtomsByNoteHandler - Getting trashed atoms for noteId: {noteId}");

                // Get trashed atoms for the specific note
                var trashedAtoms = await _atomService.GetTrashedAtomsByNoteIdAsync(noteId);

                Console.WriteLine($"[DEBUG] GetTrashedAtomsByNoteHandler - Found {trashedAtoms.Count} trashed atoms");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new { 
                        success = true,
                        data = new { 
                            atoms = trashedAtoms,
                            totalCount = trashedAtoms.Count 
                        }
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetTrashedAtomsByNoteHandler - Exception: {ex.Message}");
                Console.WriteLine($"[ERROR] GetTrashedAtomsByNoteHandler - Stack trace: {ex.StackTrace}");
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { 
                        success = false,
                        message = "Internal server error while retrieving trashed atoms",
                        error = ex.Message 
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
