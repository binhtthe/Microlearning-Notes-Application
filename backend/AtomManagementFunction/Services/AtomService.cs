using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Services.Unified;
using Amazon.Lambda.Core;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;
using NoteManagementFunction.Services;

namespace AtomManagementFunction.Services
{
    public class AtomService
    {
        private readonly IAtomRepository _atomRepository;
        private readonly INoteRepository _noteRepository;
        private readonly IThreeLevelSuperMemoService _threeLevelSuperMemoService;
        private readonly IUnifiedSessionCleanupService _sessionCleanupService;
        private readonly LuceneSearchService _luceneSearchService = new LuceneSearchService(
            Environment.GetEnvironmentVariable("LUCENE_INDEX_PATH") ?? "/tmp/lucene-index",
            "micronotes-atom-index",
            "atom-index"
        );

        public AtomService(
            IAtomRepository atomRepository,
            INoteRepository noteRepository = null,
            IThreeLevelSuperMemoService threeLevelSuperMemoService = null,
            IUnifiedSessionCleanupService sessionCleanupService = null)
        {
            _atomRepository = atomRepository;
            _noteRepository = noteRepository;
            _threeLevelSuperMemoService = threeLevelSuperMemoService ?? new ThreeLevelSuperMemoService();
            _sessionCleanupService = sessionCleanupService;
        }

        /// <summary>
        /// Calculate initial review date for new atoms using SuperMemo-2 algorithm
        /// Simulates a neutral initial review to get proper SuperMemo spacing
        /// </summary>
        /// <param name="atomId">The atom ID</param>
        /// <param name="difficultyScore">Difficulty score on 5-point decimal scale (1.0-5.0)</param>
        /// <returns>Calculated initial review date</returns>
        private async Task<DateTime> CalculateInitialReviewDateAsync(string atomId, decimal difficultyScore)
        {
            // Create a ReviewAtom for the SuperMemo calculation
            var reviewAtom = new ReviewAtom
            {
                AtomId = atomId,
                UserId = "temp-user", // Temporary value for calculation
                Content = "temp-content", // Temporary value for calculation
                DifficultyScore = difficultyScore,
                CreatedAt = DateTime.UtcNow.ToString("o"), // Temporary value
                UpdatedAt = DateTime.UtcNow.ToString("o"), // Temporary value
                NoteId = "temp-note", // Temporary value for calculation
            };

            // Use a neutral performance rating for initial calculation
            // 0.7 represents "good" performance - not too easy, not too hard
            var neutralSuccessRating = 0.7;
            var neutralResponseTime = 3000; // 3 seconds - reasonable response time

            // Create a simple lambda context for logging
            var context = new SimpleLambdaContext();

            try
            {
                var result = await _threeLevelSuperMemoService.CalculateNextReviewIntervalAsync(
                    reviewAtom,
                    neutralSuccessRating,
                    neutralResponseTime,
                    context
                );

                // Return a default date for backward compatibility
                return DateTime.UtcNow.AddDays(result.NewIntervalDays);
            }
            catch (Exception)
            {
                // Fallback to a simple 1-day interval if SuperMemo calculation fails
                return DateTime.UtcNow.AddDays(1);
            }
        }

        /// <summary>
        /// Simple lambda context implementation for SuperMemo service calls
        /// </summary>
        private class SimpleLambdaContext : ILambdaContext
        {
            public string AwsRequestId => Guid.NewGuid().ToString();
            public IClientContext ClientContext => null;
            public string FunctionName => "AtomService";
            public string FunctionVersion => "1.0";
            public ICognitoIdentity Identity => null;
            public string InvokedFunctionArn => "";
            public ILambdaLogger Logger => new SimpleLambdaLogger();
            public string LogGroupName => "";
            public string LogStreamName => "";
            public int MemoryLimitInMB => 128;
            public TimeSpan RemainingTime => TimeSpan.FromMinutes(1);
        }

        /// <summary>
        /// Simple lambda logger implementation
        /// </summary>
        private class SimpleLambdaLogger : ILambdaLogger
        {
            public void Log(string message) => Console.WriteLine(message);
            public void LogLine(string message) => Console.WriteLine(message);
        }



        public async Task<GetAllAtomsResponse> GetAllAtomsAsync()
        {
            var atoms = await _atomRepository.GetAllAsync();

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ParentAtomId = atom.ParentAtomId,
                ChildAtomIds = atom.ChildAtomIds ?? new List<string>(),
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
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
            {
                return null;
            }

            return new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title, // Added missing Title field
                Content = atom.Content,
                Type = atom.Type,
                ParentAtomId = atom.ParentAtomId,
                ChildAtomIds = atom.ChildAtomIds ?? new List<string>(),
                PositionX = atom.PositionX,
                PositionY = atom.PositionY,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
            };
        }

