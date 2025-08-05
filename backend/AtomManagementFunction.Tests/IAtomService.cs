using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public interface IAtomService
    {
        // Create methods
        Task<CreateAtomResponse> CreateAtomAsync(CreateAtomRequest request);
        
        // Delete methods
        Task<DeleteAtomResponse> DeleteAtomAsync(string atomId);
        
        // Update methods
        Task<UpdateAtomResponse> UpdateAtomAsync(UpdateAtomRequest request);
        Task<UpdateAtomResponse> UpdateParentAsync(string atomId, string? newParentId);
        Task<bool> UpdateAtomPositionAsync(string atomId, float? x, float? y);
        
        // Get methods
        Task<GetAllAtomsResponse> GetAllAtomsAsync();
        Task<AtomResponse> GetAtomByIdAsync(string atomId);
        Task<GetAllAtomsResponse> GetAtomsByUserIdAsync(string userId, string tag = null);
        Task<GetAllAtomsResponse> GetAtomsByNoteIdAsync(string noteId, bool includeDeleted = false);
        
        // Search methods
        Task<GetAllAtomsResponse> SearchAtomsBasicAsync(string query, string userId, bool includeArchived, int page, int pageSize);
        Task<GetAllAtomsResponse> SearchAtomsFulltextAsync(string query, string userId, bool includeArchived, int page, int pageSize, object luceneSearchService);
        Task<GetAllAtomsResponse> SearchAtomsPhoneticAsync(string query, string userId, bool includeArchived, int page, int pageSize, object luceneSearchService);
        
        // Archive methods
        Task<BatchArchiveAtomsResponse> BatchArchiveAtomsAsync(List<string> atomIds, bool archive);
        
        // Delete methods
        Task<BatchDeleteAtomsResponse> BatchDeleteAtomsAsync(List<string> atomIds);
        
        // Tags methods
        Task<GetAtomTagsResponse> GetAtomTagsAsync(string atomId);
        
        // Soft delete methods
        Task<bool> SoftDeleteAtomAsync(string atomId);
        Task<bool> RestoreAtomAsync(string atomId);
        Task<List<AtomResponse>> GetTrashAtomsAsync(string userId);
        Task<bool> EmptyTrashAsync(string userId);
        Task<bool> PermanentlyDeleteAtomAsync(string atomId);
        Task<RestoreAtomResponse> RestoreAtomWithDetailsAsync(string atomId);
        Task<bool> BatchSoftDeleteAtomsAsync(List<string> atomIds, string userId);
    }
} 