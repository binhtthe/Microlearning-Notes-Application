using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;

namespace Common.Repositories
{
    public interface INoteRepository
    {
        Task<Note> CreateAsync(Note note);
        Task<Note> GetByIdAsync(string noteId, string userId);
        Task<Note> GetByIdAsync(string noteId);
        Task<List<Note>> GetByUserIdAsync(string userId, bool includeArchived = false, bool includeDeleted = false);
        Task<Note> UpdateAsync(Note note);
        Task<bool> DeleteAsync(string noteId, string userId);
        Task<bool> DeleteAsync(string noteId);
        Task<List<Note>> SearchAsync(string userId, string query, bool includeContent = true, bool includeArchived = false);
        Task<List<Note>> SearchAsync(string query, bool includeContent = true, bool includeArchived = false);
        Task<List<Note>> GetByTagAsync(string userId, string tag);
        Task<List<Note>> GetPaginatedAsync(string userId, int page, int pageSize, string sortBy = "CreatedAt", string sortOrder = "desc", bool includeArchived = false);
        Task<bool> ArchiveAsync(string noteId, string userId, bool archive = true);
        Task<bool> ArchiveAsync(string noteId, bool archive = true);
        Task<int> GetCountAsync(string userId, bool includeArchived = false);
        Task<List<string>> GetAllTagsAsync(string userId);
        Task<List<string>> GetAllTagsAsync();
        Task<Note?> GetByPublicIdAsync(string publicId);
    }
}
