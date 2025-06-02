using System.Linq;
using Common.Models;
using Common.Repositories;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Services
{
    public class AtomService
    {
        private readonly IAtomRepository _atomRepository;

        public AtomService(IAtomRepository atomRepository)
        {
            _atomRepository = atomRepository;
        }

        public async Task<GetAllAtomsResponse> GetAllAtomsAsync()
        {
            var atoms = await _atomRepository.GetAllAsync();

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                CurrentInterval = atom.CurrentInterval,
                EaseFactor = atom.EaseFactor,
                ReviewCount = atom.ReviewCount,
                NextReviewDate = atom.NextReviewDate,
                LastReviewDate = atom.LastReviewDate,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt
            }).ToList();

            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }

        public async Task<AtomResponse> GetAtomByIdAsync(string atomId)
        {
            var atom = await _atomRepository.GetByIdAsync(atomId);

            if (atom == null)
                return null;

            return new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                CurrentInterval = atom.CurrentInterval,
                EaseFactor = atom.EaseFactor,
                ReviewCount = atom.ReviewCount,
                NextReviewDate = atom.NextReviewDate,
                LastReviewDate = atom.LastReviewDate,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt
            };
        }

        public async Task<GetAllAtomsResponse> GetAtomsByUserIdAsync(string userId)
        {
            var atoms = await _atomRepository.GetByUserIdAsync(userId);

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                CurrentInterval = atom.CurrentInterval,
                EaseFactor = atom.EaseFactor,
                ReviewCount = atom.ReviewCount,
                NextReviewDate = atom.NextReviewDate,
                LastReviewDate = atom.LastReviewDate,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt
            }).ToList();

            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }
    }
}