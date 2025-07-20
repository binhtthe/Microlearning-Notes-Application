using System;
using System.Collections.Generic;
using Common.Models;
using static Common.Responses.AtomResponses;

namespace Common.Responses
{
    public class NoteResponse
    {
        public string NoteId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public string Format { get; set; }
        public List<string> Tags { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; } // Nullable - null for newly created notes, set when actually updated
        public bool IsArchived { get; set; }
        public string SourceType { get; set; }
        public string SourceUrl { get; set; }
        public double QualityScore { get; set; }
        public double KnowledgeDensity { get; set; }
        public int WordCount { get; set; }
        public int AtomCount { get; set; }
        public List<AtomResponse> Atoms { get; set; } = new List<AtomResponse>();
        public string Mindmap { get; set; }
        public string UserId { get; set; }
        public bool IsDeleted { get; set; }
        public DateTime? DeletedAt { get; set; }
        public bool IsPublic { get; set; }  
        public bool AllowPublicComment { get; set; }
    }

    public class NoteListResponse
    {
        public List<NoteResponse> Notes { get; set; } = new List<NoteResponse>();
        public int TotalCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
        public int TotalPages { get; set; }
    }

    public class NoteStatsResponse
    {
        public int TotalNotes { get; set; }
        public int ArchivedNotes { get; set; }
        public int TotalWords { get; set; }
        public int TotalAtoms { get; set; }
        public double AverageQualityScore { get; set; }
        public List<string> TopTags { get; set; } = new List<string>();
    }

    public class ExtractTextResponse
    {
        public string ExtractedText { get; set; }
        public int WordCount { get; set; }
        public int CharacterCount { get; set; }
        public List<string> DetectedLanguages { get; set; } = new List<string>();
        public double Confidence { get; set; }
        public string ProcessingTime { get; set; }
    }

    public class TrashNoteResponse
    {
        public string NoteId { get; set; }
        public string Title { get; set; }
        public string Content { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime DeletedAt { get; set; }
        public string UserId { get; set; }
    }

    public class TrashListResponse
    {
        public List<TrashNoteResponse> Notes { get; set; } = new List<TrashNoteResponse>();
        public int TotalCount { get; set; }
    }

    public class ExportNoteResponse
    {
        public string FileName { get; set; }
        public string FileBase64 { get; set; }
        public string ContentType { get; set; }
    }

    public class CommentResponse
    {
        public string CommentId { get; set; }
        public string AtomId { get; set; }
        public string ParentCommentId { get; set; }
        public string Content { get; set; }
        public string AuthorName { get; set; }
        public string AuthorEmail { get; set; }
        public List<string> AttachmentUrls { get; set; }
        public bool IsResolved { get; set; }
        public string? ResolvedBy { get; set; }
        public DateTime CreatedAt { get; set; }
    }
} 