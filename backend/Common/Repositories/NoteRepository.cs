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
                ["CreatedAt"] = new AttributeValue { N = ((DateTimeOffset)note.CreatedAt).ToUnixTimeSeconds().ToString() },
                ["UpdatedAt"] = new AttributeValue { N = ((DateTimeOffset)note.UpdatedAt).ToUnixTimeSeconds().ToString() },
                ["IsArchived"] = new AttributeValue { BOOL = note.IsArchived },
                ["SourceType"] = new AttributeValue { S = note.SourceType ?? "manual" },
                ["QualityScore"] = new AttributeValue { N = note.QualityScore.ToString() },
                ["KnowledgeDensity"] = new AttributeValue { N = note.KnowledgeDensity.ToString() },
                ["WordCount"] = new AttributeValue { N = note.WordCount.ToString() },
                ["AtomCount"] = new AttributeValue { N = note.AtomCount.ToString() }
            };

            // Only add Tags if the set is not empty (DynamoDB doesn't allow empty StringSets)
            if (note.Tags != null && note.Tags.Count > 0)
            {
                item["Tags"] = new AttributeValue { SS = note.Tags.ToList() };
            }

            if (!string.IsNullOrEmpty(note.SourceUrl))
            {
                item["SourceUrl"] = new AttributeValue { S = note.SourceUrl };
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

        public async Task<List<Note>> GetByUserIdAsync(string userId, bool includeArchived = false)
        {
            Console.WriteLine($"[DEBUG] GetByUserIdAsync called with userId: {userId}, includeArchived: {includeArchived}");

            var allItems = new List<Dictionary<string, AttributeValue>>();
            Dictionary<string, AttributeValue> lastEvaluatedKey = null;

            do
            {
                // Use the Global Secondary Index for querying by UserId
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

                if (!includeArchived)
                {
                    request.FilterExpression = "attribute_not_exists(IsArchived) OR IsArchived = :archived";
                    request.ExpressionAttributeValues[":archived"] = new AttributeValue { BOOL = false };
                }

                // Handle pagination
                if (lastEvaluatedKey != null)
                {
                    request.ExclusiveStartKey = lastEvaluatedKey;
                }

                Console.WriteLine($"[DEBUG] Executing DynamoDB query with IndexName: {request.IndexName}");
                Console.WriteLine($"[DEBUG] KeyConditionExpression: {request.KeyConditionExpression}");
                Console.WriteLine($"[DEBUG] FilterExpression: {request.FilterExpression}");

                var response = await _dynamoDb.QueryAsync(request);
                
                Console.WriteLine($"[DEBUG] DynamoDB query returned {response.Items.Count} items");
                Console.WriteLine($"[DEBUG] Has more pages: {response.LastEvaluatedKey != null}");

                allItems.AddRange(response.Items);
                lastEvaluatedKey = response.LastEvaluatedKey;

            } while (lastEvaluatedKey != null);

            Console.WriteLine($"[DEBUG] Total items retrieved from DynamoDB: {allItems.Count}");
            
            var notes = allItems.Select(MapFromDynamoDb).ToList();
            Console.WriteLine($"[DEBUG] Successfully mapped {notes.Count} notes");
            
            return notes;
        }

        public async Task<Note> UpdateAsync(Note note)
        {
            note.UpdatedAt = DateTime.UtcNow;

            var request = new UpdateItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["NoteId"] = new AttributeValue { S = note.NoteId },
                    ["UserId"] = new AttributeValue { S = note.UserId }
                },
                UpdateExpression = note.Tags?.Count > 0
                    ? "SET Title = :title, Content = :content, #fmt = :format, Tags = :tags, UpdatedAt = :updatedAt, QualityScore = :qualityScore, KnowledgeDensity = :knowledgeDensity, WordCount = :wordCount, AtomCount = :atomCount"
                    : "SET Title = :title, Content = :content, #fmt = :format, UpdatedAt = :updatedAt, QualityScore = :qualityScore, KnowledgeDensity = :knowledgeDensity, WordCount = :wordCount, AtomCount = :atomCount REMOVE Tags",
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    ["#fmt"] = "Format"
                },
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":title"] = new AttributeValue { S = note.Title },
                    [":content"] = new AttributeValue { S = note.Content },
                    [":format"] = new AttributeValue { S = note.Format },
                    [":updatedAt"] = new AttributeValue { N = ((DateTimeOffset)note.UpdatedAt).ToUnixTimeSeconds().ToString() },
                    [":qualityScore"] = new AttributeValue { N = note.QualityScore.ToString() },
                    [":knowledgeDensity"] = new AttributeValue { N = note.KnowledgeDensity.ToString() },
                    [":wordCount"] = new AttributeValue { N = note.WordCount.ToString() },
                    [":atomCount"] = new AttributeValue { N = note.AtomCount.ToString() }
                },
                ReturnValues = ReturnValue.ALL_NEW
            };

            // Add tags to expression values only if they exist
            if (note.Tags?.Count > 0)
            {
                request.ExpressionAttributeValues[":tags"] = new AttributeValue { SS = note.Tags.ToList() };
            }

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
            var notes = await GetByUserIdAsync(userId, includeArchived);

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

            if (!includeArchived)
            {
                scanRequest.FilterExpression = "attribute_not_exists(IsArchived) OR IsArchived = :false";
                scanRequest.ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":false"] = new AttributeValue { BOOL = false }
                };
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
                FilterExpression = "contains(Tags, :tag)",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":userId"] = new AttributeValue { S = userId },
                    [":tag"] = new AttributeValue { S = tag }
                }
            };

            var response = await _dynamoDb.QueryAsync(request);
            return response.Items.Select(MapFromDynamoDb).ToList();
        }

        public async Task<List<Note>> GetPaginatedAsync(string userId, int page, int pageSize, string sortBy = "CreatedAt", string sortOrder = "desc", bool includeArchived = false)
        {
            var allNotes = await GetByUserIdAsync(userId, includeArchived);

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
                    [":updatedAt"] = new AttributeValue { N = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString() }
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
                    [":updatedAt"] = new AttributeValue { N = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString() }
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
            var notes = await GetByUserIdAsync(userId, includeArchived);
            return notes.Count;
        }

        public async Task<List<string>> GetAllTagsAsync(string userId)
        {
            var notes = await GetByUserIdAsync(userId, true);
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

        public async Task<List<string>> GetAllTagsAsync()
        {
            var notes = await SearchAsync("", true, true); // Get all notes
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
                return new Note
                {
                    UserId = item.ContainsKey("UserId") ? item["UserId"].S : throw new KeyNotFoundException("UserId not found in note data"),
                    NoteId = item.ContainsKey("NoteId") ? item["NoteId"].S : throw new KeyNotFoundException("NoteId not found in note data"),
                    Title = item.ContainsKey("Title") ? item["Title"].S : "Untitled",
                    Content = item.ContainsKey("Content") ? item["Content"].S : "",
                    Format = item.ContainsKey("Format") ? item["Format"].S : "text",
                    Tags = item.ContainsKey("Tags") && item["Tags"].SS?.Count > 0 
                        ? new HashSet<string>(item["Tags"].SS) 
                        : new HashSet<string>(),
                    CreatedAt = item.ContainsKey("CreatedAt") 
                        ? DateTimeOffset.FromUnixTimeSeconds(long.Parse(item["CreatedAt"].N)).UtcDateTime 
                        : DateTime.UtcNow,
                    UpdatedAt = item.ContainsKey("UpdatedAt") 
                        ? DateTimeOffset.FromUnixTimeSeconds(long.Parse(item["UpdatedAt"].N)).UtcDateTime 
                        : DateTime.UtcNow,
                    IsArchived = item.ContainsKey("IsArchived") ? item["IsArchived"].BOOL ?? false : false,
                    SourceType = item.ContainsKey("SourceType") ? item["SourceType"].S : "manual",
                    SourceUrl = item.ContainsKey("SourceUrl") ? item["SourceUrl"].S : null,
                    QualityScore = item.ContainsKey("QualityScore") ? double.Parse(item["QualityScore"].N) : 0.0,
                    KnowledgeDensity = item.ContainsKey("KnowledgeDensity") ? double.Parse(item["KnowledgeDensity"].N) : 0.0,
                    WordCount = item.ContainsKey("WordCount") ? int.Parse(item["WordCount"].N) : 0,
                    AtomCount = item.ContainsKey("AtomCount") ? int.Parse(item["AtomCount"].N) : 0
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Error mapping note from DynamoDB: {ex.Message}");
                throw;
            }
        }
    }
}