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
using Amazon.S3;
using Amazon.S3.Model;
using System.IO.Compression;
using Directory = System.IO.Directory;

namespace NoteManagementFunction.Services
{
    public class LuceneSearchService
    {
        private readonly string _indexPath;
        private readonly string _bucketName;
        private readonly string _indexPrefix;
        private readonly IAmazonS3 _s3Client;
        private const LuceneVersion AppLuceneVersion = LuceneVersion.LUCENE_48;
        private static bool _isInitialized = false;
        private static readonly object _lock = new object();

        public LuceneSearchService(string indexPath, string bucketName, string indexPrefix)
        {
            _indexPath = indexPath;
            _bucketName = bucketName;
            _indexPrefix = indexPrefix;
            _s3Client = new AmazonS3Client();
            Console.WriteLine($"[DEBUG] Initializing LuceneSearchService with path: {_indexPath}, bucket: {_bucketName}, prefix: {_indexPrefix}");
            
            try
            {
                // Ensure directory exists
                if (!Directory.Exists(_indexPath))
                {
                    Console.WriteLine($"[DEBUG] Creating directory: {_indexPath}");
                    Directory.CreateDirectory(_indexPath);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to initialize LuceneSearchService: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        private async Task<bool> IndexExistsInS3()
        {
            try
            {
                var request = new ListObjectsV2Request
                {
                    BucketName = _bucketName,
                    Prefix = _indexPrefix
                };

                var response = await _s3Client.ListObjectsV2Async(request);
                return response.S3Objects.Any();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to check if index exists in S3: {ex.Message}");
                return false;
            }
        }

        private async Task UploadIndexToS3()
        {
            try
            {
                Console.WriteLine("[DEBUG] Uploading index to S3");
                var zipPath = Path.Combine(Path.GetTempPath(), "lucene-index.zip");
                
                // Create zip file
                if (File.Exists(zipPath))
                {
                    File.Delete(zipPath);
                }
                ZipFile.CreateFromDirectory(_indexPath, zipPath);

                // Upload to S3
                var putRequest = new PutObjectRequest
                {
                    BucketName = _bucketName,
                    Key = $"{_indexPrefix}/lucene-index.zip",
                    FilePath = zipPath
                };

                await _s3Client.PutObjectAsync(putRequest);
                Console.WriteLine("[DEBUG] Successfully uploaded index to S3");

                // Clean up
                File.Delete(zipPath);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to upload index to S3: {ex.Message}");
                throw;
            }
        }

        private async Task DownloadIndexFromS3()
        {
            try
            {
                Console.WriteLine("[DEBUG] Downloading index from S3");
                var zipPath = Path.Combine(Path.GetTempPath(), "lucene-index.zip");

                // Download from S3
                var getRequest = new GetObjectRequest
                {
                    BucketName = _bucketName,
                    Key = $"{_indexPrefix}/lucene-index.zip"
                };

                using (var response = await _s3Client.GetObjectAsync(getRequest))
                using (var responseStream = response.ResponseStream)
                using (var fileStream = File.Create(zipPath))
                {
                    await responseStream.CopyToAsync(fileStream);
                }

                // Extract zip file
                if (Directory.Exists(_indexPath))
                {
                    Directory.Delete(_indexPath, true);
                }
                Directory.CreateDirectory(_indexPath);
                ZipFile.ExtractToDirectory(zipPath, _indexPath);
                Console.WriteLine("[DEBUG] Successfully downloaded and extracted index from S3");

                // Clean up
                File.Delete(zipPath);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to download index from S3: {ex.Message}");
                throw;
            }
        }

        private async Task InitializeIndex()
        {
            lock (_lock)
            {
                if (_isInitialized)
                {
                    Console.WriteLine("[DEBUG] Index already initialized");
                    return;
                }
            }

            try
            {
                Console.WriteLine("[DEBUG] Starting index initialization");
                
                // Check if index exists in S3
                var existsInS3 = await IndexExistsInS3();
                
                if (existsInS3)
                {
                    Console.WriteLine("[DEBUG] Index exists in S3, downloading...");
                    await DownloadIndexFromS3();
                }
                else
                {
                    Console.WriteLine("[DEBUG] Index does not exist in S3, creating new index");
                    using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                    using var directory = FSDirectory.Open(_indexPath);
                    using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));
                    writer.Commit();
                    Console.WriteLine("[DEBUG] New index created successfully");
                }

                lock (_lock)
                {
                    _isInitialized = true;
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
                Console.WriteLine($"[DEBUG] Note title: {note.Title}");
                Console.WriteLine($"[DEBUG] Note content: {note.Content}");
                Console.WriteLine($"[DEBUG] Note tags: {string.Join(", ", note.Tags ?? new HashSet<string>())}");

                await InitializeIndex();

                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);
                using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

                var doc = new Document
                {
                    // Use StringField for id and userId for exact match
                    new StringField("id", note.NoteId, Field.Store.YES),
                    new StringField("userId", note.UserId, Field.Store.YES),

                    // Use TextField for fields you want full-text search - preserve case
                    new TextField("title", note.Title ?? "", Field.Store.YES),
                    new TextField("content", note.Content ?? "", Field.Store.YES),

                    // Store metadata
                    new StringField("createdAt", note.CreatedAt.ToString("o"), Field.Store.YES),
                    new StringField("updatedAt", note.UpdatedAt.ToString("o"), Field.Store.YES),
                    new StringField("isArchived", note.IsArchived.ToString().ToLowerInvariant(), Field.Store.YES)
                };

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

                // Optional: verify index
                using var reader = DirectoryReader.Open(directory);
                Console.WriteLine($"[DEBUG] Total documents in index: {reader.NumDocs}");

                // Upload updated index to S3
                await UploadIndexToS3();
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

                await InitializeIndex();

                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);

                if (!DirectoryReader.IndexExists(directory))
                {
                    Console.WriteLine("[WARN] Index does not exist, returning empty results");
                    return new List<Note>();
                }

                using var reader = DirectoryReader.Open(directory);
                var searcher = new IndexSearcher(reader);

                var queryBuilder = new BooleanQuery();

                // Filter: userId
                queryBuilder.Add(new TermQuery(new Term("userId", userId)), Occur.MUST);

                // Filter: isArchived (convert to lowercase to match index)
                queryBuilder.Add(new TermQuery(new Term("isArchived", includeArchived.ToString().ToLowerInvariant())), Occur.MUST);

                // Parse user query across multiple fields
                if (!string.IsNullOrWhiteSpace(query))
                {
                    var parser = new MultiFieldQueryParser(AppLuceneVersion, new[] { "title", "content", "tags" }, analyzer);
                    var parsedQuery = parser.Parse(query);
                    queryBuilder.Add(parsedQuery, Occur.MUST);
                }

                Console.WriteLine($"[DEBUG] Executing search with query: {queryBuilder}");
                var hits = searcher.Search(queryBuilder, page * pageSize).ScoreDocs;
                Console.WriteLine($"[DEBUG] Found {hits.Length} results");

                var results = new List<Note>();

                for (int i = (page - 1) * pageSize; i < Math.Min(hits.Length, page * pageSize); i++)
                {
                    var hit = hits[i];
                    var doc = searcher.Doc(hit.Doc);
                    Console.WriteLine($"[DEBUG] Processing result {i + 1}: Score={hit.Score}, NoteId={doc.Get("id")}");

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

                Console.WriteLine($"[DEBUG] Total documents in index: {reader.NumDocs}");
                var fields = new HashSet<string>();
                for (int i = 0; i < reader.NumDocs; i++)
                {
                    var doc = reader.Document(i);
                    foreach (var field in doc.Fields)
                    {
                        fields.Add(field.Name);
                    }
                }
                Console.WriteLine($"[DEBUG] Index fields: {string.Join(", ", fields)}");

                if (reader.NumDocs > 0)
                {
                    var firstDoc = reader.Document(0);
                    Console.WriteLine("[DEBUG] First document content:");
                    Console.WriteLine($"[DEBUG] Title: {firstDoc.Get("title")}");
                    Console.WriteLine($"[DEBUG] Content: {firstDoc.Get("content")}");
                    Console.WriteLine($"[DEBUG] Tags: {string.Join(", ", firstDoc.GetFields("tags").Select(f => f.GetStringValue()))}");
                    Console.WriteLine($"[DEBUG] isArchived: {firstDoc.Get("isArchived")}");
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
                await InitializeIndex();
                
                using var analyzer = new StandardAnalyzer(AppLuceneVersion);
                using var directory = FSDirectory.Open(_indexPath);
                using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

                writer.DeleteDocuments(new Term("id", noteId));
                writer.Commit();
                Console.WriteLine($"[DEBUG] Successfully deleted note from index: {noteId}");

                // Upload updated index to S3
                await UploadIndexToS3();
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