using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using AtomManagementFunction.Services;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public class AtomServiceWrapper : IAtomService
    {
        private readonly AtomService _atomService;

        public AtomServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        // Create methods
        public async Task<CreateAtomResponse> CreateAtomAsync(CreateAtomRequest request)
        {
            return await _atomService.CreateAtomAsync(request);
        }

        // Delete methods
        public async Task<DeleteAtomResponse> DeleteAtomAsync(string atomId)
        {
            return await _atomService.DeleteAtomAsync(atomId);
        }

        // Update methods
        public async Task<UpdateAtomResponse> UpdateAtomAsync(UpdateAtomRequest request)
        {
            return await _atomService.UpdateAtomAsync(request);
        }

        public async Task<UpdateAtomResponse> UpdateParentAsync(string atomId, string? newParentId)
        {
            return await _atomService.UpdateParentAsync(atomId, newParentId);
        }

        public async Task<bool> UpdateAtomPositionAsync(string atomId, float? x, float? y)
        {
            return await _atomService.UpdateAtomPositionAsync(atomId, x, y);
        }

        // Get methods
        public async Task<GetAllAtomsResponse> GetAllAtomsAsync()
        {
            return await _atomService.GetAllAtomsAsync();
        }

        public async Task<AtomResponse> GetAtomByIdAsync(string atomId)
        {
            return await _atomService.GetAtomByIdAsync(atomId);
        }

        public async Task<GetAllAtomsResponse> GetAtomsByUserIdAsync(string userId, string tag = null)
        {
            return await _atomService.GetAtomsByUserIdAsync(userId, tag);
        }

        public async Task<GetAllAtomsResponse> GetAtomsByNoteIdAsync(string noteId, bool includeDeleted = false)
        {
            return await _atomService.GetAtomsByNoteIdAsync(noteId, includeDeleted);
        }

        // Search methods
        public async Task<GetAllAtomsResponse> SearchAtomsBasicAsync(string query, string userId, bool includeArchived, int page, int pageSize)
        {
            return await _atomService.SearchAtomsBasicAsync(query, userId, includeArchived, page, pageSize);
        }

        public async Task<GetAllAtomsResponse> SearchAtomsFulltextAsync(string query, string userId, bool includeArchived, int page, int pageSize, object luceneSearchService)
        {
            // Use dynamic to avoid compilation issues with LuceneSearchService
            dynamic luceneService = luceneSearchService;
            return await _atomService.SearchAtomsFulltextAsync(query, userId, includeArchived, page, pageSize, luceneService);
        }

        public async Task<GetAllAtomsResponse> SearchAtomsPhoneticAsync(string query, string userId, bool includeArchived, int page, int pageSize, object luceneSearchService)
        {
            // Use dynamic to avoid compilation issues with LuceneSearchService
            dynamic luceneService = luceneSearchService;
            return await _atomService.SearchAtomsPhoneticAsync(query, userId, includeArchived, page, pageSize, luceneService);
        }

        // Archive methods
        public async Task<BatchArchiveAtomsResponse> BatchArchiveAtomsAsync(List<string> atomIds, bool archive)
        {
            return await _atomService.BatchArchiveAtomsAsync(atomIds, archive);
        }

        // Delete methods
        public async Task<BatchDeleteAtomsResponse> BatchDeleteAtomsAsync(List<string> atomIds)
        {
            return await _atomService.BatchDeleteAtomsAsync(atomIds);
        }

        // Tags methods
        public async Task<GetAtomTagsResponse> GetAtomTagsAsync(string atomId)
        {
            return await _atomService.GetAtomTagsAsync(atomId);
        }

        // Soft delete methods
        public async Task<bool> SoftDeleteAtomAsync(string atomId)
        {
            return await _atomService.SoftDeleteAtomAsync(atomId);
        }

        public async Task<bool> RestoreAtomAsync(string atomId)
        {
            return await _atomService.RestoreAtomAsync(atomId);
        }

        public async Task<List<AtomResponse>> GetTrashAtomsAsync(string userId)
        {
            return await _atomService.GetTrashAtomsAsync(userId);
        }

        public async Task<bool> EmptyTrashAsync(string userId)
        {
            return await _atomService.EmptyTrashAsync(userId);
        }

        public async Task<bool> PermanentlyDeleteAtomAsync(string atomId)
        {
            return await _atomService.PermanentlyDeleteAtomAsync(atomId);
        }

        public async Task<RestoreAtomResponse> RestoreAtomWithDetailsAsync(string atomId)
        {
            return await _atomService.RestoreAtomWithDetailsAsync(atomId);
        }

        public async Task<bool> BatchSoftDeleteAtomsAsync(List<string> atomIds, string userId)
        {
            return await _atomService.BatchSoftDeleteAtomsAsync(atomIds, userId);
        }
    }
} 