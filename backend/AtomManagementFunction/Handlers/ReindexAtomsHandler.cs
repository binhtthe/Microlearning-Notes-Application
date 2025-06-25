using Amazon.Lambda.APIGatewayEvents;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Models;
using NoteManagementFunction.Services;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AtomManagementFunction.Handlers
{
    public class ReindexAtomsHandler
    {
        private readonly AtomService _atomService;
        private readonly LuceneSearchService _luceneSearchService;

        public ReindexAtomsHandler(AtomService atomService, LuceneSearchService luceneSearchService)
        {
            _atomService = atomService;
            _luceneSearchService = luceneSearchService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"Starting reindex for all atoms");

                // Get all atoms
                var allAtomsResponse = await _atomService.GetAllAtomsAsync();
                var atoms = allAtomsResponse.Atoms ?? new List<Common.Responses.AtomResponses.AtomResponse>();
                Console.WriteLine($"Found {atoms.Count} atoms total");

                if (atoms.Count == 0)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new { Success = true, Message = "No atoms found in the system" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Index each atom
                foreach (var atom in atoms)
                {
                    Console.WriteLine($"Indexing atom: {atom.AtomId} - {atom.Title}");
                    // Convert AtomResponse to Atom model if needed
                    var atomModel = new Atom
                    {
                        AtomId = atom.AtomId,
                        UserId = atom.UserId,
                        NoteId = atom.NoteId,
                        Title = atom.Title,
                        Content = atom.Content,
                        Type = atom.Type,
                        ImportanceScore = atom.ImportanceScore,
                        DifficultyScore = atom.DifficultyScore,
                        CurrentInterval = atom.CurrentInterval,
                        EaseFactor = atom.EaseFactor,
                        ReviewCount = atom.ReviewCount,
                        LastReviewDate = atom.LastReviewDate,
                        Priority = atom.Priority,
                        Level = atom.Level,
                        Tags = atom.Tags != null ? new HashSet<string>(atom.Tags) : new HashSet<string>(),
                        CreatedAt = atom.CreatedAt,
                        UpdatedAt = atom.UpdatedAt
                    };
                    await _luceneSearchService.IndexAtomAsync(atomModel);
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new { Success = true, Message = $"Successfully reindexed {atoms.Count} atoms" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error during reindex: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Success = false, Message = $"Error reindexing atoms: {ex.Message}" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 