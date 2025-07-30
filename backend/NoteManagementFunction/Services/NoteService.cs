using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Microsoft.AspNetCore.Http.HttpResults;
using static Common.Responses.AtomResponses;

namespace NoteManagementFunction.Services
{
    public class NoteService
    {
        private readonly INoteRepository _noteRepository;
        private readonly LuceneSearchService _luceneSearchService;
        private readonly IAtomRepository _atomRepository;
        private readonly INoteCommentRepository _commentRepository;

        public NoteService(
            INoteRepository noteRepository,
            LuceneSearchService luceneSearchService,
            IAtomRepository atomRepository,
            INoteCommentRepository commentRepository)
        {
            _noteRepository = noteRepository;
            _luceneSearchService = luceneSearchService;
            _atomRepository = atomRepository;
            _commentRepository = commentRepository;
        }

        public async Task<NoteResponse> CreateNoteAsync(CreateNoteRequest request, string userId)
        {
            // Strip HTML tags from content before saving
            var cleanContent = StripHtmlTags(request.Content);

            var note = new Note
            {
                UserId = userId,
                Title = request.Title,
                Content = cleanContent,
                Format = request.Format,
                Tags = request.Tags?.ToHashSet() ?? new HashSet<string>(),
                SourceType = request.SourceType,
                SourceUrl = request.SourceUrl,
                WordCount = CountWords(cleanContent),
                QualityScore = CalculateQualityScore(cleanContent),
                KnowledgeDensity = CalculateKnowledgeDensity(cleanContent)
            };

            var createdNote = await _noteRepository.CreateAsync(note);
            await _luceneSearchService.IndexNoteAsync(createdNote);
            return MapToResponse(createdNote);
        }

        public async Task<NoteResponse> CreateNoteAsync(CreateNoteRequest request)
        {
            // Strip HTML tags from content before saving
            var cleanContent = StripHtmlTags(request.Content);

            var note = new Note
            {
                UserId = request.UserId ?? "anonymous", // Use userId from request or default to "anonymous"
                Title = request.Title,
                Content = cleanContent,
                Format = request.Format,
                Tags = request.Tags?.ToHashSet() ?? new HashSet<string>(),
                SourceType = request.SourceType,
                SourceUrl = request.SourceUrl,
                WordCount = CountWords(cleanContent),
                QualityScore = CalculateQualityScore(cleanContent),
                KnowledgeDensity = CalculateKnowledgeDensity(cleanContent)
            };

            var createdNote = await _noteRepository.CreateAsync(note);
            await _luceneSearchService.IndexNoteAsync(createdNote);
            return MapToResponse(createdNote);
        }

        public async Task<NoteResponse?> GetNoteByIdAsync(string noteId, string userId)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            return note != null ? MapToResponse(note) : null;
        }

        public async Task<NoteResponse?> GetNoteByIdAsync(string noteId)
        {
            var note = await _noteRepository.GetByIdAsync(noteId);
            return note != null ? MapToResponse(note) : null;
        }

        public async Task<NoteListResponse> GetNotesAsync(GetNotesRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] NoteService.GetNotesAsync called with userId: {userId}");
            Console.WriteLine($"[DEBUG] Request details - Page: {request.Page}, PageSize: {request.PageSize}, IncludeArchived: {request.IncludeArchived}");

            var notes = await _noteRepository.GetPaginatedAsync(
                userId,
                request.Page,
                request.PageSize,
                request.SortBy,
                request.SortOrder,
                request.IncludeArchived
            );

            Console.WriteLine($"[DEBUG] Repository returned {notes.Count} notes");

            var totalCount = await _noteRepository.GetCountAsync(userId, request.IncludeArchived);
            Console.WriteLine($"[DEBUG] Total count from repository: {totalCount}");

            var response = new NoteListResponse
            {
                Notes = notes.Select(MapToResponse).ToList(),
                TotalCount = totalCount,
                Page = request.Page,
                PageSize = request.PageSize,
                TotalPages = (int)Math.Ceiling((double)totalCount / request.PageSize)
            };

