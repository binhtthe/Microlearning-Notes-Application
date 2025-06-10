using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;
using Common.Models;

namespace Common.Responses;

public class AtomResponses
{
    public class GetAllAtomsResponse
    {
        [JsonPropertyName("atoms")]
        public List<AtomResponse> Atoms { get; set; } = new List<AtomResponse>();
        
        [JsonPropertyName("totalCount")]
        public int TotalCount { get; set; }
    }

    public class AtomResponse
    {
        [JsonPropertyName("atomId")]
        public string AtomId { get; set; }
        
        [JsonPropertyName("userId")]
        public string UserId { get; set; }
        
        [JsonPropertyName("noteId")]
        public string NoteId { get; set; }
        
        [JsonPropertyName("title")]
        public string Title { get; set; } // Added title field
        
        [JsonPropertyName("content")]
        public string Content { get; set; }
        
        [JsonPropertyName("type")]
        public string Type { get; set; }
        
        [JsonPropertyName("importanceScore")]
        public decimal? ImportanceScore { get; set; }
        
        [JsonPropertyName("difficultyScore")]
        public decimal? DifficultyScore { get; set; }
        
        [JsonPropertyName("currentInterval")]
        public int CurrentInterval { get; set; }
        
        [JsonPropertyName("easeFactor")]
        public decimal EaseFactor { get; set; }
        
        [JsonPropertyName("reviewCount")]
        public int ReviewCount { get; set; }
        
        [JsonPropertyName("nextReviewDate")]
        public string NextReviewDate { get; set; }
        
        [JsonPropertyName("lastReviewDate")]
        public string LastReviewDate { get; set; }
        
        [JsonPropertyName("tags")]
        public List<string> Tags { get; set; } = new List<string>();
        
        [JsonPropertyName("createdAt")]
        public DateTime CreatedAt { get; set; }
        
        [JsonPropertyName("updatedAt")]
        public DateTime? UpdatedAt { get; set; }
        
        [JsonPropertyName("isArchived")]
        public bool IsArchived { get; set; }
    }

    public class CreateAtomResponse
    {
        [JsonPropertyName("atom")]
        public AtomResponse Atom { get; set; }
        
        [JsonPropertyName("message")]
        public string Message { get; set; }
    }

    public class UpdateAtomResponse
    {
        [JsonPropertyName("atom")]
        public AtomResponse Atom { get; set; }
        
        [JsonPropertyName("message")]
        public string Message { get; set; }
    }

    public class DeleteAtomResponse
    {
        [JsonPropertyName("success")]
        public bool Success { get; set; }
        
        [JsonPropertyName("message")]
        public string Message { get; set; }
    }

    public class ExtractAtomsResponse
    {
        [JsonPropertyName("success")]
        public bool Success { get; set; }
        
        [JsonPropertyName("extractedAtoms")]
        public List<AtomResponse> ExtractedAtoms { get; set; } = new List<AtomResponse>();
        
        [JsonPropertyName("totalConcepts")]
        public int TotalConcepts { get; set; }
        
        [JsonPropertyName("originalCount")]
        public int OriginalCount { get; set; }
        
        [JsonPropertyName("mergedCount")]
        public int MergedCount { get; set; }
        
        [JsonPropertyName("concepts")]
        public List<ExtractedConcept> Concepts { get; set; } = new List<ExtractedConcept>();
        
        [JsonPropertyName("warnings")]
        public List<string> Warnings { get; set; } = new List<string>();
        
        [JsonPropertyName("message")]
        public string Message { get; set; }
        
        [JsonPropertyName("error")]
        public string Error { get; set; }
    }

    public class ExtractedConcept
    {
        [JsonPropertyName("title")]
        public string Title { get; set; }
        
        [JsonPropertyName("summary")]
        public string Summary { get; set; }
        
        [JsonPropertyName("keywords")]
        public List<string> Keywords { get; set; } = new List<string>();
        
        [JsonPropertyName("importance")]
        public string Importance { get; set; } = "medium";
        
        [JsonPropertyName("difficulty")]
        public string Difficulty { get; set; } = "medium";
        
        [JsonPropertyName("mergedFromCount")]
        public int? MergedFromCount { get; set; }
    }

    public class SaveExtractedAtomsResponse
    {
        [JsonPropertyName("success")]
        public bool Success { get; set; }
        
        [JsonPropertyName("savedAtoms")]
        public List<AtomResponse> SavedAtoms { get; set; } = new List<AtomResponse>();
        
        [JsonPropertyName("totalRequested")]
        public int TotalRequested { get; set; }
        
        [JsonPropertyName("totalSaved")]
        public int TotalSaved { get; set; }
        
        [JsonPropertyName("totalFailed")]
        public int TotalFailed { get; set; }
        
        [JsonPropertyName("failedReasons")]
        public List<string> FailedReasons { get; set; } = new List<string>();
        
        [JsonPropertyName("message")]
        public string Message { get; set; }
    }

    public class BatchArchiveAtomsResponse
    {
        [JsonPropertyName("updatedAtoms")]
        public List<AtomResponse> UpdatedAtoms { get; set; }
        
        [JsonPropertyName("errors")]
        public List<string> Errors { get; set; }
        
        [JsonPropertyName("success")]
        public bool Success { get; set; }
    }
}