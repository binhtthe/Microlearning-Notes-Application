using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Models;

namespace Common.Repositories
{
    public interface IMindmapNodeRepository
    {
        Task<MindmapNode> CreateAsync(MindmapNode node);
        Task<MindmapNode> GetByIdAsync(string nodeId);
        Task<List<MindmapNode>> GetByNoteIdAsync(string noteId);
        Task<MindmapNode> UpdateAsync(MindmapNode node);
        Task<bool> DeleteAsync(string nodeId);
        Task<bool> UpdatePositionFieldsAsync(string nodeId, float? positionX, float? positionY, System.DateTime updatedAt);
    }
}
