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
                NoteId = atom.NoteId,
                Title = atom.Title, // Added Title mapping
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
            // Log the atom ID being queried for debugging
            Console.WriteLine($"AtomService: Querying for atom ID: '{atomId}'");

            var atom = await _atomRepository.GetByIdAsync(atomId);

            if (atom == null)
            {
                Console.WriteLine($"AtomService: No atom found for ID: '{atomId}'");
                return null;
            }

            Console.WriteLine($"AtomService: Found atom with ID: '{atom.AtomId}' for query: '{atomId}'");

            return new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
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
                NoteId = atom.NoteId,
                Title = atom.Title, // Added Title mapping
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

        public async Task<GetAllAtomsResponse> GetAtomsByNoteIdAsync(string noteId)
        {
            var atoms = await _atomRepository.GetByNoteIdAsync(noteId);

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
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
                NoteId = request.NoteId,
                Title = request.Title ?? string.Empty, // Added Title mapping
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
                NoteId = createdAtom.NoteId,
                Title = createdAtom.Title, // Added Title mapping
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

        public async Task<UpdateAtomResponse> UpdateAtomAsync(UpdateAtomRequest request)
        {
            // First, get the existing atom
            var existingAtom = await _atomRepository.GetByIdAsync(request.AtomId);
            
            if (existingAtom == null)
                return null;

            // Update only the provided fields
            if (!string.IsNullOrEmpty(request.Title))
                existingAtom.Title = request.Title;

            if (!string.IsNullOrEmpty(request.Content))
                existingAtom.Content = request.Content;

            if (!string.IsNullOrEmpty(request.Type))
                existingAtom.Type = request.Type;

            if (request.NoteId != null) // Allow setting to null or empty to remove association
                existingAtom.NoteId = request.NoteId;

            if (request.ImportanceScore.HasValue)
                existingAtom.ImportanceScore = request.ImportanceScore.Value;

            if (request.DifficultyScore.HasValue)
                existingAtom.DifficultyScore = request.DifficultyScore.Value;

            if (request.Tags != null)
                existingAtom.Tags = request.Tags.ToHashSet();

            // Always update the UpdatedAt timestamp
            existingAtom.UpdatedAt = DateTime.UtcNow;

            var updatedAtom = await _atomRepository.UpdateAsync(existingAtom);

            var atomResponse = new AtomResponse
            {
                AtomId = updatedAtom.AtomId,
                UserId = updatedAtom.UserId,
                NoteId = updatedAtom.NoteId,
                Title = updatedAtom.Title, // Added Title mapping
                Content = updatedAtom.Content,
                Type = updatedAtom.Type,
                ImportanceScore = updatedAtom.ImportanceScore,
                DifficultyScore = updatedAtom.DifficultyScore,
                CurrentInterval = updatedAtom.CurrentInterval,
                EaseFactor = updatedAtom.EaseFactor,
                ReviewCount = updatedAtom.ReviewCount,
                NextReviewDate = updatedAtom.NextReviewDate,
                LastReviewDate = updatedAtom.LastReviewDate,
                Tags = updatedAtom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = updatedAtom.CreatedAt,
                UpdatedAt = updatedAtom.UpdatedAt
            };

            return new UpdateAtomResponse
            {
                Atom = atomResponse,
                Message = "Atom updated successfully"
            };
        }

        public async Task<DeleteAtomResponse> DeleteAtomAsync(string atomId)
        {
            // First, check if the atom exists
            var existingAtom = await _atomRepository.GetByIdAsync(atomId);
            
            if (existingAtom == null)
            {
                return new DeleteAtomResponse
                {
                    Success = false,
                    Message = "Atom not found"
                };
            }

            // Delete the atom
            var deleteResult = await _atomRepository.DeleteAsync(atomId);

            return new DeleteAtomResponse
            {
                Success = deleteResult,
                Message = deleteResult ? "Atom deleted successfully" : "Failed to delete atom"
            };
        }
    }
}