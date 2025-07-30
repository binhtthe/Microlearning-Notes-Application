using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace NoteManagementFunction.Handlers
{
    public class GetAllNotesHandler
    {
        private readonly NoteService _noteService;
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName;

        public GetAllNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
            _dynamoDb = new AmazonDynamoDBClient();
            _tableName = Environment.GetEnvironmentVariable("NOTES_TABLE_NAME") ?? "Notes";
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetAllNotesHandler - Scanning entire Notes table");

                // Scan the entire Notes table to get ALL notes from ALL users
                var scanRequest = new ScanRequest
                {
                    TableName = _tableName
                };

                var allNotes = new List<NoteResponse>();
                var scannedItems = new List<Dictionary<string, AttributeValue>>();

                // Handle pagination for large tables
                Dictionary<string, AttributeValue> lastEvaluatedKey = null;
                do
                {
                    if (lastEvaluatedKey != null)
                    {
                        scanRequest.ExclusiveStartKey = lastEvaluatedKey;
                    }

                    var scanResponse = await _dynamoDb.ScanAsync(scanRequest);
                    scannedItems.AddRange(scanResponse.Items);

                    lastEvaluatedKey = scanResponse.LastEvaluatedKey;

                    Console.WriteLine($"[DEBUG] Scanned {scanResponse.Items.Count} items, total so far: {scannedItems.Count}");
                    Console.WriteLine($"[DEBUG] LastEvaluatedKey: {(lastEvaluatedKey != null ? "Present" : "None")}");

                } while (lastEvaluatedKey != null && lastEvaluatedKey.Count > 0);

                // Convert DynamoDB items to Note objects first
                var allNoteObjects = new List<Note>();
                foreach (var item in scannedItems)
                {
                    try
                    {
                        var note = MapFromDynamoDb(item);
                        allNoteObjects.Add(note);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[WARNING] Failed to map note item: {ex.Message}");
                    }
                }

                Console.WriteLine($"[DEBUG] Total notes found in database: {allNoteObjects.Count}");

                // Group notes by user for summary (using Note objects which have UserId)
                var notesByUser = allNoteObjects.GroupBy(n => n.UserId ?? "Unknown")
                    .Select(g => new
                    {
                        UserId = g.Key,
                        NotesCount = g.Count(),
                        Success = true
                    })
                    .OrderByDescending(u => u.NotesCount)
                    .ToList();

                // Convert Note objects to NoteResponse objects
                foreach (var note in allNoteObjects)
                {
                    try
                    {
                        var noteResponse = _noteService.MapToResponse(note);
                        allNotes.Add(noteResponse);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[WARNING] Failed to convert note to response: {ex.Message}");
                    }
                }

                var response = new
                {
                    TotalNotes = allNotes.Count,
                    Notes = allNotes,
                    UserSummary = notesByUser,
                    Message = $"Retrieved {allNotes.Count} notes from {notesByUser.Count} users",
                    Timestamp = DateTime.UtcNow
                };

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = true,
                        Data = response,
                        Message = $"All notes retrieved successfully (found {allNotes.Count} total notes)"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetAllNotesHandler error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Internal server error",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }

        private Common.Models.Note MapFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            // Only require NoteId - if it doesn't exist, this item should be skipped
            if (!item.ContainsKey("NoteId") || string.IsNullOrEmpty(item["NoteId"].S))
            {
                throw new ArgumentException("NoteId is required for all note items");
            }

            return new Common.Models.Note
            {
                NoteId = item["NoteId"].S,
                UserId = item.ContainsKey("UserId") ? item["UserId"].S : "unknown",
                Title = item.ContainsKey("Title") ? item["Title"].S : "Untitled",
                Content = item.ContainsKey("Content") ? item["Content"].S : "",
                Format = item.ContainsKey("Format") ? item["Format"].S : "plain",
                Tags = item.ContainsKey("Tags") && item["Tags"].SS?.Count > 0
                    ? item["Tags"].SS.ToHashSet()
                    : new HashSet<string>(),
                CreatedAt = item.ContainsKey("CreatedAt")
                    ? (item["CreatedAt"].S != null
                        ? DateTime.Parse(item["CreatedAt"].S)
                        : DateTimeOffset.FromUnixTimeSeconds(long.Parse(item["CreatedAt"].N)).DateTime)
                    : DateTime.UtcNow,
                UpdatedAt = item.ContainsKey("UpdatedAt")
                    ? (item["UpdatedAt"].S != null
                        ? DateTime.Parse(item["UpdatedAt"].S)
                        : DateTimeOffset.FromUnixTimeSeconds(long.Parse(item["UpdatedAt"].N)).DateTime)
                    : DateTime.UtcNow,
                IsArchived = item.ContainsKey("IsArchived") && (item["IsArchived"].BOOL ?? false),
                SourceType = item.ContainsKey("SourceType") ? item["SourceType"].S : "manual",
                SourceUrl = item.ContainsKey("SourceUrl") ? item["SourceUrl"].S : "",
                QualityScore = item.ContainsKey("QualityScore") ? (double)decimal.Parse(item["QualityScore"].N) : 0,
                KnowledgeDensity = item.ContainsKey("KnowledgeDensity") ? (double)decimal.Parse(item["KnowledgeDensity"].N) : 0,
                WordCount = item.ContainsKey("WordCount") ? int.Parse(item["WordCount"].N) : 0,
                AtomCount = item.ContainsKey("AtomCount") ? int.Parse(item["AtomCount"].N) : 0
            };
        }
    }
}
