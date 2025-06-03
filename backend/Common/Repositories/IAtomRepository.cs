using Common.Models;

namespace Common.Repositories;

public interface IAtomRepository
{
    Task<List<Atom>> GetAllAsync();
    Task<Atom> GetByIdAsync(string atomId);
    Task<List<Atom>> GetByUserIdAsync(string userId);
    Task<List<Atom>> GetByNoteIdAsync(string noteId);
    Task<Atom> CreateAsync(Atom atom);
    Task<Atom> UpdateAsync(Atom atom);
    Task<bool> DeleteAsync(string atomId);
}
