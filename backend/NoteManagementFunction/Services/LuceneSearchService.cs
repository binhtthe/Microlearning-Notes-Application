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
using Lucene.Net.Analysis.Phonetic;
using Lucene.Net.Analysis;
using Lucene.Net.Analysis.Core;
using Lucene.Net.Analysis.Miscellaneous;
using Lucene.Net.Analysis.Util;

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
                Console.WriteLine($"[DEBUG] IndexExistsInS3: bucket={_bucketName}, prefix={_indexPrefix}");
                if (string.IsNullOrEmpty(_bucketName) || string.IsNullOrEmpty(_indexPrefix))
                {
                    Console.WriteLine($"[ERROR] Bucket or prefix is null or empty! bucket={_bucketName}, prefix={_indexPrefix}");
                }
                var request = new ListObjectsV2Request
                {
                    BucketName = _bucketName,
                    Prefix = _indexPrefix
                };

                var response = await _s3Client.ListObjectsV2Async(request);
                if (response.S3Objects == null)
                {
                    Console.WriteLine("[ERROR] response.S3Objects is null!");
                    return false;
                }
                return response.S3Objects.Any();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to check if index exists in S3: {ex.Message}");
                Console.WriteLine($"[ERROR] S3 params: bucket={_bucketName}, prefix={_indexPrefix}");
                return false;
            }
        }

        private async Task UploadIndexToS3()
        {
            try
            {
                Console.WriteLine($"[DEBUG] Uploading index to S3: bucket={_bucketName}, prefix={_indexPrefix}");
                var zipPath = Path.Combine(Path.GetTempPath(), "lucene-index.zip");
                
                // Create zip file
                if (File.Exists(zipPath))
                {
                    File.Delete(zipPath);
                }
                ZipFile.CreateFromDirectory(_indexPath, zipPath);

                var s3Key = $"{_indexPrefix}/lucene-index.zip";
                Console.WriteLine($"[DEBUG] S3 PutObject: bucket={_bucketName}, key={s3Key}, file={zipPath}");
                // Upload to S3
                var putRequest = new PutObjectRequest
                {
                    BucketName = _bucketName,
                    Key = s3Key,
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
                Console.WriteLine($"[ERROR] S3 params: bucket={_bucketName}, prefix={_indexPrefix}");
                throw;
            }
        }

        private async Task DownloadIndexFromS3()
        {
            try
            {
                Console.WriteLine($"[DEBUG] Downloading index from S3: bucket={_bucketName}, prefix={_indexPrefix}");
                var zipPath = Path.Combine(Path.GetTempPath(), "lucene-index.zip");

                var s3Key = $"{_indexPrefix}/lucene-index.zip";
                Console.WriteLine($"[DEBUG] S3 GetObject: bucket={_bucketName}, key={s3Key} -> {zipPath}");
                // Download from S3
                var getRequest = new GetObjectRequest
                {
                    BucketName = _bucketName,
                    Key = s3Key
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
                Console.WriteLine($"[ERROR] S3 params: bucket={_bucketName}, prefix={_indexPrefix}");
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

        public async Task IndexNoteAsync(Note note, string analyzerType = "standard")
        {
            try
            {
                Console.WriteLine($"[DEBUG] Indexing note: {note.NoteId}");
                Console.WriteLine($"[DEBUG] Note title: {note.Title}");
                Console.WriteLine($"[DEBUG] Note content: {note.Content}");
                Console.WriteLine($"[DEBUG] Note tags: {string.Join(", ", note.Tags ?? new HashSet<string>())}");

                // Validate note properties
                if (note == null)
                {
                    throw new ArgumentNullException(nameof(note), "Note cannot be null");
                }

                if (string.IsNullOrWhiteSpace(note.NoteId))
                {
                    throw new ArgumentException("NoteId cannot be null or empty", nameof(note));
                }

                if (string.IsNullOrWhiteSpace(note.UserId))
                {
                    throw new ArgumentException("UserId cannot be null or empty", nameof(note));
                }

                Console.WriteLine("[DEBUG] Note validation passed");

                await InitializeIndex();
                Console.WriteLine("[DEBUG] Index initialized for indexing");

                using var analyzer = CreateAnalyzer("standard");
                using var directory = FSDirectory.Open(_indexPath);
                using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

                Console.WriteLine("[DEBUG] Creating Lucene document");
                var doc = new Document();

                // Use StringField for id and userId for exact match
                Console.WriteLine($"[DEBUG] Adding id field: {note.NoteId}");
                doc.Add(new StringField("id", note.NoteId, Field.Store.YES));
                
                Console.WriteLine($"[DEBUG] Adding userId field: {note.UserId}");
                doc.Add(new StringField("userId", note.UserId, Field.Store.YES));

                // Standard fields
                Console.WriteLine($"[DEBUG] Adding title field: {note.Title ?? ""}");
                doc.Add(new TextField("title", note.Title ?? "", Field.Store.YES));
                
                Console.WriteLine($"[DEBUG] Adding content field (length: {(note.Content ?? "").Length})");
                doc.Add(new TextField("content", note.Content ?? "", Field.Store.YES));

                // Phonetic fields
                var phoneticAnalyzer = CreateAnalyzer("phonetic");
                using (var titleReader = new System.IO.StringReader(note.Title ?? ""))
                using (var titleTokenStream = phoneticAnalyzer.GetTokenStream("title_phonetic", titleReader))
                {
                    titleTokenStream.Reset();
                    var titlePhonetic = new System.Text.StringBuilder();
                    var titleTermAttr = titleTokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                    while (titleTokenStream.IncrementToken())
                    {
                        titlePhonetic.Append(titleTermAttr.ToString() + " ");
                    }
                    titleTokenStream.End();
                    doc.Add(new TextField("title_phonetic", titlePhonetic.ToString().Trim(), Field.Store.YES));
                }
                using (var contentReader = new System.IO.StringReader(note.Content ?? ""))
                using (var contentTokenStream = phoneticAnalyzer.GetTokenStream("content_phonetic", contentReader))
                {
                    contentTokenStream.Reset();
                    var contentPhonetic = new System.Text.StringBuilder();
                    var contentTermAttr = contentTokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                    while (contentTokenStream.IncrementToken())
                    {
                        contentPhonetic.Append(contentTermAttr.ToString() + " ");
                    }
                    contentTokenStream.End();
                    doc.Add(new TextField("content_phonetic", contentPhonetic.ToString().Trim(), Field.Store.YES));
                }

                // Store metadata
                var createdAtStr = note.CreatedAt.ToString("o");
                var updatedAtStr = note.UpdatedAt?.ToString("o") ?? ""; // Handle nullable UpdatedAt
                var isArchivedStr = note.IsArchived.ToString().ToLowerInvariant();

                Console.WriteLine($"[DEBUG] Adding createdAt field: {createdAtStr}");
                doc.Add(new StringField("createdAt", createdAtStr, Field.Store.YES));

                Console.WriteLine($"[DEBUG] Adding updatedAt field: {updatedAtStr}");
                doc.Add(new StringField("updatedAt", updatedAtStr, Field.Store.YES));
                
                Console.WriteLine($"[DEBUG] Adding isArchived field: {isArchivedStr}");
                doc.Add(new StringField("isArchived", isArchivedStr, Field.Store.YES));

                // Tags (standard and phonetic)
                if (note.Tags != null && note.Tags.Any())
                {
                    Console.WriteLine($"[DEBUG] Adding {note.Tags.Count} tags");
                    foreach (var tag in note.Tags)
                    {
                        if (!string.IsNullOrWhiteSpace(tag))
                        {
                            Console.WriteLine($"[DEBUG] Adding tag: {tag}");
                            doc.Add(new TextField("tags", tag, Field.Store.YES));
                            // Phonetic tag
                            using (var tagReader = new System.IO.StringReader(tag))
                            using (var tagTokenStream = phoneticAnalyzer.GetTokenStream("tags_phonetic", tagReader))
                            {
                                tagTokenStream.Reset();
                                var tagPhonetic = new System.Text.StringBuilder();
                                var tagTermAttr = tagTokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                                while (tagTokenStream.IncrementToken())
                                {
                                    tagPhonetic.Append(tagTermAttr.ToString() + " ");
                                }
                                tagTokenStream.End();
                                doc.Add(new TextField("tags_phonetic", tagPhonetic.ToString().Trim(), Field.Store.YES));
                            }
                        }
                    }
                }
                else
                {
                    Console.WriteLine("[DEBUG] No tags to add");
                }

                Console.WriteLine("[DEBUG] Updating document in index");
                writer.UpdateDocument(new Term("id", note.NoteId), doc);
                writer.Commit();
                Console.WriteLine($"[DEBUG] Successfully indexed note: {note.NoteId}");

                // Optional: verify index
                using var reader = DirectoryReader.Open(directory);
                Console.WriteLine($"[DEBUG] Total documents in index: {reader.NumDocs}");

                // Upload updated index to S3
                await UploadIndexToS3();
                Console.WriteLine("[DEBUG] Index uploaded to S3");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to index note {note?.NoteId}: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task<List<Note>> SearchAsync(string query, string userId, bool includeArchived = false, int page = 1, int pageSize = 20, string searchType = "basic")
        {
            try
            {
                Console.WriteLine($"[DEBUG] Starting search with query: '{query}', userId: '{userId}', includeArchived: {includeArchived}, page: {page}, pageSize: {pageSize}");

                // Validate input parameters
                if (string.IsNullOrWhiteSpace(userId))
                {
                    Console.WriteLine("[ERROR] userId cannot be null or empty");
                    throw new ArgumentException("userId cannot be null or empty", nameof(userId));
                }

                Console.WriteLine("[DEBUG] Input validation passed");

                await InitializeIndex();
                Console.WriteLine("[DEBUG] Index initialized");

                using var analyzer = CreateAnalyzer(searchType);
                using var directory = FSDirectory.Open(_indexPath);

                if (!DirectoryReader.IndexExists(directory))
                {
                    Console.WriteLine("[WARN] Index does not exist, returning empty results");
                    return new List<Note>();
                }

                using var reader = DirectoryReader.Open(directory);
                var searcher = new IndexSearcher(reader);
                Console.WriteLine($"[DEBUG] Opened index with {reader.NumDocs} documents");

                var queryBuilder = new BooleanQuery();

                // Filter: userId
                Console.WriteLine($"[DEBUG] Adding userId filter: '{userId}'");
                var userIdTerm = new Term("userId", userId);
                var userIdQuery = new TermQuery(userIdTerm);
                queryBuilder.Add(userIdQuery, Occur.MUST);
                Console.WriteLine("[DEBUG] Added userId filter successfully");

                // Filter: isArchived (convert to lowercase to match index)
                var isArchivedValue = includeArchived.ToString().ToLowerInvariant();
                Console.WriteLine($"[DEBUG] Adding isArchived filter: '{isArchivedValue}'");
                var isArchivedTerm = new Term("isArchived", isArchivedValue);
                var isArchivedQuery = new TermQuery(isArchivedTerm);
                queryBuilder.Add(isArchivedQuery, Occur.MUST);
                Console.WriteLine("[DEBUG] Added isArchived filter successfully");

                // Parse user query across multiple fields
                if (!string.IsNullOrWhiteSpace(query))
                {
                    string[] fields;
                    if (searchType == "phonetic")
                        fields = new[] { "title_phonetic", "content_phonetic", "tags_phonetic" };
                    else
                        fields = new[] { "title", "content", "tags" };
                    var parser = new MultiFieldQueryParser(AppLuceneVersion, fields, analyzer);
                    var parsedQuery = parser.Parse(query);
                    queryBuilder.Add(parsedQuery, Occur.MUST);
                }
                else
                {
                    Console.WriteLine("[DEBUG] No user query provided, skipping query parsing");
                }

                Console.WriteLine($"[DEBUG] Final query: {queryBuilder}");
                var hits = searcher.Search(queryBuilder, page * pageSize).ScoreDocs;
                Console.WriteLine($"[DEBUG] Found {hits.Length} results");

                var results = new List<Note>();

                for (int i = (page - 1) * pageSize; i < Math.Min(hits.Length, page * pageSize); i++)
                {
                    var hit = hits[i];
                    var doc = searcher.Doc(hit.Doc);
                    Console.WriteLine($"[DEBUG] Processing result {i + 1}: Score={hit.Score}, NoteId={doc.Get("id")}");

                    var createdAtStr = doc.Get("createdAt");
                    var updatedAtStr = doc.Get("updatedAt");
                    DateTime createdAt = DateTime.MinValue;
                    DateTime? updatedAt = null;
                    if (!string.IsNullOrEmpty(createdAtStr) && DateTime.TryParse(createdAtStr, out var ca))
                        createdAt = ca;
                    if (!string.IsNullOrEmpty(updatedAtStr) && DateTime.TryParse(updatedAtStr, out var ua))
                        updatedAt = ua;

                    var note = new Note
                    {
                        NoteId = doc.Get("id"),
                        Title = doc.Get("title"),
                        Content = doc.Get("content"),
                        UserId = doc.Get("userId"),
                        CreatedAt = createdAt,
                        UpdatedAt = updatedAt,
                        IsArchived = bool.Parse(doc.Get("isArchived")),
                        Tags = new HashSet<string>(doc.GetFields("tags").Select(f => f.GetStringValue()))
                    };

                    results.Add(note);
                }

                Console.WriteLine($"[DEBUG] Total documents in index: {reader.NumDocs}");
                var indexFields = new HashSet<string>();
                for (int i = 0; i < reader.NumDocs; i++)
                {
                    var doc = reader.Document(i);
                    foreach (var field in doc.Fields)
                    {
                        indexFields.Add(field.Name);
                    }
                }
                Console.WriteLine($"[DEBUG] Index fields: {string.Join(", ", indexFields)}");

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

        private Analyzer CreateAnalyzer(string analyzerType)
        {
            if (analyzerType == "phonetic")
            {
                // DoubleMetaphone for phonetic search
                return Analyzer.NewAnonymous(createComponents: (fieldName, reader) =>
                {
                    var tokenizer = new StandardTokenizer(AppLuceneVersion, reader);
                    TokenStream tokenStream = tokenizer;
                    tokenStream = new LowerCaseFilter(AppLuceneVersion, tokenStream);
                    tokenStream = new DoubleMetaphoneFilter(tokenStream, 4, true);
                    return new TokenStreamComponents(tokenizer, tokenStream);
                });
            }
            // Default: StandardAnalyzer
            return new StandardAnalyzer(AppLuceneVersion);
        }

        // Index Atom (tương tự Note)
        public async Task IndexAtomAsync(Common.Models.Atom atom, string analyzerType = "standard")
        {
            if (atom == null) throw new ArgumentNullException(nameof(atom));
            if (string.IsNullOrWhiteSpace(atom.AtomId)) throw new ArgumentException("AtomId cannot be null or empty", nameof(atom));
            if (string.IsNullOrWhiteSpace(atom.UserId)) throw new ArgumentException("UserId cannot be null or empty", nameof(atom));

            await InitializeIndex();
            using var analyzer = CreateAnalyzer(analyzerType);
            using var directory = FSDirectory.Open(_indexPath);
            using var writer = new IndexWriter(directory, new IndexWriterConfig(AppLuceneVersion, analyzer));

            var doc = new Document();
            doc.Add(new StringField("id", atom.AtomId, Field.Store.YES));
            doc.Add(new StringField("userId", atom.UserId, Field.Store.YES));
            doc.Add(new TextField("title", atom.Title ?? "", Field.Store.YES));
            doc.Add(new TextField("content", atom.Content ?? "", Field.Store.YES));
            // Phonetic fields
            var phoneticAnalyzer = CreateAnalyzer("phonetic");
            using (var titleReader = new System.IO.StringReader(atom.Title ?? ""))
            using (var titleTokenStream = phoneticAnalyzer.GetTokenStream("title_phonetic", titleReader))
            {
                titleTokenStream.Reset();
                var titlePhonetic = new System.Text.StringBuilder();
                var titleTermAttr = titleTokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                while (titleTokenStream.IncrementToken())
                {
                    titlePhonetic.Append(titleTermAttr.ToString() + " ");
                }
                titleTokenStream.End();
                var titlePhoneticStr = titlePhonetic.ToString().Trim();
                Console.WriteLine($"[PHONETIC-INDEX] AtomId={atom.AtomId}, Title='{atom.Title}', TitlePhonetic='{titlePhoneticStr}'");
                doc.Add(new TextField("title_phonetic", titlePhoneticStr, Field.Store.YES));
            }
            using (var contentReader = new System.IO.StringReader(atom.Content ?? ""))
            using (var contentTokenStream = phoneticAnalyzer.GetTokenStream("content_phonetic", contentReader))
            {
                contentTokenStream.Reset();
                var contentPhonetic = new System.Text.StringBuilder();
                var contentTermAttr = contentTokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                while (contentTokenStream.IncrementToken())
                {
                    contentPhonetic.Append(contentTermAttr.ToString() + " ");
                }
                contentTokenStream.End();
                var contentPhoneticStr = contentPhonetic.ToString().Trim();
                Console.WriteLine($"[PHONETIC-INDEX] AtomId={atom.AtomId}, Content='{atom.Content}', ContentPhonetic='{contentPhoneticStr}'");
                doc.Add(new TextField("content_phonetic", contentPhoneticStr, Field.Store.YES));
            }
            // Tags
            if (atom.Tags != null && atom.Tags.Any())
            {
                foreach (var tag in atom.Tags)
                {
                    if (!string.IsNullOrWhiteSpace(tag))
                    {
                        doc.Add(new TextField("tags", tag, Field.Store.YES));
                        using (var tagReader = new System.IO.StringReader(tag))
                        using (var tagTokenStream = phoneticAnalyzer.GetTokenStream("tags_phonetic", tagReader))
                        {
                            tagTokenStream.Reset();
                            var tagPhonetic = new System.Text.StringBuilder();
                            var tagTermAttr = tagTokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                            while (tagTokenStream.IncrementToken())
                            {
                                tagPhonetic.Append(tagTermAttr.ToString() + " ");
                            }
                            tagTokenStream.End();
                            var tagPhoneticStr = tagPhonetic.ToString().Trim();
                            Console.WriteLine($"[PHONETIC-INDEX] AtomId={atom.AtomId}, Tag='{tag}', TagPhonetic='{tagPhoneticStr}'");
                            doc.Add(new TextField("tags_phonetic", tagPhoneticStr, Field.Store.YES));
                        }
                    }
                }
            }
            doc.Add(new StringField("createdAt", atom.CreatedAt.ToString("o"), Field.Store.YES));
            doc.Add(new StringField("updatedAt", atom.UpdatedAt?.ToString("o") ?? "", Field.Store.YES));
            doc.Add(new StringField("isArchived", atom.IsArchived.ToString().ToLowerInvariant(), Field.Store.YES));
            writer.UpdateDocument(new Term("id", atom.AtomId), doc);
            writer.Commit();
            await UploadIndexToS3();
        }

        // Search Atom (tương tự Note)
        public async Task<List<Common.Models.Atom>> SearchAtomsAsync(string query, string userId, bool includeArchived = false, int page = 1, int pageSize = 20, string searchType = "basic")
        {
            var results = new List<Common.Models.Atom>();
            await InitializeIndex();
            using var analyzer = CreateAnalyzer(searchType);
            using var directory = FSDirectory.Open(_indexPath);
            if (!DirectoryReader.IndexExists(directory)) return results;
            using var reader = DirectoryReader.Open(directory);
            Console.WriteLine($"[DEBUG] Lucene index has {reader.NumDocs} docs");
            for (int i = 0; i < reader.NumDocs; i++)
            {
                var doc = reader.Document(i);
                Console.WriteLine($"[DEBUG] Doc {i}: id={doc.Get("id")}, title={doc.Get("title")}, content={doc.Get("content")}, userId={doc.Get("userId")}, isArchived={doc.Get("isArchived")}");
            }
            var searcher = new IndexSearcher(reader);
            var queryBuilder = new BooleanQuery();
            queryBuilder.Add(new TermQuery(new Term("userId", userId)), Occur.MUST);
            queryBuilder.Add(new TermQuery(new Term("isArchived", includeArchived.ToString().ToLowerInvariant())), Occur.MUST);
            if (!string.IsNullOrWhiteSpace(query))
            {
                string[] fields = (searchType == "phonetic") ? new[] { "title_phonetic", "content_phonetic", "tags_phonetic" } : new[] { "title", "content", "tags" };
                var parser = new MultiFieldQueryParser(AppLuceneVersion, fields, analyzer);
                parser.DefaultOperator = Operator.OR;
                string searchQuery = query;
                if (searchType == "phonetic")
                {
                    // Chuyển query sang mã phonetic
                    var phoneticAnalyzer = CreateAnalyzer("phonetic");
                    using (var readerPhonetic = new System.IO.StringReader(query))
                    using (var tokenStream = phoneticAnalyzer.GetTokenStream("dummy", readerPhonetic))
                    {
                        tokenStream.Reset();
                        var phoneticBuilder = new System.Text.StringBuilder();
                        var termAttr = tokenStream.AddAttribute<Lucene.Net.Analysis.TokenAttributes.ICharTermAttribute>();
                        while (tokenStream.IncrementToken())
                        {
                            phoneticBuilder.Append(termAttr.ToString() + " ");
                        }
                        tokenStream.End();
                        var phoneticQuery = phoneticBuilder.ToString().Trim();
                        Console.WriteLine($"[PHONETIC-SEARCH] OriginalQuery='{query}', PhoneticQuery='{phoneticQuery}'");
                        searchQuery = phoneticQuery;
                    }
                }
                Console.WriteLine($"[PHONETIC-SEARCH] Query='{searchQuery}', Fields=[{string.Join(", ", fields)}], Analyzer={searchType}");
                var userQuery = parser.Parse(searchQuery);
                Console.WriteLine($"[PHONETIC-SEARCH] ParsedQuery='{userQuery}'");
                queryBuilder.Add(userQuery, Occur.MUST);
            }
            var topDocs = searcher.Search(queryBuilder, page * pageSize);
            var hits = topDocs.ScoreDocs.Skip((page - 1) * pageSize).Take(pageSize);
            foreach (var hit in hits)
            {
                var doc = searcher.Doc(hit.Doc);
                var atom = new Common.Models.Atom
                {
                    AtomId = doc.Get("id"),
                    UserId = doc.Get("userId"),
                    Title = doc.Get("title"),
                    Content = doc.Get("content"),
                    Tags = new HashSet<string>(doc.GetValues("tags")),
                    CreatedAt = DateTime.TryParse(doc.Get("createdAt"), out var ca) ? ca : DateTime.UtcNow,
                    UpdatedAt = DateTime.TryParse(doc.Get("updatedAt"), out var ua) ? ua : (DateTime?)null,
                    IsArchived = bool.TryParse(doc.Get("isArchived"), out var arch) && arch
                };
                results.Add(atom);
            }
            Console.WriteLine($"[PHONETIC-SEARCH] Query='{query}' found {results.Count} results");
            return results;
        }
    }
} 