        public async Task<GetAllAtomsResponse> GetAtomsByUserIdAsync(string userId, string tag = null)
        {
            var atoms = await _atomRepository.GetByUserIdAsync(userId);

            // Filter out archived atoms (only return active atoms)
            atoms = atoms.Where(a => !a.IsArchived).ToList();

            if (!string.IsNullOrEmpty(tag))
            {
                atoms = atoms.Where(a => a.Tags != null && a.Tags.Contains(tag)).ToList();
            }

            // Create a dictionary to cache note titles
            var noteTitleCache = new Dictionary<string, string>();

            // Get unique note IDs
            var noteIds = atoms.Where(a => !string.IsNullOrEmpty(a.NoteId))
                              .Select(a => a.NoteId)
                              .Distinct()
                              .ToList();

            // Fetch note titles if we have a note repository
            if (_noteRepository != null && noteIds.Any())
            {
                foreach (var noteId in noteIds)
                {
                    try
                    {
                        var note = await _noteRepository.GetByIdAsync(noteId);
                        if (note != null)
                        {
                            noteTitleCache[noteId] = note.Title ?? "Untitled Note";
                        }
                        else
                        {
                            noteTitleCache[noteId] = "No Source Note";
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"Error fetching note {noteId}: {ex.Message}");
                        noteTitleCache[noteId] = "No Source Note";
                    }
                }
            }

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                NoteTitle = !string.IsNullOrEmpty(atom.NoteId) && noteTitleCache.ContainsKey(atom.NoteId)
                    ? noteTitleCache[atom.NoteId]
                    : "No Source Note",
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ParentAtomId = atom.ParentAtomId,
                ChildAtomIds = atom.ChildAtomIds ?? new List<string>(),
                PositionX = atom.PositionX,
                PositionY = atom.PositionY,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
            }).ToList();

            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }

        public async Task<GetAllAtomsResponse> GetArchivedAtomsByUserIdAsync(string userId, string tag = null)
        {
            var atoms = await _atomRepository.GetByUserIdAsync(userId);

            // Filter to only return archived atoms
            atoms = atoms.Where(a => a.IsArchived).ToList();

            if (!string.IsNullOrEmpty(tag))
            {
                atoms = atoms.Where(a => a.Tags != null && a.Tags.Contains(tag)).ToList();
            }

            // Create a dictionary to cache note titles
            var noteTitleCache = new Dictionary<string, string>();

            // Get unique note IDs
            var noteIds = atoms.Where(a => !string.IsNullOrEmpty(a.NoteId))
                              .Select(a => a.NoteId)
                              .Distinct()
                              .ToList();

            // Fetch note titles in batch
            foreach (var noteId in noteIds)
            {
                try
                {
                    var note = await _noteRepository.GetByIdAsync(noteId);
                    if (note != null)
                    {
                        noteTitleCache[noteId] = note.Title;
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[WARNING] Failed to fetch note title for noteId {noteId}: {ex.Message}");
                    noteTitleCache[noteId] = "Unknown Note";
                }
            }

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                NoteTitle = !string.IsNullOrEmpty(atom.NoteId) && noteTitleCache.ContainsKey(atom.NoteId)
                    ? noteTitleCache[atom.NoteId]
                    : "No Source Note",
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ParentAtomId = atom.ParentAtomId,
                ChildAtomIds = atom.ChildAtomIds ?? new List<string>(),
                PositionX = atom.PositionX,
                PositionY = atom.PositionY,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
            }).ToList();

            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }

        public async Task<GetAllAtomsResponse> GetAtomsByNoteIdAsync(string noteId, bool includeDeleted = false)
        {
            var atoms = await _atomRepository.GetByNoteIdAsync(noteId, includeDeleted);

            // Thêm log để kiểm tra giá trị IsDeleted
            foreach (var atom in atoms)
            {
                Console.WriteLine($"[DEBUG] AtomId: {atom.AtomId}, IsDeleted: {atom.IsDeleted}");
            }

            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ParentAtomId = atom.ParentAtomId,
                ChildAtomIds = atom.ChildAtomIds ?? new List<string>(),
                PositionX = atom.PositionX,
                PositionY = atom.PositionY,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived,
                IsDeleted = atom.IsDeleted,
                DeletedAt = atom.DeletedAt
            }).ToList();

            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }

        public async Task<CreateAtomResponse> CreateAtomAsync(CreateAtomRequest request)
        {
            // Log the incoming request
            Console.WriteLine($"AtomService.CreateAtomAsync: Received request - UserId: {request.UserId}, NoteId: {request.NoteId}");

            // Generate atom ID first so we can use it in the calculation
            var atomId = Guid.NewGuid().ToString();

            // Calculate initial NextReviewDate using SuperMemo algorithm for new atoms
            var initialReviewDate = await CalculateInitialReviewDateAsync(atomId, request.DifficultyScore ?? 3.0m);

            // Tính toán vị trí thông minh nếu không được cung cấp
            var (finalPositionX, finalPositionY) = await CalculateSmartPositionAsync(request);

            var atom = new Atom
            {
                AtomId = atomId,
                UserId = request.UserId,
                NoteId = request.NoteId,
                ParentAtomId = request.ParentAtomId,
                PositionX = finalPositionX,
                PositionY = finalPositionY,
                Title = request.Title ?? string.Empty,
                Content = request.Content,
                Type = request.Type ?? "concept",
                ImportanceScore = request.ImportanceScore ?? 3.0m,
                DifficultyScore = request.DifficultyScore ?? 3.0m,
                Tags = request.Tags?.ToHashSet() ?? new HashSet<string>(),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = null
            };

            Console.WriteLine($"AtomService.CreateAtomAsync: Created atom object - AtomId: {atom.AtomId}, NoteId: {atom.NoteId}");

            var createdAtom = await _atomRepository.CreateAsync(atom);
            if (!string.IsNullOrEmpty(createdAtom.ParentAtomId))
            {
                var parentAtom = await _atomRepository.GetByIdAsync(createdAtom.ParentAtomId);
                if (parentAtom != null)
                {
                    if (parentAtom.ChildAtomIds == null)
                        parentAtom.ChildAtomIds = new List<string>();

                    if (!parentAtom.ChildAtomIds.Contains(createdAtom.AtomId))
                    {
                        parentAtom.ChildAtomIds.Add(createdAtom.AtomId);
                        parentAtom.UpdatedAt = DateTime.UtcNow;
                        await _atomRepository.UpdateAsync(parentAtom);
                    }
                }
            }

            Console.WriteLine($"AtomService.CreateAtomAsync: Atom created in repository - AtomId: {createdAtom.AtomId}, NoteId: {createdAtom.NoteId}");

            // Index vào Lucene
            try {
                await _luceneSearchService.IndexAtomAsync(createdAtom);
                Console.WriteLine($"[DEBUG] Indexed atom {createdAtom.AtomId} vào Lucene");
            } catch (Exception ex) {
                Console.WriteLine($"[ERROR] IndexAtomAsync failed: {ex.Message}");
            }

            var atomResponse = new AtomResponse
            {
                AtomId = createdAtom.AtomId,
                UserId = createdAtom.UserId,
                NoteId = createdAtom.NoteId,
                ParentAtomId = createdAtom.ParentAtomId,
                PositionX = createdAtom.PositionX,
                PositionY = createdAtom.PositionY,
                Title = createdAtom.Title,
                Content = createdAtom.Content,
                Type = createdAtom.Type,
                ImportanceScore = createdAtom.ImportanceScore,
                DifficultyScore = createdAtom.DifficultyScore,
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
            var originalParentId = existingAtom.ParentAtomId;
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

            if (!string.IsNullOrEmpty(request.Description) && request.Description != existingAtom.Description)
            {
                existingAtom.Description = request.Description;
                hasChanges = true;
            }

            if (!string.IsNullOrEmpty(request.ParentAtomId) && request.ParentAtomId != existingAtom.ParentAtomId)
            {
                existingAtom.ParentAtomId = request.ParentAtomId;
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

            if (originalParentId != updatedAtom.ParentAtomId)
            {
                // Gỡ khỏi node cha cũ
                if (!string.IsNullOrEmpty(originalParentId))
                {
                    var oldParent = await _atomRepository.GetByIdAsync(originalParentId);
                    if (oldParent?.ChildAtomIds?.Contains(updatedAtom.AtomId) == true)
                    {
                        oldParent.ChildAtomIds.Remove(updatedAtom.AtomId);
                        oldParent.UpdatedAt = DateTime.UtcNow;
                        await _atomRepository.UpdateAsync(oldParent);
                    }
                }

                // Thêm vào node cha mới
                if (!string.IsNullOrEmpty(updatedAtom.ParentAtomId))
                {
                    var newParent = await _atomRepository.GetByIdAsync(updatedAtom.ParentAtomId);
                    if (newParent != null)
                    {
                        newParent.ChildAtomIds ??= new List<string>();
                        if (!newParent.ChildAtomIds.Contains(updatedAtom.AtomId))
                        {
                            newParent.ChildAtomIds.Add(updatedAtom.AtomId);
                            newParent.UpdatedAt = DateTime.UtcNow;
                            await _atomRepository.UpdateAsync(newParent);
                        }
                    }
                }
            }

            // Index vào Lucene
            try {
                await _luceneSearchService.IndexAtomAsync(updatedAtom);
                Console.WriteLine($"[DEBUG] Indexed atom {updatedAtom.AtomId} vào Lucene (update)");
            } catch (Exception ex) {
                Console.WriteLine($"[ERROR] IndexAtomAsync (update) failed: {ex.Message}");
            }

            var atomResponse = new AtomResponse
            {
                AtomId = updatedAtom.AtomId,
                UserId = updatedAtom.UserId,
                NoteId = updatedAtom.NoteId,
                Title = updatedAtom.Title,
                Description = updatedAtom.Description,
                ParentAtomId = updatedAtom.ParentAtomId,
                Content = updatedAtom.Content,
                Type = updatedAtom.Type,
                ImportanceScore = updatedAtom.ImportanceScore,
                DifficultyScore = updatedAtom.DifficultyScore,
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
            var existingAtom = await _atomRepository.GetByIdAsync(atomId);

            if (existingAtom == null)
            {
                return new DeleteAtomResponse
                {
                    Success = false,
                    Message = "Atom not found"
                };
            }

            // 1. Đệ quy xoá toàn bộ node con nếu có
            if (existingAtom.ChildAtomIds != null && existingAtom.ChildAtomIds.Count > 0)
            {
                foreach (var childId in existingAtom.ChildAtomIds.ToList())
                {
                    var childDeleteResult = await DeleteAtomAsync(childId);
                    if (!childDeleteResult.Success)
                    {
                        Console.WriteLine($"Failed to delete child AtomId: {childId}");
                    }
                }
            }

            // 2. Cập nhật lại node cha nếu có
            if (!string.IsNullOrEmpty(existingAtom.ParentAtomId))
            {
                var parentAtom = await _atomRepository.GetByIdAsync(existingAtom.ParentAtomId);
                if (parentAtom != null && parentAtom.ChildAtomIds != null)
                {
                    parentAtom.ChildAtomIds.Remove(atomId);
                    parentAtom.UpdatedAt = DateTime.UtcNow;
                    await _atomRepository.UpdateAsync(parentAtom);
                }
            }

            // 3. Comprehensive lifecycle cleanup (if session cleanup service is available)
            if (_sessionCleanupService != null)
            {
                try
                {
                    var context = new SimpleLambdaContext();
                    var lifecycleResult = await _sessionCleanupService.SoftDeleteAtomAsync(
                        atomId,
                        existingAtom.UserId,
                        true, // Preserve review data for potential restoration
                        context);

                    Console.WriteLine($"Soft delete lifecycle completed for atom {atomId}: {lifecycleResult.Message}");
                    if (!lifecycleResult.Success)
                    {
                        Console.WriteLine($"Warning: Lifecycle cleanup had issues: {string.Join(", ", lifecycleResult.Errors)}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Warning: Failed to perform lifecycle cleanup for atom {atomId}: {ex.Message}");
                    // Continue with deletion even if lifecycle cleanup fails
                }
            }

            // 4. Xoá node hiện tại
            var deleteResult = await _atomRepository.DeleteAsync(atomId);

            return new DeleteAtomResponse
            {
                Success = deleteResult,
                Message = deleteResult ? "Atom deleted successfully" : "Failed to delete atom"
            };
        }

        public async Task<UpdateAtomResponse> UpdateParentAsync(string atomId, string? newParentId)
        {
            Console.WriteLine($"[UpdateParent] 🔄 Bắt đầu cập nhật parent cho AtomId: {atomId}");

            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null)
            {
                Console.WriteLine($"[UpdateParent] ❌ AtomId {atomId} không tồn tại");
                return null;
            }

            var oldParentId = atom.ParentAtomId;
            Console.WriteLine($"[UpdateParent] 📍 Parent cũ: {oldParentId ?? "null"}, Parent mới: {newParentId ?? "null"}");

            if (oldParentId == newParentId)
            {
                Console.WriteLine($"[UpdateParent] ⚠️ Không có thay đổi nào về parent, bỏ qua cập nhật.");
                return new UpdateAtomResponse
                {
                    Atom = new AtomResponse { AtomId = atomId, ParentAtomId = newParentId },
                    Message = "No change in parent"
                };
            }

            // Cập nhật parentAtomId mới
            atom.ParentAtomId = newParentId;
            atom.UpdatedAt = DateTime.UtcNow;
            await _atomRepository.UpdateAsync(atom);
            Console.WriteLine($"[UpdateParent] ✅ Đã cập nhật parent mới cho Atom {atomId}");

            // Gỡ khỏi parent cũ nếu có
            if (!string.IsNullOrEmpty(oldParentId))
            {
                var oldParent = await _atomRepository.GetByIdAsync(oldParentId);
                if (oldParent?.ChildAtomIds?.Contains(atomId) == true)
                {
                    oldParent.ChildAtomIds.Remove(atomId);
                    oldParent.UpdatedAt = DateTime.UtcNow;
                    await _atomRepository.UpdateAsync(oldParent);
                    Console.WriteLine($"[UpdateParent] ➖ Đã gỡ Atom {atomId} khỏi ChildAtomIds của parent cũ {oldParentId}");
                }
                else
                {
                    Console.WriteLine($"[UpdateParent] ⚠️ Không tìm thấy AtomId trong ChildAtomIds của parent cũ hoặc parent không tồn tại.");
                }
            }

            // Thêm vào parent mới nếu có
            if (!string.IsNullOrEmpty(newParentId))
            {
                var newParent = await _atomRepository.GetByIdAsync(newParentId);
                if (newParent != null)
                {
                    newParent.ChildAtomIds ??= new List<string>();
                    if (!newParent.ChildAtomIds.Contains(atomId))
                    {
                        newParent.ChildAtomIds.Add(atomId);
                        newParent.UpdatedAt = DateTime.UtcNow;
                        await _atomRepository.UpdateAsync(newParent);
                        Console.WriteLine($"[UpdateParent] ➕ Đã thêm Atom {atomId} vào ChildAtomIds của parent mới {newParentId}");
                    }
                    else
                    {
                        Console.WriteLine($"[UpdateParent] ⚠️ Atom {atomId} đã tồn tại trong ChildAtomIds của parent mới.");
                    }
                }
                else
                {
                    Console.WriteLine($"[UpdateParent] ❌ Không tìm thấy parent mới với AtomId: {newParentId}");
                }
            }

            Console.WriteLine($"[UpdateParent] ✅ Cập nhật parent hoàn tất cho Atom {atomId}");

            return new UpdateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = atom.AtomId,
                    ParentAtomId = newParentId
                },
                Message = "Parent updated successfully"
            };
        }

        public async Task<bool> UpdateAtomPositionAsync(string atomId, float? x, float? y)
        {
            Console.WriteLine($"[DEBUG] Called UpdateAtomPositionAsync with atomId={atomId}, x={x}, y={y}");
            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null || string.IsNullOrEmpty(atom.AtomId))
            {
                Console.WriteLine($"[ERROR] atom is null or missing AtomId: atom={atom}, atomId={atom?.AtomId}");
                return false;
            }
            //atom.PositionX = x;
            //atom.PositionY = y;
            //atom.UpdatedAt = DateTime.UtcNow;

            Console.WriteLine($"[DEBUG] UpdatePositionFieldsAsync: atomId={atomId}, x={x}, y={y}");
            await _atomRepository.UpdatePositionFieldsAsync(atomId, x, y, DateTime.UtcNow);
            return true;
        }

        public async Task<BatchArchiveAtomsResponse> BatchArchiveAtomsAsync(List<string> atomIds, bool archive)
        {
            var results = new List<AtomResponse>();
            var errors = new List<string>();
            //Log Test
            Console.WriteLine($"[DEBUG] BatchArchiveAtomsAsync called with {atomIds.Count} atomIds: {string.Join(", ", atomIds)}");
            Console.WriteLine($"[DEBUG] Archive operation: {(archive ? "ARCHIVE" : "UNARCHIVE")}");
            
            foreach (var atomId in atomIds)
            {
                try
                {
                    //Log Test
                    Console.WriteLine($"[DEBUG] Processing atom {atomIds.IndexOf(atomId) + 1}/{atomIds.Count}: {atomId}");
                    Console.WriteLine($"[DEBUG] Attempting to fetch Atom with ID: '{atomId}' (length: {atomId?.Length})");
                    
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom == null)
                    {
                        //Log Test
                        Console.WriteLine($"[ERROR] Atom not found for ID: '{atomId}'");
                        Console.WriteLine($"[ERROR] AtomId details - Length: {atomId?.Length}, IsNullOrEmpty: {string.IsNullOrEmpty(atomId)}");
                        errors.Add($"Atom not found: {atomId}");
                        continue;
                    }

                    Console.WriteLine($"[DEBUG] Found atom: ID='{atom.AtomId}', Current IsArchived={atom.IsArchived}, Target IsArchived={archive}");
                    
                    // Only update if the archive status is actually changing
                    if (atom.IsArchived != archive)
                    {
                        atom.IsArchived = archive;
                        atom.UpdatedAt = DateTime.UtcNow;
                        Console.WriteLine($"[DEBUG] Updating atom archive status from {!archive} to {archive}");
                    }
                    else
                    {
                        Console.WriteLine($"[WARNING] Atom {atomId} is already in the target archive state ({archive})");
                    }

                    var updatedAtom = await _atomRepository.UpdateAsync(atom);
                    Console.WriteLine($"[DEBUG] Repository update completed for atom {atomId}, new IsArchived={updatedAtom.IsArchived}");
                    
                    results.Add(new AtomResponse
                    {
                        AtomId = updatedAtom.AtomId,
                        UserId = updatedAtom.UserId,
                        NoteId = updatedAtom.NoteId,
                        Title = updatedAtom.Title,
                        Content = updatedAtom.Content,
                        Type = updatedAtom.Type,
                        ImportanceScore = updatedAtom.ImportanceScore,
                        DifficultyScore = updatedAtom.DifficultyScore,
                        Tags = updatedAtom.Tags?.ToList() ?? new List<string>(),
                        CreatedAt = updatedAtom.CreatedAt,
                        UpdatedAt = updatedAtom.UpdatedAt,
                        IsArchived = updatedAtom.IsArchived
                    });
                    //Log Test
                    Console.WriteLine($"[SUCCESS] Successfully processed Atom ID: {atomId}, Final IsArchived: {updatedAtom.IsArchived}");
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ERROR] Exception processing atom {atomId}: {ex.Message}");
                    Console.WriteLine($"[ERROR] Exception stack trace: {ex.StackTrace}");
                    errors.Add($"Error processing atom {atomId}: {ex.Message}");
                }
            }

            return new BatchArchiveAtomsResponse
            {
                UpdatedAtoms = results,
                Errors = errors,
                Success = errors.Count == 0
            };
        }

        public async Task<BatchDeleteAtomsResponse> BatchDeleteAtomsAsync(List<string> atomIds)
        {
            var results = new List<AtomResponse>();
            var errors = new List<string>();
            
            Console.WriteLine($"[DEBUG] BatchDeleteAtomsAsync called with {atomIds.Count} atomIds: {string.Join(", ", atomIds)}");
            
            foreach (var atomId in atomIds)
            {
                try
                {
                    Console.WriteLine($"[DEBUG] Processing atom {atomIds.IndexOf(atomId) + 1}/{atomIds.Count}: {atomId}");
                    Console.WriteLine($"[DEBUG] Attempting to fetch Atom with ID: '{atomId}' (length: {atomId?.Length})");
                    
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom == null)
                    {
                        Console.WriteLine($"[ERROR] Atom not found for ID: '{atomId}'");
                        Console.WriteLine($"[ERROR] AtomId details - Length: {atomId?.Length}, IsNullOrEmpty: {string.IsNullOrEmpty(atomId)}");
                        errors.Add($"Atom not found: {atomId}");
                        continue;
                    }

                    Console.WriteLine($"[DEBUG] Found atom: ID='{atom.AtomId}', Title='{atom.Title}'");

                    // Individual lifecycle cleanup for this atom
                    if (_sessionCleanupService != null)
                    {
                        try
                        {
                            var context = new SimpleLambdaContext();
                            var lifecycleResult = await _sessionCleanupService.SoftDeleteAtomAsync(
                                atomId,
                                atom.UserId,
                                false, // Don't preserve data for batch delete
                                context);

                            Console.WriteLine($"Batch delete lifecycle completed for atom {atomId}: {lifecycleResult.Message}");
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine($"Warning: Failed to perform lifecycle cleanup for atom {atomId}: {ex.Message}");
                            // Continue with deletion even if lifecycle cleanup fails
                        }
                    }

                    // Delete the atom
                    var deleteResult = await _atomRepository.DeleteAsync(atomId);
                    
                    if (deleteResult)
                    {
                        Console.WriteLine($"[SUCCESS] Successfully deleted Atom ID: {atomId}");
                        results.Add(new AtomResponse
                        {
                            AtomId = atom.AtomId,
                            UserId = atom.UserId,
                            NoteId = atom.NoteId,
                            Title = atom.Title,
                            Content = atom.Content,
                            Type = atom.Type,
                            ImportanceScore = atom.ImportanceScore,
                            DifficultyScore = atom.DifficultyScore,
                            Tags = atom.Tags?.ToList() ?? new List<string>(),
                            CreatedAt = atom.CreatedAt,
                            UpdatedAt = atom.UpdatedAt,
                            IsArchived = atom.IsArchived,
                            IsDeleted = atom.IsDeleted,
                            DeletedAt = atom.DeletedAt
                        });
                    }
                    else
                    {
                        Console.WriteLine($"[ERROR] Failed to delete atom {atomId}");
                        errors.Add($"Failed to delete atom: {atomId}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ERROR] Exception processing atom {atomId}: {ex.Message}");
                    Console.WriteLine($"[ERROR] Exception stack trace: {ex.StackTrace}");
                    errors.Add($"Error processing atom {atomId}: {ex.Message}");
                }
            }

            return new BatchDeleteAtomsResponse
            {
                DeletedAtoms = results,
                Errors = errors,
                Success = errors.Count == 0
            };
        }

        public async Task<GetAtomTagsResponse> GetAtomTagsAsync(string atomId)
        {
            // First, check if the atom exists
            var atom = await _atomRepository.GetByIdAsync(atomId);

            if (atom == null)
            {
                return new GetAtomTagsResponse
                {
                    AtomId = atomId,
                    Tags = new List<string>(),
                    TagCount = 0,
                    Message = "Atom not found"
                };
            }

            var tags = atom.Tags?.ToList() ?? new List<string>();

            return new GetAtomTagsResponse
            {
                AtomId = atom.AtomId,
                Tags = tags,
                TagCount = tags.Count,
                Message = $"Tags retrieved successfully for atom {atomId}"
            };
        }

        // Search Atom - Basic
        public async Task<GetAllAtomsResponse> SearchAtomsBasicAsync(string query, string userId, bool includeArchived, int page, int pageSize)
        {
            var allAtoms = await _atomRepository.GetByUserIdAsync(userId);
            if (!includeArchived)
                allAtoms = allAtoms.Where(a => !a.IsArchived).ToList();
            var q = query.ToLowerInvariant();
            var filtered = allAtoms.Where(a =>
                (a.Title?.ToLowerInvariant().Contains(q) ?? false) ||
                (a.Content?.ToLowerInvariant().Contains(q) ?? false) ||
                (a.Tags?.Any(tag => tag.ToLowerInvariant().Contains(q)) ?? false)
            ).ToList();
            var paged = filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList();

            // Create a dictionary to cache note titles for search results
            var noteTitleCache = new Dictionary<string, string>();

            // Get unique note IDs from search results
            var noteIds = paged.Where(a => !string.IsNullOrEmpty(a.NoteId))
                              .Select(a => a.NoteId)
                              .Distinct()
                              .ToList();

            // Fetch note titles if we have a note repository
            if (_noteRepository != null && noteIds.Any())
            {
                foreach (var noteId in noteIds)
                {
                    try
                    {
                        var note = await _noteRepository.GetByIdAsync(noteId);
                        if (note != null)
                        {
                            noteTitleCache[noteId] = note.Title ?? "Untitled Note";
                        }
                        else
                        {
                            noteTitleCache[noteId] = "No Source Note";
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"Error fetching note {noteId} in search: {ex.Message}");
                        noteTitleCache[noteId] = "No Source Note";
                    }
                }
            }

            var atomResponses = paged.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                NoteTitle = !string.IsNullOrEmpty(atom.NoteId) && noteTitleCache.ContainsKey(atom.NoteId)
                    ? noteTitleCache[atom.NoteId]
                    : "No Source Note",
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
            }).ToList();
            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = filtered.Count
            };
        }

        // Search Atom - Fulltext
        public async Task<GetAllAtomsResponse> SearchAtomsFulltextAsync(string query, string userId, bool includeArchived, int page, int pageSize, LuceneSearchService luceneSearchService)
        {
            var atoms = await luceneSearchService.SearchAtomsAsync(query, userId, includeArchived, page, pageSize, "fulltext");
            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
            }).ToList();
            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }

        // Search Atom - Phonetic
        public async Task<GetAllAtomsResponse> SearchAtomsPhoneticAsync(string query, string userId, bool includeArchived, int page, int pageSize, LuceneSearchService luceneSearchService)
        {
            var atoms = await luceneSearchService.SearchAtomsAsync(query, userId, includeArchived, page, pageSize, "phonetic");
            var atomResponses = atoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                IsArchived = atom.IsArchived
            }).ToList();
            return new GetAllAtomsResponse
            {
                Atoms = atomResponses,
                TotalCount = atomResponses.Count
            };
        }

        // Soft delete - move atom to trash
        public async Task<bool> SoftDeleteAtomAsync(string atomId)
        {
            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null) return false;

            // 1. Update atom record
            atom.IsDeleted = true;
            atom.DeletedAt = DateTime.UtcNow;
            atom.UpdatedAt = DateTime.UtcNow;
            var updatedAtom = await _atomRepository.UpdateAsync(atom);

            if (updatedAtom == null) return false;

            // 2. Comprehensive lifecycle cleanup (if session cleanup service is available)
            if (_sessionCleanupService != null)
            {
                try
                {
                    var context = new SimpleLambdaContext();
                    var lifecycleResult = await _sessionCleanupService.SoftDeleteAtomAsync(
                        atomId,
                        atom.UserId,
                        true, // Preserve review data for potential restoration
                        context);

                    Console.WriteLine($"Soft delete lifecycle completed for atom {atomId}: {lifecycleResult.Message}");
                    if (!lifecycleResult.Success)
                    {
                        Console.WriteLine($"Warning: Lifecycle cleanup had issues: {string.Join(", ", lifecycleResult.Errors)}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Warning: Failed to perform lifecycle cleanup for atom {atomId}: {ex.Message}");
                    // Continue - atom is still soft deleted even if review cleanup fails
                }
            }

            // Nếu có search index thì xóa khỏi index ở đây
            return true;
        }

        // Restore atom from trash
        public async Task<bool> RestoreAtomAsync(string atomId)
        {
            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null || !atom.IsDeleted) return false;

            // 1. Restore the atom in the repository
            atom.IsDeleted = false;
            atom.DeletedAt = null;
            atom.UpdatedAt = DateTime.UtcNow;
            var updatedAtom = await _atomRepository.UpdateAsync(atom);

            if (updatedAtom == null) return false;

            // 2. Restore review data (if session cleanup service is available)
            if (_sessionCleanupService != null)
            {
                try
                {
                    var context = new SimpleLambdaContext();
                    var lifecycleResult = await _sessionCleanupService.RestoreAtomAsync(
                        atomId,
                        atom.UserId,
                        context);

                    Console.WriteLine($"Restore lifecycle completed for atom {atomId}: {lifecycleResult.Message}");

                    if (!lifecycleResult.Success)
                    {
                        Console.WriteLine($"Warning: Review data restoration had issues: {string.Join(", ", lifecycleResult.Errors)}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Warning: Failed to restore review data for atom {atomId}: {ex.Message}");
                    // Continue - atom is still restored even if review data restoration fails
                }
            }

            // Nếu có search index thì thêm lại vào index ở đây
            return true;
        }

        // Get atoms in trash by user
        public async Task<List<AtomResponse>> GetTrashAtomsAsync(string userId)
        {
            var atoms = await _atomRepository.GetAllByUserIdAsync(userId); // Sử dụng hàm mới, không filter IsDeleted ở repo
            var trashAtoms = atoms.Where(a => a.IsDeleted).ToList();
            return trashAtoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt,
                IsArchived = atom.IsArchived,
                IsDeleted = atom.IsDeleted,
                DeletedAt = atom.DeletedAt
            }).ToList();
        }

        // Get atoms in trash by note ID - for pre-deletion analysis
        public async Task<List<AtomResponse>> GetTrashedAtomsByNoteIdAsync(string noteId)
        {
            var atoms = await _atomRepository.GetByNoteIdAsync(noteId, includeDeleted: true);
            var trashAtoms = atoms.Where(a => a.IsDeleted).ToList();

            Console.WriteLine($"[DEBUG] GetTrashedAtomsByNoteIdAsync - Found {atoms.Count} total atoms for note {noteId}");
            Console.WriteLine($"[DEBUG] GetTrashedAtomsByNoteIdAsync - Found {trashAtoms.Count} trashed atoms for note {noteId}");

            foreach (var atom in trashAtoms)
            {
                Console.WriteLine($"[DEBUG] GetTrashedAtomsByNoteIdAsync - Trashed atom: {atom.AtomId}, Title='{atom.Title}', IsDeleted={atom.IsDeleted}");
            }

            return trashAtoms.Select(atom => new AtomResponse
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                NoteId = atom.NoteId,
                Title = atom.Title,
                Content = atom.Content,
                Type = atom.Type,
                ImportanceScore = atom.ImportanceScore,
                DifficultyScore = atom.DifficultyScore,
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                CreatedAt = atom.CreatedAt,
                UpdatedAt = atom.UpdatedAt,
                IsArchived = atom.IsArchived,
                IsDeleted = atom.IsDeleted,
                DeletedAt = atom.DeletedAt
            }).ToList();
        }

        // Empty trash - permanently delete all atoms in trash for a user
        public async Task<bool> EmptyTrashAsync(string userId)
        {
            var atoms = await _atomRepository.GetByUserIdAsync(userId);
            var trashAtoms = atoms.Where(a => a.IsDeleted).ToList();

            if (trashAtoms.Count == 0)
            {
                Console.WriteLine($"No atoms in trash for user {userId}");
                return true;
            }

            // Use optimized batch hard delete if session cleanup service is available
            if (_sessionCleanupService != null)
            {
                try
                {
                    var context = new SimpleLambdaContext();
                    var atomIds = trashAtoms.Select(a => a.AtomId).ToList();

                    var batchResult = await _sessionCleanupService.BatchHardDeleteOptimizedAsync(
                        atomIds,
                        userId,
                        context);

                    Console.WriteLine($"Batch hard delete lifecycle completed for {atomIds.Count} atoms. Success: {batchResult.SuccessfulOperations}, Failed: {batchResult.FailedOperations}");

                    if (batchResult.FailedOperations > 0)
                    {
                        Console.WriteLine($"Warning: Some lifecycle cleanups failed: {string.Join(", ", batchResult.BatchErrors)}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Warning: Failed to perform batch lifecycle cleanup: {ex.Message}");
                    // Continue with individual deletion
                }
            }

            // Delete atoms from repository
            foreach (var atom in trashAtoms)
            {
                await _atomRepository.DeleteAsync(atom.AtomId);
                // Nếu có search index thì xóa khỏi index ở đây
            }

            return true;
        }

        // Permanently delete a specific atom from trash
        public async Task<bool> PermanentlyDeleteAtomAsync(string atomId)
        {
            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null || !atom.IsDeleted) return false;

            // Comprehensive hard delete lifecycle cleanup (if session cleanup service is available)
            if (_sessionCleanupService != null)
            {
                try
                {
                    var context = new SimpleLambdaContext();
                    var lifecycleResult = await _sessionCleanupService.HardDeleteAtomAsync(
                        atomId,
                        atom.UserId,
                        context);

                    Console.WriteLine($"Hard delete lifecycle completed for atom {atomId}: {lifecycleResult.Message}");
                    if (!lifecycleResult.Success)
                    {
                        Console.WriteLine($"Warning: Lifecycle cleanup had issues: {string.Join(", ", lifecycleResult.Errors)}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Warning: Failed to perform lifecycle cleanup for atom {atomId}: {ex.Message}");
                    // Continue with deletion even if lifecycle cleanup fails
                }
            }

            var result = await _atomRepository.DeleteAsync(atomId);
            // Nếu có search index thì xóa khỏi index ở đây
            return result;
        }

        // Batch permanently delete multiple atoms from trash
        public async Task<BatchPermanentDeleteResult> BatchPermanentlyDeleteAtomsAsync(List<string> atomIds, string userId)
        {
            var result = new BatchPermanentDeleteResult();

            Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Processing {atomIds.Count} atoms for user {userId}");

            foreach (var atomId in atomIds)
            {
                try
                {
                    // Verify atom exists and belongs to user
                    Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Looking up atom {atomId}");
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom == null)
                    {
                        result.Errors.Add($"Atom {atomId} not found");
                        Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Atom {atomId} not found in database");
                        continue;
                    }

                    Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Found atom {atomId}: UserId={atom.UserId}, IsDeleted={atom.IsDeleted}, Title='{atom.Title}'");

                    if (atom.UserId != userId)
                    {
                        result.Errors.Add($"Atom {atomId} does not belong to user {userId}");
                        Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Atom {atomId} does not belong to user {userId}");
                        continue;
                    }

                    if (!atom.IsDeleted)
                    {
                        result.Errors.Add($"Atom {atomId} is not in trash");
                        Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Atom {atomId} is not in trash");
                        continue;
                    }

                    // Permanently delete the atom using the same logic as single deletion
                    var deleted = await PermanentlyDeleteAtomAsync(atomId);
                    if (deleted)
                    {
                        result.DeletedCount++;
                        Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Successfully deleted atom {atomId}");
                    }
                    else
                    {
                        result.Errors.Add($"Failed to delete atom {atomId}");
                        Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Failed to delete atom {atomId}");
                    }
                }
                catch (Exception ex)
                {
                    result.Errors.Add($"Error deleting atom {atomId}: {ex.Message}");
                    Console.WriteLine($"[ERROR] BatchPermanentlyDeleteAtomsAsync - Error deleting atom {atomId}: {ex.Message}");
                }
            }

            result.Success = result.Errors.Count == 0;
            Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsAsync - Completed: {result.DeletedCount} deleted, {result.Errors.Count} errors");

            return result;
        }

        /// <summary>
        /// Restore an atom from trash and recover its review data (detailed version)
        /// </summary>
        /// <param name="atomId">The atom ID to restore</param>
        /// <returns>Response indicating success or failure with detailed information</returns>
        public async Task<RestoreAtomResponse> RestoreAtomWithDetailsAsync(string atomId)
        {
            var existingAtom = await _atomRepository.GetByIdAsync(atomId);

            if (existingAtom == null)
            {
                return new RestoreAtomResponse
                {
                    Success = false,
                    Message = "Atom not found"
                };
            }

            if (!existingAtom.IsDeleted)
            {
                return new RestoreAtomResponse
                {
                    Success = false,
                    Message = "Atom is not in trash"
                };
            }

            try
            {
                // Use the enhanced RestoreAtomAsync method
                var restored = await RestoreAtomAsync(atomId);

                if (!restored)
                {
                    return new RestoreAtomResponse
                    {
                        Success = false,
                        Message = "Failed to restore atom"
                    };
                }

                // Get detailed information if session cleanup service is available
                if (_sessionCleanupService != null)
                {
                    try
                    {
                        var context = new SimpleLambdaContext();
                        var validationResult = await _sessionCleanupService.ValidateRestoredDataAsync(
                            atomId,
                            existingAtom.UserId,
                            context);

                        return new RestoreAtomResponse
                        {
                            Success = true,
                            Message = "Atom restored successfully with review data",
                            ReviewDataRestored = true,
                            AttemptsRestored = validationResult.AttemptsValidated,
                            QuestionsRestored = validationResult.QuestionsValidated,
                            ValidationWarnings = validationResult.Warnings
                        };
                    }
                    catch (Exception ex)
                    {
                        return new RestoreAtomResponse
                        {
                            Success = true,
                            Message = "Atom restored successfully, but could not validate review data",
                            ReviewDataRestored = true,
                            ValidationWarnings = new List<string> { $"Validation failed: {ex.Message}" }
                        };
                    }
                }

                return new RestoreAtomResponse
                {
                    Success = true,
                    Message = "Atom restored successfully (no review data service available)",
                    ReviewDataRestored = false
                };
            }
            catch (Exception ex)
            {
                return new RestoreAtomResponse
                {
                    Success = false,
                    Message = $"Failed to restore atom: {ex.Message}"
                };
            }
        }

        public async Task<bool> BatchSoftDeleteAtomsAsync(List<string> atomIds, string userId)
        {
            var errors = new List<string>();
            
            foreach (var atomId in atomIds)
            {
                try
                {
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom == null)
                    {
                        errors.Add($"Atom not found: {atomId}");
                        continue;
                    }

                    if (atom.UserId != userId)
                    {
                        errors.Add($"Unauthorized to delete atom: {atomId}");
                        continue;
                    }

                    // Soft delete the atom
                    var result = await SoftDeleteAtomAsync(atomId);
                    if (!result)
                    {
                        errors.Add($"Failed to soft delete atom: {atomId}");
                    }
                }
                catch (Exception ex)
                {
                    errors.Add($"Error processing atom {atomId}: {ex.Message}");
                }
            }

            return errors.Count == 0;
        }

        /// <summary>
        /// Tính toán vị trí thông minh cho atom mới theo logic FeynmanAI
        /// </summary>
        private async Task<(float positionX, float positionY)> CalculateSmartPositionAsync(CreateAtomRequest request)
        {
            // Nếu đã có vị trí được cung cấp, sử dụng luôn
            if (request.PositionX.HasValue && request.PositionY.HasValue)
            {
                return (request.PositionX.Value, request.PositionY.Value);
            }

            // Nếu là root node (không có parent), đặt ở tâm
            if (string.IsNullOrEmpty(request.ParentAtomId))
            {
                return (0, 0);
            }

            // Lấy thông tin node cha
            var parentAtom = await _atomRepository.GetByIdAsync(request.ParentAtomId);
            if (parentAtom == null)
            {
                // Fallback: đặt cách node cha 200px
                return (200, 200);
            }

            // Lấy tất cả atoms của note để tìm siblings
            var allAtoms = await _atomRepository.GetByNoteIdAsync(request.NoteId);
            var siblings = allAtoms?.Where(a => a.ParentAtomId == request.ParentAtomId).ToList() ?? new List<Atom>();
            var siblingCount = siblings.Count;

            // Logic FeynmanAI: mỗi tầng có vòng tròn riêng với khoảng cách 200px
            const double baseRadius = 200.0;
            const int level = 1; // Node con luôn ở tầng 1 so với node cha

            // Tính góc cho node con trong sector của node cha
            double angleStep = (2 * Math.PI) / Math.Max(siblingCount + 1, 6); // Chia đều 360 độ
            double angle = angleStep * siblingCount; // Góc của node mới

            // Tính vị trí dựa trên vị trí node cha
            double radius = baseRadius * level;
            double parentX = parentAtom.PositionX ?? 0.0; // Handle nullable double
            double parentY = parentAtom.PositionY ?? 0.0; // Handle nullable double
            double positionX = parentX + Math.Cos(angle) * radius;
            double positionY = parentY + Math.Sin(angle) * radius;

            Console.WriteLine($"Smart position calculation: Parent({parentAtom.PositionX}, {parentAtom.PositionY}) -> Child({positionX}, {positionY}) with {siblingCount} siblings");

            return ((float)positionX, (float)positionY);
        }

        // Batch restore multiple atoms from trash
        public async Task<BatchRestoreResult> BatchRestoreAtomsFromTrashAsync(List<string> atomIds, string userId)
        {
            var result = new BatchRestoreResult();

            Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Processing {atomIds.Count} atoms for user {userId}");

            foreach (var atomId in atomIds)
            {
                try
                {
                    // Verify atom exists and belongs to user
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom == null)
                    {
                        result.Errors.Add($"Atom {atomId} not found");
                        Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Atom {atomId} not found");
                        continue;
                    }

                    if (atom.UserId != userId)
                    {
                        result.Errors.Add($"Atom {atomId} does not belong to user {userId}");
                        Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Atom {atomId} does not belong to user {userId}");
                        continue;
                    }

                    if (!atom.IsDeleted)
                    {
                        result.Errors.Add($"Atom {atomId} is not in trash");
                        Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Atom {atomId} is not in trash");
                        continue;
                    }

                    // Restore the atom using the existing single restoration logic
                    var restored = await RestoreAtomAsync(atomId);
                    if (restored)
                    {
                        result.RestoredCount++;
                        Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Successfully restored atom {atomId}");
                    }
                    else
                    {
                        result.Errors.Add($"Failed to restore atom {atomId}");
                        Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Failed to restore atom {atomId}");
                    }
                }
                catch (Exception ex)
                {
                    result.Errors.Add($"Error restoring atom {atomId}: {ex.Message}");
                    Console.WriteLine($"[ERROR] BatchRestoreAtomsFromTrashAsync - Error restoring atom {atomId}: {ex.Message}");
                }
            }

            result.Success = result.Errors.Count == 0;
            Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashAsync - Completed: {result.RestoredCount} restored, {result.Errors.Count} errors");

            return result;
        }
    }

    /// <summary>
    /// Result model for batch permanent deletion operations
    /// </summary>
    public class BatchPermanentDeleteResult
    {
        public bool Success { get; set; } = false;
        public int DeletedCount { get; set; } = 0;
        public List<string> Errors { get; set; } = new List<string>();
    }

    /// <summary>
    /// Result model for batch restoration operations
    /// </summary>
    public class BatchRestoreResult
    {
        public bool Success { get; set; } = false;
        public int RestoredCount { get; set; } = 0;
        public List<string> Errors { get; set; } = new List<string>();
    }
}