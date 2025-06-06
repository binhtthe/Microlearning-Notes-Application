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

        /// <summary>
        /// Calculate initial review date for new atoms based on difficulty score
        /// Uses SuperMemo-2 principles for optimal initial spacing
        /// </summary>
        /// <param name="difficultyScore">Difficulty score between 0.1 and 1.0</param>
        /// <returns>Calculated initial review date</returns>
        private DateTime CalculateInitialReviewDate(decimal difficultyScore)
        {
            // Convert difficulty score to double for calculations
            var difficulty = (double)difficultyScore;
            
            // Base interval for new atoms (in hours)
            // Easy atoms (low difficulty): 4-8 hours
            // Medium atoms: 2-4 hours  
            // Hard atoms (high difficulty): 1-2 hours
            var baseHours = 1.0 + (7.0 * (1.0 - difficulty));
            
            // Add some randomization to avoid clustering (-10% to +10%)
            var random = new Random();
            var randomFactor = 0.9 + (random.NextDouble() * 0.2); // 0.9 to 1.1
            var finalHours = baseHours * randomFactor;
            
            // Ensure minimum 1 hour, maximum 24 hours for initial review
            finalHours = Math.Max(1.0, Math.Min(24.0, finalHours));
            
            return DateTime.UtcNow.AddHours(finalHours);
        }

        /// <summary>
        /// Update atom's review schedule after a review session
        /// This method should be called after using CalculateIntervalHandler
        /// </summary>
        /// <param name="atomId">The atom to update</param>
        /// <param name="newIntervalDays">New interval from CalculateIntervalHandler</param>
        /// <param name="newEaseFactor">New ease factor from CalculateIntervalHandler</param>
        /// <param name="nextReviewDate">Next review date from CalculateIntervalHandler</param>
        /// <param name="incrementReviewCount">Whether to increment review count</param>
        /// <returns>Updated atom response</returns>
        public async Task<UpdateAtomResponse> UpdateReviewScheduleAsync(
            string atomId, 
            int newIntervalDays, 
            double newEaseFactor, 
            DateTime nextReviewDate,
            bool incrementReviewCount = true)
        {
            // Get the existing atom
            var existingAtom = await _atomRepository.GetByIdAsync(atomId);
            
            if (existingAtom == null)
                return null;

            // Update review-related fields
            existingAtom.CurrentInterval = newIntervalDays;
            existingAtom.EaseFactor = (decimal)newEaseFactor;
            existingAtom.NextReviewDate = nextReviewDate.ToString("o");
            existingAtom.LastReviewDate = DateTime.UtcNow.ToString("o");
            
            if (incrementReviewCount)
            {
                existingAtom.ReviewCount += 1;
            }

            // Update the UpdatedAt timestamp since review data changed
            existingAtom.UpdatedAt = DateTime.UtcNow;

            var updatedAtom = await _atomRepository.UpdateAsync(existingAtom);

            var atomResponse = new AtomResponse
            {
                AtomId = updatedAtom.AtomId,
                UserId = updatedAtom.UserId,
                NoteId = updatedAtom.NoteId,
                Title = updatedAtom.Title,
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
                Message = "Atom review schedule updated successfully"
            };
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
            // Calculate initial NextReviewDate using SuperMemo algorithm for new atoms
            var initialReviewDate = CalculateInitialReviewDate(request.DifficultyScore ?? 0.5m);
            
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
                NextReviewDate = initialReviewDate.ToString("o"), // Calculated based on difficulty
                Tags = request.Tags?.ToHashSet() ?? new HashSet<string>(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = null // Should be null for newly created atoms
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

            bool hasChanges = false;

            // Update only the provided fields and track if any changes were made
            if (!string.IsNullOrEmpty(request.Title) && request.Title != existingAtom.Title)
            {
                existingAtom.Title = request.Title;
                hasChanges = true;
            }

            if (!string.IsNullOrEmpty(request.Content) && request.Content != existingAtom.Content)
            {
                existingAtom.Content = request.Content;
                hasChanges = true;
            }

            if (!string.IsNullOrEmpty(request.Type) && request.Type != existingAtom.Type)
            {
                existingAtom.Type = request.Type;
                hasChanges = true;
            }

            if (request.NoteId != null && request.NoteId != existingAtom.NoteId) // Allow setting to null or empty to remove association
            {
                existingAtom.NoteId = request.NoteId;
                hasChanges = true;
            }

            if (request.ImportanceScore.HasValue && request.ImportanceScore.Value != existingAtom.ImportanceScore)
            {
                existingAtom.ImportanceScore = request.ImportanceScore.Value;
                hasChanges = true;
            }

            if (request.DifficultyScore.HasValue && request.DifficultyScore.Value != existingAtom.DifficultyScore)
            {
                existingAtom.DifficultyScore = request.DifficultyScore.Value;
                hasChanges = true;
            }

            if (request.Tags != null && !request.Tags.ToHashSet().SetEquals(existingAtom.Tags ?? new HashSet<string>()))
            {
                existingAtom.Tags = request.Tags.ToHashSet();
                hasChanges = true;
            }

            // Only update the UpdatedAt timestamp if there were actual changes
            if (hasChanges)
            {
                existingAtom.UpdatedAt = DateTime.UtcNow;
            }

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