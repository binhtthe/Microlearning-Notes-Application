using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories
{
    public class NoteRepository : INoteRepository
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName = "Notes";

        public NoteRepository(IAmazonDynamoDB dynamoDb)
        {
            _dynamoDb = dynamoDb;
        }

        public async Task<Note> CreateAsync(Note note)
        {
            if (string.IsNullOrEmpty(note.NoteId))
            {
                note.NoteId = Guid.NewGuid().ToString();
            }

            var item = new Dictionary<string, AttributeValue>
            {
                ["NoteId"] = new AttributeValue { S = note.NoteId },
                ["UserId"] = new AttributeValue { S = note.UserId },
                ["Title"] = new AttributeValue { S = note.Title },
                ["Content"] = new AttributeValue { S = note.Content },
                ["Format"] = new AttributeValue { S = note.Format },
                ["CreatedAt"] = new AttributeValue { S = note.CreatedAt.ToString("o") }, // ISO 8601 string
                ["IsArchived"] = new AttributeValue { BOOL = note.IsArchived },
                ["IsDeleted"] = new AttributeValue { BOOL = note.IsDeleted },
                ["SourceType"] = new AttributeValue { S = note.SourceType ?? "manual" },
                ["QualityScore"] = new AttributeValue { N = note.QualityScore.ToString() },
                ["KnowledgeDensity"] = new AttributeValue { N = note.KnowledgeDensity.ToString() },
                ["WordCount"] = new AttributeValue { N = note.WordCount.ToString() },
                ["AtomCount"] = new AttributeValue { N = note.AtomCount.ToString() }
            };

            // Add UpdatedAt only if it has a value (null for newly created notes)
            if (note.UpdatedAt.HasValue)
            {
                item["UpdatedAt"] = new AttributeValue { S = note.UpdatedAt.Value.ToString("o") };
            }

            // Add DeletedAt only if it has a value
            if (note.DeletedAt.HasValue && note.DeletedAt.Value != DateTime.MinValue)
            {
                item["DeletedAt"] = new AttributeValue { S = note.DeletedAt.Value.ToString("o") };
            }

            // Only add Tags if the set is not empty (DynamoDB doesn't allow empty StringSets)
            if (note.Tags != null && note.Tags.Count > 0)
            {
                item["Tags"] = new AttributeValue { SS = note.Tags.ToList() };
            }

            if (!string.IsNullOrEmpty(note.SourceUrl))
            {
                item["SourceUrl"] = new AttributeValue { S = note.SourceUrl };
            }

            if (!string.IsNullOrEmpty(note.Mindmap))
            {
                item["Mindmap"] = new AttributeValue { S = note.Mindmap };
            }

            var request = new PutItemRequest
            {
                TableName = _tableName,
                Item = item
            };

            await _dynamoDb.PutItemAsync(request);
            return note;
        }

        public async Task<Note> GetByIdAsync(string noteId, string userId)
        {
            var request = new GetItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = noteId },
                    ["UserId"] = new AttributeValue { S = userId }
                }
            };

            var response = await _dynamoDb.GetItemAsync(request);

            if (!response.IsItemSet)
                return null;

            return MapFromDynamoDb(response.Item);
        }

        public async Task<Note> GetByIdAsync(string noteId)
        {
            Console.WriteLine($"[DEBUG] GetByIdAsync called with noteId: {noteId}");
            
            try
            {
                // Since NoteId is the Partition Key, we can query directly
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    KeyConditionExpression = "NoteId = :noteId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":noteId"] = new AttributeValue { S = noteId }
                    },
                    Limit = 1 // We only need one result
                };

                Console.WriteLine($"[DEBUG] Executing query on main table with NoteId: {noteId}");
                var response = await _dynamoDb.QueryAsync(request);
                Console.WriteLine($"[DEBUG] Query returned {response.Items.Count} items");
                
                if (response.Items.Count == 0)
                {
                    Console.WriteLine($"[WARNING] Note not found with NoteId: {noteId}");
                    return null;
                }

                var note = MapFromDynamoDb(response.Items[0]);
                Console.WriteLine($"[DEBUG] Successfully mapped note: {note.Title}");
                return note;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Error querying note: {ex.Message}");
                // Fallback to scan if needed
                return await GetByIdAsyncUsingScn(noteId);
            }
        }

        private async Task<Note> GetByIdAsyncUsingScn(string noteId)
        {
            Console.WriteLine($"[DEBUG] GetByIdAsyncUsingScn called with noteId: {noteId}");
            
            var allItems = new List<Dictionary<string, AttributeValue>>();
            Dictionary<string, AttributeValue> lastEvaluatedKey = null;
            int scanCount = 0;
            int totalScannedItems = 0;

            do
            {
                scanCount++;
                Console.WriteLine($"[DEBUG] Scan iteration #{scanCount}");
                
                var request = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = "NoteId = :noteId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":noteId"] = new AttributeValue { S = noteId }
                    },
                    Limit = 500 // Increase scan limit for better performance
                };

                // Handle pagination
                if (lastEvaluatedKey != null)
                {
                    request.ExclusiveStartKey = lastEvaluatedKey;
                }

                Console.WriteLine($"[DEBUG] Executing scan with filter: {request.FilterExpression}");
                var response = await _dynamoDb.ScanAsync(request);
                Console.WriteLine($"[DEBUG] Scan returned {response.Items.Count} items from {response.ScannedCount} scanned items");
                
                totalScannedItems += response.ScannedCount ?? 0;
                allItems.AddRange(response.Items);
                lastEvaluatedKey = response.LastEvaluatedKey;

                // If we found a match, we can stop scanning
                if (allItems.Count > 0)
                {
                    Console.WriteLine($"[DEBUG] Found matching note, stopping scan");
                    break;
                }

            } while (lastEvaluatedKey != null && scanCount < 20); // Increase max iterations

            Console.WriteLine($"[DEBUG] Total items found: {allItems.Count}, Total scanned: {totalScannedItems}");
            
            if (allItems.Count == 0)
            {
                Console.WriteLine($"[WARNING] Note not found with NoteId: {noteId}");
                return null;
            }

            var note = MapFromDynamoDb(allItems[0]);
            Console.WriteLine($"[DEBUG] Successfully mapped note: {note.Title}");
            return note;
        }

        public async Task<List<Note>> GetByUserIdAsync(string userId, bool includeArchived = false, bool includeDeleted = false)
        {
            Console.WriteLine($"[DEBUG] GetByUserIdAsync called with userId: {userId}, includeArchived: {includeArchived}, includeDeleted: {includeDeleted}");

            var allItems = new List<Dictionary<string, AttributeValue>>();
            Dictionary<string, AttributeValue> lastEvaluatedKey = null;

            // First try: Use GSI query for new notes with string CreatedAt
            do
            {
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "UserNotesIndex", // Use GSI instead of main table
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    }
                };

                // Build filter expression for both archived and deleted
                var filterExpressions = new List<string>();

                if (!includeArchived)
                {
                    filterExpressions.Add("(attribute_not_exists(IsArchived) OR IsArchived = :archived)");
                    request.ExpressionAttributeValues[":archived"] = new AttributeValue { BOOL = false };
                }

                if (!includeDeleted)
                {
                    filterExpressions.Add("(attribute_not_exists(IsDeleted) OR IsDeleted = :deleted)");
                    request.ExpressionAttributeValues[":deleted"] = new AttributeValue { BOOL = false };
                }

                if (filterExpressions.Count > 0)
                {
                    request.FilterExpression = string.Join(" AND ", filterExpressions);
                }

                if (lastEvaluatedKey != null)
                {
                    request.ExclusiveStartKey = lastEvaluatedKey;
                }

                Console.WriteLine($"[DEBUG] Executing DynamoDB GSI query with IndexName: {request.IndexName}");
                Console.WriteLine($"[DEBUG] FilterExpression: {request.FilterExpression}");
                var response = await _dynamoDb.QueryAsync(request);
                Console.WriteLine($"[DEBUG] GSI query returned {response.Items.Count} items");

                allItems.AddRange(response.Items);
                lastEvaluatedKey = response.LastEvaluatedKey;

            } while (lastEvaluatedKey != null);

            // Second try: Fallback to scan for legacy notes with number CreatedAt
            // This ensures we get ALL user notes regardless of CreatedAt format
            var legacyItems = await GetLegacyNotesByUserIdAsync(userId, includeArchived, includeDeleted);
            Console.WriteLine($"[DEBUG] Legacy scan found {legacyItems.Count} additional items");
            
            // Merge results and remove duplicates by NoteId
            allItems.AddRange(legacyItems);
            var uniqueItems = allItems
                .GroupBy(item => item["NoteId"].S)
                .Select(group => group.First())
                .ToList();

            Console.WriteLine($"[DEBUG] Total unique items retrieved: {uniqueItems.Count}");
            
            var notes = uniqueItems.Select(MapFromDynamoDb).ToList();
            Console.WriteLine($"[DEBUG] Successfully mapped {notes.Count} notes");
            
            return notes;
        }

        private async Task<List<Dictionary<string, AttributeValue>>> GetLegacyNotesByUserIdAsync(string userId, bool includeArchived, bool includeDeleted)
        {
            Console.WriteLine($"[DEBUG] GetLegacyNotesByUserIdAsync for userId: {userId}, includeArchived: {includeArchived}, includeDeleted: {includeDeleted}");
            
            var allItems = new List<Dictionary<string, AttributeValue>>();
            Dictionary<string, AttributeValue> lastEvaluatedKey = null;

            do
            {
                var scanRequest = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    }
                };

                // Build filter expression for both archived and deleted
                var filterExpressions = new List<string> { "UserId = :userId" };

                if (!includeArchived)
                {
                    filterExpressions.Add("(attribute_not_exists(IsArchived) OR IsArchived = :archived)");
                    scanRequest.ExpressionAttributeValues[":archived"] = new AttributeValue { BOOL = false };
                }

                if (!includeDeleted)
                {
                    filterExpressions.Add("(attribute_not_exists(IsDeleted) OR IsDeleted = :deleted)");
                    scanRequest.ExpressionAttributeValues[":deleted"] = new AttributeValue { BOOL = false };
                }

                scanRequest.FilterExpression = string.Join(" AND ", filterExpressions);

                if (lastEvaluatedKey != null)
                {
                    scanRequest.ExclusiveStartKey = lastEvaluatedKey;
                }

                Console.WriteLine($"[DEBUG] Legacy scan FilterExpression: {scanRequest.FilterExpression}");
                var response = await _dynamoDb.ScanAsync(scanRequest);
                Console.WriteLine($"[DEBUG] Legacy scan returned {response.Items.Count} items from {response.ScannedCount} scanned");
                
                allItems.AddRange(response.Items);
                lastEvaluatedKey = response.LastEvaluatedKey;

            } while (lastEvaluatedKey != null);

            return allItems;
        }

        public async Task<Note> UpdateAsync(Note note)
        {
            note.UpdatedAt = DateTime.UtcNow;

            var setExpressions = new List<string>();
            var removeExpressions = new List<string>();
            var expressionAttributeValues = new Dictionary<string, AttributeValue>();
            var expressionAttributeNames = new Dictionary<string, string>();

            // Title
            if (!string.IsNullOrEmpty(note.Title))
            {
                setExpressions.Add("Title = :title");
                expressionAttributeValues[":title"] = new AttributeValue { S = note.Title };
            }
            else
            {
                removeExpressions.Add("Title");
            }

            // Content
            if (!string.IsNullOrEmpty(note.Content))
            {
                setExpressions.Add("Content = :content");
                expressionAttributeValues[":content"] = new AttributeValue { S = note.Content };
            }
            else
            {
                removeExpressions.Add("Content");
            }

            // Format
            if (!string.IsNullOrEmpty(note.Format))
            {
                setExpressions.Add("#fmt = :format");
                expressionAttributeValues[":format"] = new AttributeValue { S = note.Format };
                expressionAttributeNames["#fmt"] = "Format";
            }
            else
            {
                removeExpressions.Add("Format");
            }

            // UpdatedAt
            setExpressions.Add("UpdatedAt = :updatedAt");
            expressionAttributeValues[":updatedAt"] = new AttributeValue { S = note.UpdatedAt.Value.ToString("o") }; // ISO 8601 format

            // QualityScore
            setExpressions.Add("QualityScore = :qualityScore");
            expressionAttributeValues[":qualityScore"] = new AttributeValue { N = note.QualityScore.ToString() };

            // KnowledgeDensity
            setExpressions.Add("KnowledgeDensity = :knowledgeDensity");
            expressionAttributeValues[":knowledgeDensity"] = new AttributeValue { N = note.KnowledgeDensity.ToString() };

            // WordCount
            setExpressions.Add("WordCount = :wordCount");
            expressionAttributeValues[":wordCount"] = new AttributeValue { N = note.WordCount.ToString() };

            // AtomCount
            setExpressions.Add("AtomCount = :atomCount");
            expressionAttributeValues[":atomCount"] = new AttributeValue { N = note.AtomCount.ToString() };

            // IsPublic
            setExpressions.Add("IsPublic = :isPublic");
            expressionAttributeValues[":isPublic"] = new AttributeValue { BOOL = note.IsPublic };

            // PublicId
            if (!string.IsNullOrEmpty(note.PublicId))
            {
                setExpressions.Add("PublicId = :publicId");
                expressionAttributeValues[":publicId"] = new AttributeValue { S = note.PublicId };
            }
            else
            {
                removeExpressions.Add("PublicId");
            }

            // Handle IsDeleted field
            setExpressions.Add("IsDeleted = :isDeleted");
            expressionAttributeValues[":isDeleted"] = new AttributeValue { BOOL = note.IsDeleted };

            // Handle DeletedAt field
            if (note.DeletedAt.HasValue && note.DeletedAt.Value != DateTime.MinValue)
            {
                setExpressions.Add("DeletedAt = :deletedAt");
                expressionAttributeValues[":deletedAt"] = new AttributeValue { S = note.DeletedAt.Value.ToString("o") };
            }
            else
            {
                removeExpressions.Add("DeletedAt");
            }

            // Handle Tags
            if (note.Tags?.Count > 0)
            {
                setExpressions.Add("Tags = :tags");
                expressionAttributeValues[":tags"] = new AttributeValue { SS = note.Tags.ToList() };
            }
            else
            {
                removeExpressions.Add("Tags");
            }

            // Build UpdateExpression
            var updateExpression = "SET " + string.Join(", ", setExpressions);
            if (removeExpressions.Count > 0)
            {
                updateExpression += " REMOVE " + string.Join(", ", removeExpressions);
            }

            var request = new UpdateItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = note.NoteId },
                    ["UserId"] = new AttributeValue { S = note.UserId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeNames = expressionAttributeNames,
                ExpressionAttributeValues = expressionAttributeValues,
                ReturnValues = ReturnValue.ALL_NEW
            };

            var response = await _dynamoDb.UpdateItemAsync(request);
            return MapFromDynamoDb(response.Attributes);
        }

        public async Task<bool> DeleteAsync(string noteId, string userId)
        {
            var request = new DeleteItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = noteId },
                    ["UserId"] = new AttributeValue { S = userId }
                }
            };

            var response = await _dynamoDb.DeleteItemAsync(request);
            return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
        }

        public async Task<bool> DeleteAsync(string noteId)
        {
            // First, get the note by noteId to find which userId it belongs to
            var existingNote = await GetByIdAsync(noteId);
            if (existingNote == null)
                return false;

            var request = new DeleteItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = noteId },
                    ["UserId"] = new AttributeValue { S = existingNote.UserId }
                }
            };

            var response = await _dynamoDb.DeleteItemAsync(request);
            return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
        }

        public async Task<List<Note>> SearchAsync(string userId, string query, bool includeContent = true, bool includeArchived = false)
        {
            var notes = await GetByUserIdAsync(userId, includeArchived, false); // Don't include deleted notes in search

            var searchResults = notes.Where(note =>
                note.Title.Contains(query, StringComparison.OrdinalIgnoreCase) ||
                (includeContent && note.Content.Contains(query, StringComparison.OrdinalIgnoreCase)) ||
                note.Tags.Any(tag => tag.Contains(query, StringComparison.OrdinalIgnoreCase))
            ).ToList();

            return searchResults;
        }

        public async Task<List<Note>> SearchAsync(string query, bool includeContent = true, bool includeArchived = false)
        {
            // Scan all notes across all users
            var scanRequest = new ScanRequest
            {
                TableName = _tableName
            };

            var filterExpressions = new List<string>();

            if (!includeArchived)
            {
                filterExpressions.Add("(attribute_not_exists(IsArchived) OR IsArchived = :false)");
                scanRequest.ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":false"] = new AttributeValue { BOOL = false }
                };
            }

            // Always exclude deleted notes in global search
            if (filterExpressions.Count > 0)
            {
                filterExpressions.Add("(attribute_not_exists(IsDeleted) OR IsDeleted = :deleted)");
                scanRequest.ExpressionAttributeValues[":deleted"] = new AttributeValue { BOOL = false };
            }
            else
            {
                scanRequest.FilterExpression = "(attribute_not_exists(IsDeleted) OR IsDeleted = :deleted)";
                scanRequest.ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":deleted"] = new AttributeValue { BOOL = false }
                };
            }

            if (filterExpressions.Count > 0)
            {
                scanRequest.FilterExpression = string.Join(" AND ", filterExpressions);
            }

            var allItems = new List<Dictionary<string, AttributeValue>>();
            Dictionary<string, AttributeValue> lastEvaluatedKey = null;

            do
            {
                if (lastEvaluatedKey != null)
                {
                    scanRequest.ExclusiveStartKey = lastEvaluatedKey;
                }

                var response = await _dynamoDb.ScanAsync(scanRequest);
                allItems.AddRange(response.Items);
                lastEvaluatedKey = response.LastEvaluatedKey;
            }
            while (lastEvaluatedKey != null && lastEvaluatedKey.Count > 0);

            var notes = allItems.Select(MapFromDynamoDb).ToList();

            var searchResults = notes.Where(note =>
                note.Title.Contains(query, StringComparison.OrdinalIgnoreCase) ||
                (includeContent && note.Content.Contains(query, StringComparison.OrdinalIgnoreCase)) ||
                note.Tags.Any(tag => tag.Contains(query, StringComparison.OrdinalIgnoreCase))
            ).ToList();

            return searchResults;
        }

        public async Task<List<Note>> GetByTagAsync(string userId, string tag)
        {
            // Use GSI to query by UserId then filter by tag
            var request = new QueryRequest
            {
                TableName = _tableName,
                IndexName = "UserNotesIndex",
                KeyConditionExpression = "UserId = :userId",
                FilterExpression = "contains(Tags, :tag) AND (attribute_not_exists(IsDeleted) OR IsDeleted = :deleted)",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":userId"] = new AttributeValue { S = userId },
                    [":tag"] = new AttributeValue { S = tag },
                    [":deleted"] = new AttributeValue { BOOL = false }
                }
            };

            var response = await _dynamoDb.QueryAsync(request);
            return response.Items.Select(MapFromDynamoDb).ToList();
        }

        public async Task<List<Note>> GetPaginatedAsync(string userId, int page, int pageSize, string sortBy = "CreatedAt", string sortOrder = "desc", bool includeArchived = false)
        {
            var allNotes = await GetByUserIdAsync(userId, includeArchived, false); // Don't include deleted notes in pagination

            // Simple in-memory pagination - in production, you'd use DynamoDB pagination
            var sortedNotes = sortOrder.ToLower() == "asc"
                ? allNotes.OrderBy(n => n.CreatedAt).ToList()
                : allNotes.OrderByDescending(n => n.CreatedAt).ToList();

            return sortedNotes
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToList();
        }

        public async Task<bool> ArchiveAsync(string noteId, string userId, bool archive = true)
        {
            Console.WriteLine($"[DEBUG] ArchiveAsync called - NoteId: {noteId}, UserId: {userId}, Archive: {archive}");

            var request = new UpdateItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = noteId },
                    ["UserId"] = new AttributeValue { S = userId }
                },
                UpdateExpression = "SET IsArchived = :archived, UpdatedAt = :updatedAt",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":archived"] = new AttributeValue { BOOL = archive },
                    [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("o") } // ISO 8601 format
                },
                // Add condition to ensure the item exists
                ConditionExpression = "attribute_exists(NoteId) AND attribute_exists(UserId)",
                ReturnValues = ReturnValue.ALL_NEW
            };

            Console.WriteLine($"[DEBUG] DynamoDB UpdateItem request - Table: {_tableName}");
            Console.WriteLine($"[DEBUG] Key - NoteId: {noteId}, UserId: {userId}");
            Console.WriteLine($"[DEBUG] UpdateExpression: {request.UpdateExpression}");

            try
            {
                var response = await _dynamoDb.UpdateItemAsync(request);
                Console.WriteLine($"[DEBUG] DynamoDB response - StatusCode: {response.HttpStatusCode}");

                if (response.Attributes != null && response.Attributes.ContainsKey("IsArchived"))
                {
                    var updatedValue = response.Attributes["IsArchived"].BOOL;
                    Console.WriteLine($"[DEBUG] Updated IsArchived value: {updatedValue}");
                }

                return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] ArchiveAsync failed - {ex.Message}");
                Console.WriteLine($"[ERROR] Exception type: {ex.GetType().Name}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[ERROR] Inner exception: {ex.InnerException.Message}");
                }
                return false;
            }
        }

        public async Task<bool> ArchiveAsync(string noteId, bool archive = true)
        {
            Console.WriteLine($"[DEBUG] ArchiveAsync called - NoteId: {noteId}, Archive: {archive}");

            // First, get the note by noteId to find which userId it belongs to
            var existingNote = await GetByIdAsync(noteId);
            if (existingNote == null)
            {
                Console.WriteLine($"[ERROR] Note not found: {noteId}");
                return false;
            }

            var request = new UpdateItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = noteId },
                    ["UserId"] = new AttributeValue { S = existingNote.UserId }
                },
                UpdateExpression = "SET IsArchived = :archive, UpdatedAt = :updatedAt",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":archive"] = new AttributeValue { BOOL = archive },
                    [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("o") } // ISO 8601 format
                },
                ReturnValues = ReturnValue.ALL_NEW
            };

            Console.WriteLine($"[DEBUG] DynamoDB UpdateItem request - Table: {_tableName}");
            Console.WriteLine($"[DEBUG] Key - NoteId: {noteId}, UserId: {existingNote.UserId}");
            Console.WriteLine($"[DEBUG] UpdateExpression: {request.UpdateExpression}");

            try
            {
                var response = await _dynamoDb.UpdateItemAsync(request);
                Console.WriteLine($"[DEBUG] DynamoDB response - StatusCode: {response.HttpStatusCode}");

                if (response.Attributes != null && response.Attributes.ContainsKey("IsArchived"))
                {
                    var updatedValue = response.Attributes["IsArchived"].BOOL;
                    Console.WriteLine($"[DEBUG] Updated IsArchived value: {updatedValue}");
                }

                return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] ArchiveAsync failed - {ex.Message}");
                Console.WriteLine($"[ERROR] Exception type: {ex.GetType().Name}");
                if (ex.InnerException != null)
                {
                    Console.WriteLine($"[ERROR] Inner exception: {ex.InnerException.Message}");
                }
                return false;
            }
        }

        public async Task<int> GetCountAsync(string userId, bool includeArchived = false)
        {
            var notes = await GetByUserIdAsync(userId, includeArchived, false); // Don't include deleted notes in count
            return notes.Count;
        }

        public async Task<List<string>> GetAllTagsAsync(string userId)
        {
            var notes = await GetByUserIdAsync(userId, true, false); // Include archived but not deleted notes
            var allTags = new HashSet<string>();

            foreach (var note in notes)
            {
                foreach (var tag in note.Tags)
                {
                    allTags.Add(tag);
                }
            }

            return allTags.ToList();
        }

        public async Task<Note?> GetByPublicIdAsync(string publicId)
        {
            Console.WriteLine($"[DEBUG] GetByPublicIdAsync called with publicId: {publicId}");

            var request = new QueryRequest
            {
                TableName = _tableName,
                IndexName = "PublicId-index",
                KeyConditionExpression = "PublicId = :val",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":val", new AttributeValue { S = publicId } }
                },
                Limit = 1
            };

            var response = await _dynamoDb.QueryAsync(request);

            if (response.Items.Count == 0)
            {
                Console.WriteLine($"[WARNING] No note found with publicId: {publicId}");
                return null;
            }

            var note = MapFromDynamoDb(response.Items[0]);
            Console.WriteLine($"[DEBUG] Successfully fetched public note: {note.NoteId}");
            return note;
        }

        public async Task<List<string>> GetAllTagsAsync()
        {
            var notes = await SearchAsync("", true, true); // Get all non-deleted notes
            var allTags = new HashSet<string>();

            foreach (var note in notes)
            {
                foreach (var tag in note.Tags)
                {
                    allTags.Add(tag);
                }
            }

            return allTags.ToList();
        }

        private Note MapFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            try
            {
                Console.WriteLine($"[DEBUG] Mapping DynamoDB item with keys: {string.Join(", ", item.Keys)}");
                
                // Helper function to safely get string value
                string GetStringValue(string key, string defaultValue = "")
                {
                    if (item.ContainsKey(key) && item[key].S != null)
                    {
                        return item[key].S;
                    }
                    return defaultValue;
                }

                // Helper function to safely get numeric value
                double GetNumericValue(string key, double defaultValue = 0.0)
                {
                    if (item.ContainsKey(key) && item[key].N != null)
                    {
                        if (double.TryParse(item[key].N, out double result))
                        {
                            return result;
                        }
                    }
                    return defaultValue;
                }

                // Helper function to safely get integer value
                int GetIntValue(string key, int defaultValue = 0)
                {
                    if (item.ContainsKey(key) && item[key].N != null)
                    {
                        if (int.TryParse(item[key].N, out int result))
                        {
                            return result;
                        }
                    }
                    return defaultValue;
                }

                // Helper function to safely get boolean value
                bool GetBoolValue(string key, bool defaultValue = false)
                {
                    if (item.ContainsKey(key) && item[key].BOOL.HasValue)
                    {
                        return item[key].BOOL.Value;
                    }
                    return defaultValue;
                }

                // Helper function to safely get DateTime value (handles both ISO string and Unix timestamp)
                DateTime GetDateTimeValue(string key, DateTime defaultValue)
                {
                    if (item.ContainsKey(key))
                    {
                        // Try ISO string format first (new format)
                        if (item[key].S != null)
                        {
                            if (DateTime.TryParse(item[key].S, out DateTime result))
                            {
                                return result;
                            }
                        }
                        // Fallback to Unix timestamp format (legacy format)
                        else if (item[key].N != null)
                        {
                            if (long.TryParse(item[key].N, out long unixTimestamp))
                            {
                                return DateTimeOffset.FromUnixTimeSeconds(unixTimestamp).DateTime;
                            }
                        }
                    }
                    return defaultValue;
                }

                // Helper function to safely get nullable DateTime value (handles both ISO string and Unix timestamp)
                DateTime? GetNullableDateTimeValue(string key)
                {
                    if (item.ContainsKey(key))
                    {
                        // Try ISO string format first (new format)
                        if (item[key].S != null)
                        {
                            if (DateTime.TryParse(item[key].S, out DateTime result))
                            {
                                return result;
                            }
                        }
                        // Fallback to Unix timestamp format (legacy format)
                        else if (item[key].N != null)
                        {
                            if (long.TryParse(item[key].N, out long unixTimestamp))
                            {
                                return DateTimeOffset.FromUnixTimeSeconds(unixTimestamp).DateTime;
                            }
                        }
                    }
                    return null; // Return null if key doesn't exist or parsing fails
                }

                var note = new Note
                {
                    UserId = GetStringValue("UserId") ?? throw new KeyNotFoundException("UserId not found in note data"),
                    NoteId = GetStringValue("NoteId") ?? throw new KeyNotFoundException("NoteId not found in note data"),
                    Title = GetStringValue("Title", "Untitled"),
                    Content = GetStringValue("Content", ""),
                    Format = GetStringValue("Format", "text"),
                    Tags = item.ContainsKey("Tags") && item["Tags"].SS?.Count > 0 
                        ? new HashSet<string>(item["Tags"].SS) 
                        : new HashSet<string>(),
                    CreatedAt = GetDateTimeValue("CreatedAt", DateTime.UtcNow),
                    UpdatedAt = GetNullableDateTimeValue("UpdatedAt"), // Null for newly created notes
                    IsArchived = GetBoolValue("IsArchived", false),
                    IsDeleted = GetBoolValue("IsDeleted", false),
                    DeletedAt = GetDateTimeValue("DeletedAt", DateTime.MinValue),
                    SourceType = GetStringValue("SourceType", "manual"),
                    SourceUrl = GetStringValue("SourceUrl", null),
                    QualityScore = GetNumericValue("QualityScore", 0.0),
                    KnowledgeDensity = GetNumericValue("KnowledgeDensity", 0.0),
                    WordCount = GetIntValue("WordCount", 0),
                    AtomCount = GetIntValue("AtomCount", 0),
                    Mindmap = GetStringValue("Mindmap", null),
                    IsPublic = GetBoolValue("IsPublic", false),
                    PublicId = GetStringValue("PublicId", null)
                };

                Console.WriteLine($"[DEBUG] Successfully mapped note: {note.NoteId}");
                return note;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Error mapping note from DynamoDB: {ex.Message}");
                Console.WriteLine($"[ERROR] Stack trace: {ex.StackTrace}");
                throw;
            }
        }
    }
}