using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace Common.Requests
{
    public class CreateNoteRequest
    {
        [Required]
        [StringLength(200)]
        public string Title { get; set; }

        [Required]
        public string Content { get; set; }

        public string Format { get; set; } = "plain";
        public List<string> Tags { get; set; } = new List<string>();
        public string SourceType { get; set; } = "manual";
        public string SourceUrl { get; set; }
        public string UserId { get; set; } // Optional - for development/testing
        public string ImageUrl { get; set; }
        public byte[] ImageBytes { get; set; }

       
    }

    public class UpdateNoteRequest
    {
        [Required]
        public string NoteId { get; set; }

        [StringLength(200)]
        public string Title { get; set; }

        public string Content { get; set; }
        public string Format { get; set; }
        public List<string> Tags { get; set; }
        public string Mindmap { get; set; }
    }

    public class GetNotesRequest
    {
        public bool IncludeArchived { get; set; } = false;
        public string Tag { get; set; }
        public string Format { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;
        public string SortBy { get; set; } = "CreatedAt";
        public string SortOrder { get; set; } = "desc";
    }

    public class SearchNotesRequest
    {
        [Required]
        public string Query { get; set; }

        public bool IncludeContent { get; set; } = true;
        public bool IncludeArchived { get; set; } = false;
        public List<string> Tags { get; set; } = new List<string>();
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;
        public string SearchType { get; set; } = "basic";
        public string UserId { get; set; } // Added for search functionality
    }

    public class ArchiveNoteRequest
    {
        public bool Archive { get; set; } = true;
    }

    public class ExtractTextFromImageRequest
    {
        public string UserId { get; set; }
        public string Title { get; set; } // optional
        public byte[] ImageBytes { get; set; }
    }
    public class SaveMindmapRequest
    {
        public object Mindmap { get; set; }
    }
    public class MindmapPipelinePayload
    {
        public string NoteId { get; set; }
        public string UserId { get; set; }
        public string Note { get; set; } 
        public JsonElement Mindmap { get; set; }
        public JsonElement Atoms { get; set; }
    }
    public class GenerateMindmapRequest
    {
        public string NoteId { get; set; }
    }

    public class SoftDeleteNoteRequest
    {
        public string NoteId { get; set; }
        public string UserId { get; set; }
        public bool DeleteAtoms { get; set; }
        public List<string> AtomIds { get; set; } // Danh sách atomId muốn xóa cùng note (nếu có)
    }

    public class RestoreNoteFromTrashRequest
    {
        public string NoteId { get; set; }
        public string UserId { get; set; }
        public bool RestoreAtoms { get; set; }
        public List<string> AtomIds { get; set; } // Danh sách atomId muốn restore cùng note (nếu có)
    }

    public class PermanentlyDeleteNoteRequest
    {
        public string NoteId { get; set; }
        public string UserId { get; set; }
    }

    public class GetTrashNotesRequest
    {
        public string UserId { get; set; }
    }

    public class ExportNoteRequest
    {
        public string NoteId { get; set; }
        public string UserId { get; set; }
        public string Format { get; set; }
    }

    public class ExportToGoogleDocsRequest
    {
        public string NoteId { get; set; }
        public string UserId { get; set; }
        public string AccessToken { get; set; }
    }

    public class EmptyTrashRequest
    {
        public string UserId { get; set; }
    }

    public class ShareNoteRequest
    {
        [Required]
        public string NoteId { get; set; }
        public bool AllowPublicComment { get; set; } = true;
    }

    public class AddCommentRequest
    {
        public string NoteId { get; set; }
        public string? AtomId { get; set; }
        public string? ParentCommentId { get; set; }
        public string Content { get; set; }
        public List<string> AttachmentUrls { get; set; } = new();
    }
}