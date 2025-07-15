using System;
using System.Collections.Generic;
using Common.Models;

namespace Common.Responses;

public class AtomResponses
{
    public class GetAllAtomsResponse
    {
        public List<AtomResponse> Atoms { get; set; } = new List<AtomResponse>();
        public int TotalCount { get; set; }
    }

    public class AtomResponse
    {
        public string AtomId { get; set; }
        public string UserId { get; set; }
        public string NoteId { get; set; }
        public string NoteTitle { get; set; } // Added note title field
        public string Title { get; set; } // Added title field
        public string Content { get; set; }
        public string? ParentAtomId { get; set; }
        public List<string> ChildAtomIds { get; set; } = new List<string>();
        public string Icon { get; set; }
        public string Description { get; set; }
        public string Type { get; set; }
        public decimal? ImportanceScore { get; set; }
        public decimal? DifficultyScore { get; set; }
        public int CurrentInterval { get; set; }
        public decimal EaseFactor { get; set; }
        public int ReviewCount { get; set; }
        public string LastReviewDate { get; set; }
        public double Priority { get; set; }
        public int Level { get; set; }
        public List<string> Tags { get; set; } = new List<string>();
        public List<string> Path { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }

        public bool IsArchived { get; set; }
        public bool IsDeleted { get; set; }
        public DateTime? DeletedAt { get; set; }
    }

    public class CreateAtomResponse
    {
        public AtomResponse Atom { get; set; }
        public string Message { get; set; }
    }

    public class UpdateAtomResponse
    {
        public AtomResponse Atom { get; set; }
        public string Message { get; set; }
    }

    public class DeleteAtomResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; }
    }

    public class ExtractAtomsResponse
    {
        public bool Success { get; set; }
        public List<AtomResponse> ExtractedAtoms { get; set; } = new List<AtomResponse>();
        public int TotalConcepts { get; set; }
        public int OriginalCount { get; set; }
        public int MergedCount { get; set; }
        public List<ExtractedConcept> Concepts { get; set; } = new List<ExtractedConcept>();
        public List<string> Warnings { get; set; } = new List<string>();
        public string Message { get; set; }
        public string Error { get; set; }
    }

    public class ExtractedConcept
    {
        public string Title { get; set; }
        public string Summary { get; set; }
        public List<string> Keywords { get; set; } = new List<string>();
        public string Importance { get; set; } = "medium";
        public string Difficulty { get; set; } = "medium";
        public int? MergedFromCount { get; set; }
    }

    public class SaveExtractedAtomsResponse
    {
        public bool Success { get; set; }
        public List<AtomResponse> SavedAtoms { get; set; } = new List<AtomResponse>();
        public int TotalRequested { get; set; }
        public int TotalSaved { get; set; }
        public int TotalFailed { get; set; }
        public List<string> FailedReasons { get; set; } = new List<string>();
        public string Message { get; set; }
    }

    public class GetAtomTagsResponse
    {
        public string AtomId { get; set; }
        public List<string> Tags { get; set; } = new List<string>();
        public int TagCount { get; set; }
        public string Message { get; set; }
    }

    public class BatchArchiveAtomsResponse
    {
        public List<AtomResponse> UpdatedAtoms { get; set; }

        public List<string> Errors { get; set; }

        public bool Success { get; set; }
    }

    public class BatchDeleteAtomsResponse
    {
        public List<AtomResponse> DeletedAtoms { get; set; }

        public List<string> Errors { get; set; }

        public bool Success { get; set; }
    }

    public class ExportAtomResponse
    {
        public string FileName { get; set; }
        public string FileBase64 { get; set; }
        public string ContentType { get; set; }
        public string Url { get; set; } // For Google Docs export
    }
}