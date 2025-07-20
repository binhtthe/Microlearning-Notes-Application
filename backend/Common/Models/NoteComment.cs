namespace Common.Models
{
    public class NoteComment
    {
        public string CommentId { get; set; }
        public string? ParentCommentId { get; set; } // Nếu là reply

        public string NoteId { get; set; }
        public string? AtomId { get; set; }

        public string Content { get; set; }
        public string AuthorName { get; set; }
        public string AuthorEmail { get; set; }

        public List<string>? AttachmentUrls { get; set; } = new();
        public DateTime CreatedAt { get; set; }

        public bool IsResolved { get; set; } = false;
        public string? ResolvedBy { get; set; } // AuthorEmail của người resolve
    }
}
