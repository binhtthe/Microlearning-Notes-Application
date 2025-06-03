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
        public string Content { get; set; }
        public string Type { get; set; }
        public decimal? ImportanceScore { get; set; }
        public decimal? DifficultyScore { get; set; }
        public int CurrentInterval { get; set; }
        public decimal EaseFactor { get; set; }
        public int ReviewCount { get; set; }
        public string NextReviewDate { get; set; }
        public string LastReviewDate { get; set; }
        public List<string> Tags { get; set; } = new List<string>();
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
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
}