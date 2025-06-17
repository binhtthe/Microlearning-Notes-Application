using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using System;
using System.Linq;

namespace NoteManagementFunction.Handlers
{
    public class GetNoteTagsHandler
    {
        private readonly NoteService _noteService;
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName;

        public GetNoteTagsHandler(NoteService noteService)
        {
            _noteService = noteService;
            _dynamoDb = new AmazonDynamoDBClient();
            _tableName = Environment.GetEnvironmentVariable("NOTES_TABLE_NAME") ?? "Notes";
        }

        /// <summary>
        /// Get tags for a specific note by noteId from the URL path
        /// Expected URL format: /notes/{noteId}/tags
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> GetTagByNoteId(APIGatewayHttpApiV2ProxyRequest request)
        {
            // Extract noteId from the URL path
            var noteId = ExtractNoteIdFromPath(request.RequestContext.Http.Path);

            if (string.IsNullOrEmpty(noteId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Note ID is required in the URL path",
                        Error = "Invalid URL format. Expected: /notes/{noteId}/tags"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Get the note by ID (without userId since authentication is removed)
            var note = await _noteService.GetNoteByIdAsync(noteId);

            if (note == null)
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Note not found",
                        Error = $"No note found with ID: {noteId}"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Return the tags for this specific note
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<object>
                {
                    Success = true,
                    Data = new
                    {
                        NoteId = note.NoteId,
                        Title = note.Title,
                        Tags = note.Tags,
                        TagCount = note.Tags.Count
                    },
                    Message = $"Tags retrieved successfully for note: {note.Title}"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }

        /// <summary>
        /// Get all tags for all notes (updated functionality without user context)
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetNoteTagsHandler - Scanning entire Notes table for tags");

                // Scan the entire Notes table to get ALL notes from ALL users
                var scanRequest = new ScanRequest
                {
                    TableName = _tableName,
                    ProjectionExpression = "Tags" // Only get the Tags attribute to optimize performance
                };

                var allTags = new HashSet<string>();

                // Handle pagination for large tables
                Dictionary<string, AttributeValue> lastEvaluatedKey = null;
                do
                {
                    if (lastEvaluatedKey != null)
                    {
                        scanRequest.ExclusiveStartKey = lastEvaluatedKey;
                    }

                    var scanResponse = await _dynamoDb.ScanAsync(scanRequest);

                    // Extract tags from each item
                    foreach (var item in scanResponse.Items)
                    {
                        if (item.ContainsKey("Tags") && item["Tags"].SS?.Count > 0)
                        {
                            foreach (var tag in item["Tags"].SS)
                            {
                                allTags.Add(tag);
                            }
                        }
                    }

                    lastEvaluatedKey = scanResponse.LastEvaluatedKey;

                    Console.WriteLine($"[DEBUG] Scanned {scanResponse.Items.Count} items, total unique tags so far: {allTags.Count}");

                } while (lastEvaluatedKey != null && lastEvaluatedKey.Count > 0);

                Console.WriteLine($"[DEBUG] Total unique tags found: {allTags.Count}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<List<string>>
                    {
                        Success = true,
                        Data = allTags.OrderBy(tag => tag).ToList(), // Sort tags alphabetically
                        Message = $"All tags retrieved successfully (found {allTags.Count} unique tags)"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetNoteTagsHandler error: {ex.Message}");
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

        /// <summary>
        /// Extract noteId from URL path like /notes/{noteId}/tags
        /// </summary>
        private string ExtractNoteIdFromPath(string path)
        {
            if (string.IsNullOrEmpty(path))
                return null;

            // Expected format: /notes/{noteId}/tags
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

            // Should have at least 3 segments: ["notes", "{noteId}", "tags"]
            if (segments.Length >= 3 && segments[0] == "notes" && segments[2] == "tags")
            {
                return segments[1]; // Return the noteId
            }

            return null;
        }
    }
}
