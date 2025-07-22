using System.Threading.Tasks;
using Common.Responses;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Services
{
    public interface IKnowledgeExtractionService
    {
        Task<ExtractAtomsResponse> ExtractAtomsFromTextAsync(string text, string userId, string noteId = null, int chunkSize = 800, int chunkOverlap = 100, bool enableDensityControl = true);
    }
}
