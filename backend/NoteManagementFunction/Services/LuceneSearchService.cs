using Lucene.Net.Analysis.Standard;
using Lucene.Net.Documents;
using Lucene.Net.Index;
using Lucene.Net.Search;
using Lucene.Net.Store;
using Lucene.Net.Util;
using Lucene.Net.QueryParsers.Classic;
using Common.Models;
using System.Text;
using System.Collections.Generic;

namespace NoteManagementFunction.Services
{
    public class LuceneSearchService
    {
        private readonly string _indexPath;
        private const LuceneVersion AppLuceneVersion = LuceneVersion.LUCENE_48;

        public LuceneSearchService(string indexPath)
        {
            _indexPath = indexPath;
            Console.WriteLine($"[DEBUG] Initializing LuceneSearchService with path: {_indexPath}");
            
            try
            {
                // Ensure directory exists
                if (!System.IO.Directory.Exists(_indexPath))
                {
                    Console.WriteLine($"[DEBUG] Creating directory: {_indexPath}");
                    System.IO.Directory.CreateDirectory(_indexPath);
                }
                
                // Initialize index if it doesn't exist
                InitializeIndex();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to initialize LuceneSearchService: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        private void InitializeIndex()
        {
            try
            {
                Console.WriteLine("[DEBUG] Starting index initialization");
                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);
                
                // Check if index exists
                if (!DirectoryReader.IndexExists(directory))
                {
                    Console.WriteLine("[DEBUG] Index does not exist, creating new index");
                    using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));
                    writer.Commit();
                    Console.WriteLine("[DEBUG] New index created successfully");
                }
                else
                {
                    Console.WriteLine("[DEBUG] Existing index found");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to initialize index: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task IndexNoteAsync(Note note)
        {
            try
            {
                Console.WriteLine($"[DEBUG] Indexing note: {note.NoteId}");
                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);
                using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

                var doc = new Document
                {
                    new TextField("id", note.NoteId, Field.Store.YES),
                    new TextField("title", note.Title ?? "", Field.Store.YES),
                    new TextField("content", note.Content ?? "", Field.Store.YES),
                    new TextField("userId", note.UserId, Field.Store.YES),
                    new StringField("createdAt", note.CreatedAt.ToString("o"), Field.Store.YES),
                    new StringField("updatedAt", note.UpdatedAt.ToString("o"), Field.Store.YES),
                    new StringField("isArchived", note.IsArchived.ToString(), Field.Store.YES)
                };

                // Add tags as a separate field
                if (note.Tags != null && note.Tags.Any())
                {
                    foreach (var tag in note.Tags)
                    {
                        doc.Add(new TextField("tags", tag, Field.Store.YES));
                    }
                }

                writer.UpdateDocument(new Term("id", note.NoteId), doc);
                writer.Commit();
                Console.WriteLine($"[DEBUG] Successfully indexed note: {note.NoteId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to index note {note.NoteId}: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task<List<Note>> SearchAsync(string query, string userId, bool includeArchived = false, int page = 1, int pageSize = 20)
        {
            try
            {
                Console.WriteLine($"[DEBUG] Starting search with query: {query}, userId: {userId}");
                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);

                // Check if index exists
                if (!DirectoryReader.IndexExists(directory))
                {
                    Console.WriteLine("[WARN] Index does not exist, returning empty results");
                    return new List<Note>();
                }

                using var reader = DirectoryReader.Open(directory);
                var searcher = new IndexSearcher(reader);

                var queryParser = new MultiFieldQueryParser(AppLuceneVersion, new[] { "title", "content", "tags" }, analyzer);
                var searchQuery = queryParser.Parse(query);

                var userFilter = new TermQuery(new Term("userId", userId));
                var archivedFilter = new TermQuery(new Term("isArchived", includeArchived.ToString()));

                var combinedQuery = new BooleanQuery
                {
                    { searchQuery, Occur.MUST },
                    { userFilter, Occur.MUST },
                    { archivedFilter, Occur.MUST }
                };

                var hits = searcher.Search(combinedQuery, page * pageSize).ScoreDocs;
                Console.WriteLine($"[DEBUG] Found {hits.Length} results");
                
                var results = new List<Note>();

                for (int i = (page - 1) * pageSize; i < Math.Min(hits.Length, page * pageSize); i++)
                {
                    var hit = hits[i];
                    var doc = searcher.Doc(hit.Doc);
                    
                    var note = new Note
                    {
                        NoteId = doc.Get("id"),
                        Title = doc.Get("title"),
                        Content = doc.Get("content"),
                        UserId = doc.Get("userId"),
                        CreatedAt = DateTime.Parse(doc.Get("createdAt")),
                        UpdatedAt = DateTime.Parse(doc.Get("updatedAt")),
                        IsArchived = bool.Parse(doc.Get("isArchived")),
                        Tags = new HashSet<string>(doc.GetFields("tags").Select(f => f.GetStringValue()))
                    };

                    results.Add(note);
                }

                Console.WriteLine($"[DEBUG] Returning {results.Count} results for page {page}");
                return results;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Search failed: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task DeleteNoteFromIndexAsync(string noteId)
        {
            try
            {
                Console.WriteLine($"[DEBUG] Deleting note from index: {noteId}");
                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);
                using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

                writer.DeleteDocuments(new Term("id", noteId));
                writer.Commit();
                Console.WriteLine($"[DEBUG] Successfully deleted note from index: {noteId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to delete note {noteId} from index: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }
    }
} 