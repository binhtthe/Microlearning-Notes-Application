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

        public async Task<CreateAtomResponse> CreateAtomAsync(CreateAtomRequest request)
        {
            var atom = new Atom
            {
                AtomId = Guid.NewGuid().ToString(),
                UserId = request.UserId,
                Content = request.Content,
                Type = request.Type ?? "concept",
                ImportanceScore = request.ImportanceScore ?? 0.5m,
                DifficultyScore = request.DifficultyScore ?? 0.5m,
                CurrentInterval = 1,
                EaseFactor = 2.5m,
                ReviewCount = 0,
                NextReviewDate = DateTime.UtcNow.AddDays(1).ToString("o"), // Next review tomorrow
                Tags = request.Tags?.ToHashSet() ?? new HashSet<string>(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            var createdAtom = await _atomRepository.CreateAsync(atom);

            var atomResponse = new AtomResponse
            {
                AtomId = createdAtom.AtomId,
                UserId = createdAtom.UserId,
                Content = createdAtom.Content,
                Type = createdAtom.Type,
                ImportanceScore = createdAtom.ImportanceScore,
                DifficultyScore = createdAtom.DifficultyScore,
                CurrentInterval = createdAtom.CurrentInterval,
                EaseFactor = createdAtom.EaseFactor,
                ReviewCount = createdAtom.ReviewCount,
                NextReviewDate = createdAtom.NextReviewDate,
                LastReviewDate = createdAtom.LastReviewDate,
                Tags = createdAtom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = createdAtom.CreatedAt,
                UpdatedAt = createdAtom.UpdatedAt
            };

            return new CreateAtomResponse
            {
                Atom = atomResponse,
                Message = "Atom created successfully"
            };
        }
    }
}