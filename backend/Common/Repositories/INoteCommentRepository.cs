using Common.Models;

namespace Common.Repositories
{
    public interface INoteCommentRepository
    {
        Task AddCommentAsync(NoteComment comment);
        Task<List<NoteComment>> GetCommentsByNoteIdAsync(string noteId);
        Task<List<NoteComment>> GetCommentsByAtomIdAsync(string noteId, string atomId);
        Task<List<NoteComment>> GetThreadByParentIdAsync(string parentCommentId);
        Task<NoteComment?> GetCommentByIdAsync(string commentId);
        Task<bool> MarkCommentAsResolvedAsync(string commentId, string resolvedBy);
        Task<bool> ReopenCommentAsync(string commentId);
        Task<bool> UpdateCommentAsync(string commentId, string content);
        Task<bool> DeleteCommentAsync(string commentId);
    }
}