            Console.WriteLine($"[DEBUG] Final response - NotesCount: {response.Notes.Count}, TotalCount: {response.TotalCount}");

            return response;
        }

        public async Task<List<NoteResponse>> GetNotesByUserIdAsync(string userId, bool includeArchived = false)
        {
            // Get all notes for the user (with includeArchived parameter)
            var notes = await _noteRepository.GetByUserIdAsync(userId, includeArchived);

            // Filter out deleted notes
            var activeNotes = notes.Where(n => !n.IsDeleted).ToList();

            // Map to response objects
            return activeNotes.Select(MapToResponse).ToList();
        }

        public async Task<List<NoteResponse>> GetNotesByUserIdWithAtomsAsync(string userId, IAtomRepository atomRepository, bool includeArchived = false)
        {
            // Get all notes for the user (with includeArchived parameter)
            var notes = await _noteRepository.GetByUserIdAsync(userId, includeArchived);

            // Filter out deleted notes
            var activeNotes = notes.Where(n => !n.IsDeleted).ToList();

            // Create response list
            var noteResponses = new List<NoteResponse>();

            // For each note, get its atoms and add to the response
            foreach (var note in activeNotes)
            {
                var noteResponse = MapToResponse(note);

                // Get atoms for this note
                var atoms = await atomRepository.GetByNoteIdAsync(note.NoteId);

                // Add atoms to the note response
                noteResponse.Atoms = atoms.Select(atom => new AtomResponse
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
                    // Legacy fields removed - now calculated from UnifiedAttempts table
                    CreatedAt = atom.CreatedAt,
                    UpdatedAt = atom.UpdatedAt ?? DateTime.UtcNow,
                    IsArchived = atom.IsArchived
                }).ToList();

                noteResponses.Add(noteResponse);
            }

            return noteResponses;
        }

        public async Task<List<NoteResponse>> GetNotesByUserIdSortedByTimeAsync(string userId, bool includeArchived = false)
        {
            // Get all notes for the user (with includeArchived parameter)
            var notes = await _noteRepository.GetByUserIdAsync(userId, includeArchived);

            // Filter out deleted notes
            var activeNotes = notes.Where(n => !n.IsDeleted).ToList();

            // Sort by UpdatedAt first (if available and not default), then by CreatedAt
            // Both in descending order (newest first)
            var sortedNotes = activeNotes
                .OrderByDescending(n => n.UpdatedAt != default ? n.UpdatedAt : n.CreatedAt)
                .ThenByDescending(n => n.CreatedAt)
                .ToList();

            // Map to response objects
            return sortedNotes.Select(MapToResponse).ToList();
        }

        public async Task<NoteResponse> UpdateNoteAsync(UpdateNoteRequest request, string userId)
        {
            var existingNote = await _noteRepository.GetByIdAsync(request.NoteId, userId);
            if (existingNote == null)
                return null;

            existingNote.Title = request.Title ?? existingNote.Title;

            // Strip HTML tags from content before saving if content is being updated
            if (request.Content != null)
            {
                existingNote.Content = StripHtmlTags(request.Content);
            }

            existingNote.Format = request.Format ?? existingNote.Format;
            existingNote.Tags = request.Tags?.ToHashSet() ?? existingNote.Tags;
            existingNote.Mindmap = request.Mindmap ?? existingNote.Mindmap;
            existingNote.WordCount = CountWords(existingNote.Content);
            existingNote.QualityScore = CalculateQualityScore(existingNote.Content);
            existingNote.KnowledgeDensity = CalculateKnowledgeDensity(existingNote.Content);

            var updatedNote = await _noteRepository.UpdateAsync(existingNote);
            await _luceneSearchService.IndexNoteAsync(updatedNote);
            return MapToResponse(updatedNote);
        }

        public async Task<NoteResponse> UpdateNoteAsync(UpdateNoteRequest request)
        {
            var existingNote = await _noteRepository.GetByIdAsync(request.NoteId);
            if (existingNote == null)
                return null;

            existingNote.Title = request.Title ?? existingNote.Title;

            // Strip HTML tags from content before saving if content is being updated
            if (request.Content != null)
            {
                existingNote.Content = StripHtmlTags(request.Content);
            }

            existingNote.Format = request.Format ?? existingNote.Format;
            existingNote.Tags = request.Tags?.ToHashSet() ?? existingNote.Tags;
            existingNote.WordCount = CountWords(existingNote.Content);
            existingNote.QualityScore = CalculateQualityScore(existingNote.Content);
            existingNote.KnowledgeDensity = CalculateKnowledgeDensity(existingNote.Content);

            var updatedNote = await _noteRepository.UpdateAsync(existingNote);
            await _luceneSearchService.IndexNoteAsync(updatedNote);
            return MapToResponse(updatedNote);
        }

        public async Task<bool> DeleteNoteAsync(string noteId, string userId)
        {
            var result = await _noteRepository.DeleteAsync(noteId, userId);
            if (result)
            {
                await _luceneSearchService.DeleteNoteFromIndexAsync(noteId);
            }
            return result;
        }

        public async Task<bool> DeleteNoteAsync(string noteId)
        {
            var result = await _noteRepository.DeleteAsync(noteId);
            if (result)
            {
                await _luceneSearchService.DeleteNoteFromIndexAsync(noteId);
            }
            return result;
        }

        public async Task<NoteListResponse> SearchNotesAsync(SearchNotesRequest request, string userId)
        {
            var notes = await _noteRepository.SearchAsync(
                userId,
                request.Query,
                request.IncludeContent,
                request.IncludeArchived
            );

            // Apply tag filter if specified
            if (request.Tags?.Any() == true)
            {
                notes = notes.Where(n => request.Tags.Any(tag => n.Tags.Contains(tag))).ToList();
            }

            // Apply pagination
            var paginatedNotes = notes
                .Skip((request.Page - 1) * request.PageSize)
                .Take(request.PageSize)
                .ToList();

            return new NoteListResponse
            {
                Notes = paginatedNotes.Select(MapToResponse).ToList(),
                TotalCount = notes.Count,
                Page = request.Page,
                PageSize = request.PageSize,
                TotalPages = (int)Math.Ceiling((double)notes.Count / request.PageSize)
            };
        }

        public async Task<NoteListResponse> SearchNotesAsync(SearchNotesRequest request)
        {
            var notes = await _noteRepository.SearchAsync(
                request.Query,
                request.IncludeContent,
                request.IncludeArchived
            );

            // Apply tag filter if specified
            if (request.Tags?.Any() == true)
            {
                notes = notes.Where(n => request.Tags.Any(tag => n.Tags.Contains(tag))).ToList();
            }

            // Apply pagination
            var paginatedNotes = notes
                .Skip((request.Page - 1) * request.PageSize)
                .Take(request.PageSize)
                .ToList();

            return new NoteListResponse
            {
                Notes = paginatedNotes.Select(MapToResponse).ToList(),
                TotalCount = notes.Count,
                Page = request.Page,
                PageSize = request.PageSize,
                TotalPages = (int)Math.Ceiling((double)notes.Count / request.PageSize)
            };
        }

        public async Task<bool> ArchiveNoteAsync(string noteId, string userId, bool archive = true)
        {
            return await _noteRepository.ArchiveAsync(noteId, userId, archive);
        }

        public async Task<bool> ArchiveNoteAsync(string noteId, bool archive = true)
        {
            return await _noteRepository.ArchiveAsync(noteId, archive);
        }

        public async Task<List<string>> GetAllTagsAsync(string userId)
        {
            return await _noteRepository.GetAllTagsAsync(userId);
        }

        public async Task<List<Note>> GetAllNotesAsync(string userId)
        {
            return await _noteRepository.GetByUserIdAsync(userId, true);
        }

        public async Task<List<Note>> GetAllNotesAsync()
        {
            // Use the repository's SearchAsync method with empty query to get all notes
            return await _noteRepository.SearchAsync("", true, true);
        }

        public async Task<NoteStatsResponse> GetStatsAsync(string userId)
        {
            var allNotes = await _noteRepository.GetByUserIdAsync(userId, true);
            var activenotes = allNotes.Where(n => !n.IsArchived).ToList();

            return new NoteStatsResponse
            {
                TotalNotes = activenotes.Count,
                ArchivedNotes = allNotes.Count(n => n.IsArchived),
                TotalWords = activenotes.Sum(n => n.WordCount),
                TotalAtoms = activenotes.Sum(n => n.AtomCount),
                AverageQualityScore = activenotes.Any() ? activenotes.Average(n => n.QualityScore) : 0,
                TopTags = await GetTopTags(userId, 10)
            };
        }

        public async Task<NoteStatsResponse> GetStatsAsync()
        {
            var allNotes = await GetAllNotesAsync();
            var activenotes = allNotes.Where(n => !n.IsArchived).ToList();

            return new NoteStatsResponse
            {
                TotalNotes = activenotes.Count,
                ArchivedNotes = allNotes.Count(n => n.IsArchived),
                TotalWords = activenotes.Sum(n => n.WordCount),
                TotalAtoms = activenotes.Sum(n => n.AtomCount),
                AverageQualityScore = activenotes.Any() ? activenotes.Average(n => n.QualityScore) : 0,
                TopTags = await GetTopTags(10)
            };
        }

        private async Task<List<string>> GetTopTags(string userId, int count)
        {
            var allTags = await _noteRepository.GetAllTagsAsync(userId);
            // In a real implementation, you'd count tag usage and return the most used ones
            return allTags.Take(count).ToList();
        }

        private async Task<List<string>> GetTopTags(int count)
        {
            var allTags = await _noteRepository.GetAllTagsAsync();
            // In a real implementation, you'd count tag usage and return the most used ones
            return allTags.Take(count).ToList();
        }

        public NoteResponse MapToResponse(Note note)
        {
            return new NoteResponse
            {
                NoteId = note.NoteId,
                Title = note.Title,
                Content = note.Content,
                Format = note.Format,
                Tags = note.Tags.ToList(),
                CreatedAt = note.CreatedAt,
                UpdatedAt = note.UpdatedAt,
                IsArchived = note.IsArchived,
                SourceType = note.SourceType,
                SourceUrl = note.SourceUrl,
                QualityScore = note.QualityScore,
                KnowledgeDensity = note.KnowledgeDensity,
                WordCount = note.WordCount,
                AtomCount = note.AtomCount,
                Mindmap = note.Mindmap,
                UserId = note.UserId,
                IsDeleted = note.IsDeleted,
                DeletedAt = note.DeletedAt,
                IsPublic = note.IsPublic,
                AllowPublicComment = note.AllowPublicComment
            };
        }

        private int CountWords(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return 0;

            return content.Split(new char[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries).Length;
        }

        private double CalculateQualityScore(string content)
        {
            // Simple quality calculation - in production, use NLP analysis
            if (string.IsNullOrWhiteSpace(content))
                return 0.0;

            var wordCount = CountWords(content);
            var sentenceCount = content.Split('.', '!', '?').Length;

            // Basic quality metrics
            var avgWordsPerSentence = sentenceCount > 0 ? (double)wordCount / sentenceCount : 0;
            var hasStructure = content.Contains('\n') || content.Contains('#');

            var score = Math.Min(1.0, (avgWordsPerSentence / 20.0) + (hasStructure ? 0.2 : 0));
            return Math.Round(score, 2);
        }

        private double CalculateKnowledgeDensity(string content)
        {
            // Simple density calculation - in production, use NLP to identify concepts
            if (string.IsNullOrWhiteSpace(content))
                return 0.0;

            var wordCount = CountWords(content);
            // Assume every 10 words contains 1 meaningful concept
            var estimatedConcepts = wordCount / 10.0;
            var density = Math.Min(1.0, estimatedConcepts / wordCount);

            return Math.Round(density, 2);
        }

        private string StripHtmlTags(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return content;

            // Remove HTML tags using regex
            var htmlTagPattern = @"<[^>]*>";
            var strippedContent = System.Text.RegularExpressions.Regex.Replace(content, htmlTagPattern, "");

            // Clean up extra whitespace and normalize line breaks
            strippedContent = System.Text.RegularExpressions.Regex.Replace(strippedContent, @"\s+", " ");
            strippedContent = strippedContent.Trim();

            return strippedContent;
        }

        // Soft delete - move to trash
        public async Task<bool> SoftDeleteNoteAsync(string noteId, string userId, bool deleteAtoms = false, List<string> atomIds = null)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            if (note == null) return false;

            note.IsDeleted = true;
            note.DeletedAt = DateTime.UtcNow;
            var updatedNote = await _noteRepository.UpdateAsync(note);
            await _luceneSearchService.DeleteNoteFromIndexAsync(noteId);

            // Nếu truyền atomIds, chỉ soft-delete các atom này
            if (atomIds != null && atomIds.Count > 0)
            {
                await BatchSoftDeleteAtomsAsync(atomIds, userId);
            }
            // Nếu không truyền atomIds nhưng deleteAtoms = true, soft-delete toàn bộ atom của note
            else if (deleteAtoms)
            {
                var atoms = await _atomRepository.GetByNoteIdAsync(noteId);
                var atomIdsToDelete = atoms.Select(a => a.AtomId).ToList();
                await BatchSoftDeleteAtomsAsync(atomIdsToDelete, userId);
            }

            return updatedNote != null;
        }

        // Restore note from trash
        public async Task<bool> RestoreNoteAsync(string noteId, string userId, bool restoreAtoms = false, List<string> atomIds = null)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            if (note == null || !note.IsDeleted) return false;

            note.IsDeleted = false;
            note.DeletedAt = null;
            var updatedNote = await _noteRepository.UpdateAsync(note);
            await _luceneSearchService.IndexNoteAsync(updatedNote);

            // Nếu truyền atomIds, chỉ restore các atom này
            if (atomIds != null && atomIds.Count > 0)
            {
                foreach (var atomId in atomIds)
                {
                    var atom = await _atomRepository.GetByIdAsync(atomId);
                    if (atom != null && atom.NoteId == noteId && atom.IsDeleted)
                    {
                        atom.IsDeleted = false;
                        atom.DeletedAt = null;
                        atom.UpdatedAt = DateTime.UtcNow;
                        await _atomRepository.UpdateAsync(atom);
                    }
                }
            }
            // Nếu không truyền atomIds nhưng restoreAtoms = true, restore toàn bộ atom của note (giữ logic cũ)
            else if (restoreAtoms)
            {
                var atoms = await _atomRepository.GetByNoteIdAsync(noteId, true); // lấy cả atom đã xóa mềm
                foreach (var atom in atoms)
                {
                    if (atom.IsDeleted)
                    {
                        atom.IsDeleted = false;
                        atom.DeletedAt = null;
                        atom.UpdatedAt = DateTime.UtcNow;
                        await _atomRepository.UpdateAsync(atom);
                    }
                }
            }

            return updatedNote != null;
        }

        // Get notes in trash
        public async Task<TrashListResponse> GetTrashNotesAsync(string userId)
        {
            var notes = await _noteRepository.GetByUserIdAsync(userId, true, true); // includeArchived = true, includeDeleted = true
            var trashNotes = notes.Where(n => n.IsDeleted).ToList();

            return new TrashListResponse
            {
                Notes = trashNotes.Select(n => new TrashNoteResponse
                {
                    NoteId = n.NoteId,
                    Title = n.Title,
                    Content = n.Content,
                    CreatedAt = n.CreatedAt,
                    DeletedAt = n.DeletedAt ?? DateTime.UtcNow,
                    UserId = n.UserId
                }).ToList(),
                TotalCount = trashNotes.Count
            };
        }

        // Empty trash - permanently delete all notes in trash
        public async Task<bool> EmptyTrashAsync(string userId)
        {
            var notes = await _noteRepository.GetByUserIdAsync(userId, true);
            var trashNotes = notes.Where(n => n.IsDeleted).ToList();

            foreach (var note in trashNotes)
            {
                await _noteRepository.DeleteAsync(note.NoteId, userId);
                await _luceneSearchService.DeleteNoteFromIndexAsync(note.NoteId);
            }

            return true;
        }

        // Permanently delete a specific note from trash
        public async Task<bool> PermanentlyDeleteNoteAsync(string noteId, string userId)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            if (note == null || !note.IsDeleted) return false;

            var result = await _noteRepository.DeleteAsync(noteId, userId);
            if (result)
            {
                await _luceneSearchService.DeleteNoteFromIndexAsync(noteId);
            }

            return result;
        }

        public async Task<string> ShareNoteAsync(string noteId, string userId, bool allowComment)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            if (note == null || note.UserId != userId)
                return string.Empty;

            note.IsPublic = true;
            note.AllowPublicComment = allowComment;
            //if (string.IsNullOrEmpty(note.PublicId))
            //{
            //    note.PublicId = Guid.NewGuid().ToString();
            //}
            note.PublicId = Guid.NewGuid().ToString();
            note.UpdatedAt = DateTime.UtcNow;

            await _noteRepository.UpdateAsync(note);

            Console.WriteLine($"[SHARE] NoteId={note.NoteId}, NewPublicId={note.PublicId}, IsPublic={note.IsPublic}, UpdatedAt={note.UpdatedAt}, AllowComment={note.AllowPublicComment}");

            return note.PublicId;
        }

        public async Task<(NoteResponse, List<AtomResponse>)?> GetNoteByPublicIdAsync(string publicId)
        {
            var note = await _noteRepository.GetByPublicIdAsync(publicId);
            if (note == null || !note.IsPublic || note.IsDeleted)
                return null;

            var atoms = await _atomRepository.GetByNoteIdAsync(note.NoteId);
            var atomResponses = atoms
                .Where(a => !a.IsDeleted)
                .Select(a => new AtomResponse
                {
                    AtomId = a.AtomId,
                    NoteId = a.NoteId,
                    Title = a.Title,
                    Content = a.Content,
                    ParentAtomId = a.ParentAtomId,
                    ChildAtomIds = a.ChildAtomIds ?? new List<string>()
                })
                .ToList();

            return (MapToResponse(note), atomResponses);
        }

        public async Task AddCommentAsync(AddCommentRequest request, string publicId, string authorName, string authorEmail)
        {
            var note = await _noteRepository.GetByPublicIdAsync(publicId);
            if (note == null || !note.IsPublic)
                throw new Exception("Note not found or not public");

            if (!note.AllowPublicComment)
                throw new Exception("Commenting is disabled for this note");

            var comment = new NoteComment
            {
                CommentId = Guid.NewGuid().ToString(),
                ParentCommentId = request.ParentCommentId,
                NoteId = note.NoteId,
                AtomId = request.AtomId,
                Content = request.Content,
                AuthorName = authorName,
                AuthorEmail = authorEmail,
                AttachmentUrls = request.AttachmentUrls ?? new List<string>(),
                CreatedAt = DateTime.UtcNow
            };

            await _commentRepository.AddCommentAsync(comment);
        }

        public async Task<List<NoteComment>> GetCommentsAsync(string publicId, string? atomId = null)
        {
            var note = await _noteRepository.GetByPublicIdAsync(publicId);
            if (note == null) return new();

            return atomId != null
                ? await _commentRepository.GetCommentsByAtomIdAsync(note.NoteId, atomId)
                : await _commentRepository.GetCommentsByNoteIdAsync(note.NoteId);
        }

        public async Task<NoteComment?> GetCommentByIdAsync(string commentId)
        {
            return await _commentRepository.GetCommentByIdAsync(commentId);
        }

        public async Task<bool> ResolveCommentAsync(string commentId, string userEmail)
        {
            return await _commentRepository.MarkCommentAsResolvedAsync(commentId, userEmail);
        }

        public async Task<bool> UpdateCommentAsync(string commentId, string newContent, string requesterEmail)
        {
            var comment = await _commentRepository.GetCommentByIdAsync(commentId);
            if (comment == null || comment.AuthorEmail != requesterEmail) return false;

            return await _commentRepository.UpdateCommentAsync(commentId, newContent);
        }

        public async Task<bool> DeleteCommentAsync(string commentId, string requesterEmail)
        {
            var comment = await _commentRepository.GetCommentByIdAsync(commentId);
            if (comment == null || comment.AuthorEmail != requesterEmail) return false;

            return await _commentRepository.DeleteCommentAsync(commentId);
        }

        public async Task<List<NoteComment>> GetThreadByParentIdAsync(string parentCommentId)
        {
            return await _commentRepository.GetThreadByParentIdAsync(parentCommentId);
        }

        // Batch soft delete - move note and selected atoms to trash
        public async Task<(bool Success, int StatusCode, string Message)> BatchSoftDeleteAsync(string noteId, string userId, List<string> selectedAtomIds)
        {
            try
            {
                // 1. Verify note exists and belongs to user
                var note = await _noteRepository.GetByIdAsync(noteId, userId);
                if (note == null)
                {
                    return (false, 404, "Note not found");
                }

                if (note.UserId != userId)
                {
                    return (false, 403, "Unauthorized to delete this note");
                }

                if (note.IsDeleted)
                {
                    return (false, 400, "Note is already in trash");
                }

                // 2. Soft delete the note
                note.IsDeleted = true;
                note.DeletedAt = DateTime.UtcNow;
                var updatedNote = await _noteRepository.UpdateAsync(note);
                
                if (updatedNote == null)
                {
                    return (false, 500, "Failed to move note to trash");
                }

                // Remove from search index
                await _luceneSearchService.DeleteNoteFromIndexAsync(noteId);

                // 3. Soft delete selected atoms
                if (selectedAtomIds != null && selectedAtomIds.Count > 0)
                {
                    foreach (var atomId in selectedAtomIds)
                    {
                        var atom = await _atomRepository.GetByIdAsync(atomId);
                        if (atom != null && atom.NoteId == noteId && !atom.IsDeleted)
                        {
                            atom.IsDeleted = true;
                            atom.DeletedAt = DateTime.UtcNow;
                            atom.UpdatedAt = DateTime.UtcNow;
                            await _atomRepository.UpdateAsync(atom);
                        }
                    }
                }

                return (true, 200, $"Note and {selectedAtomIds?.Count ?? 0} atoms moved to trash successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in BatchSoftDeleteAsync: {ex.Message}");
                return (false, 500, "Internal server error while moving items to trash");
            }
        }

        // Helper method to batch soft delete atoms (replaces AtomService dependency)
        private async Task<bool> BatchSoftDeleteAtomsAsync(List<string> atomIds, string userId)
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
                    atom.IsDeleted = true;
                    atom.DeletedAt = DateTime.UtcNow;
                    atom.UpdatedAt = DateTime.UtcNow;

                    var updatedAtom = await _atomRepository.UpdateAsync(atom);
                    if (updatedAtom == null)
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

        public async Task<bool> ReopenCommentAsync(string commentId, string userEmail)
        {
            // Có thể kiểm tra quyền userEmail nếu muốn
            return await _commentRepository.ReopenCommentAsync(commentId);
        }

    }
}