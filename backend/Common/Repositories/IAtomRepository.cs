using Common.Models;

namespace Common.Repositories;

public interface IAtomRepository
{
    Task<List<Atom>> GetAllAsync();
    Task<Atom> GetByIdAsync(string atomId);
    Task<List<Atom>> GetByUserIdAsync(string userId);
    Task<List<Atom>> GetByNoteIdAsync(string noteId, bool includeDeleted = false);
    Task<List<Atom>> GetAllByUserIdAsync(string userId);
    Task<Atom> CreateAsync(Atom atom);
    Task<Atom> UpdateAsync(Atom atom);
    Task<bool> DeleteAsync(string atomId);
    Task<bool> UpdatePositionFieldsAsync(string atomId, float? x, float? y, DateTime updatedAt);
}
