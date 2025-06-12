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
            System.IO.Directory.CreateDirectory(_indexPath);
        }

        public async Task IndexNoteAsync(Note note)
        {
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
        }

        public async Task<List<Note>> SearchAsync(string query, string userId, bool includeArchived = false, int page = 1, int pageSize = 20)
        {
            using var analyzer = new StandardAnalyzer(AppLuceneVersion);
            using var directory = FSDirectory.Open(_indexPath);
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

            return results;
        }

        public async Task DeleteNoteFromIndexAsync(string noteId)
        {
            using var analyzer = new StandardAnalyzer(AppLuceneVersion);
            using var directory = FSDirectory.Open(_indexPath);
            using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

            writer.DeleteDocuments(new Term("id", noteId));
            writer.Commit();
        }
    }
} 