using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Helpers;
using Common.Repositories;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    /// <summary>
    /// Handler for clearing all review data (UnifiedAttempts and UnifiedSessionQuestions) for a specific note
    /// This is a destructive operation that permanently removes all review progress for atoms in the note
    /// </summary>
    public class ClearNoteReviewDataHandler
    {
        private readonly NoteService _noteService;
        private readonly ILambdaContext _context;
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IAtomRepository _atomRepository;
        private readonly string _unifiedAttemptsTableName;
        private readonly string _unifiedSessionQuestionsTableName;
        private readonly string _unifiedReviewSessionsTableName;

        public ClearNoteReviewDataHandler(NoteService noteService, ILambdaContext context)
        {
            _noteService = noteService;
            _context = context;
            _dynamoDbClient = new AmazonDynamoDBClient();
            _atomRepository = new AtomRepository(_dynamoDbClient);
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
            _unifiedSessionQuestionsTableName = Environment.GetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE_NAME") ?? "UnifiedSessionQuestions";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                _context.Logger.LogInformation($"[ClearNoteReviewData] Processing request to clear review data");
                _context.Logger.LogInformation($"[ClearNoteReviewData] Request path: {request.RequestContext?.Http?.Path}");
                _context.Logger.LogInformation($"[ClearNoteReviewData] Path parameters: {string.Join(", ", request.PathParameters?.Select(kv => $"{kv.Key}={kv.Value}") ?? new string[0])}");

                // Extract and validate noteId
                if (!request.PathParameters.TryGetValue("noteId", out var noteId) || string.IsNullOrEmpty(noteId))
                {
                    _context.Logger.LogError($"[ClearNoteReviewData] Note ID not found in path parameters");
                    return CreateErrorResponse(400, "Note ID is required");
                }

                _context.Logger.LogInformation($"[ClearNoteReviewData] Extracted noteId: {noteId}");

                // Debug: Log request headers
                _context.Logger.LogInformation($"[ClearNoteReviewData] Request headers: {string.Join(", ", request.Headers?.Select(h => $"{h.Key}={h.Value.Substring(0, Math.Min(h.Value.Length, 50))}...") ?? new string[0])}");

                // Check if Authorization header exists (case-insensitive)
                var authHeaderKey = request.Headers?.Keys.FirstOrDefault(k => k.Equals("Authorization", StringComparison.OrdinalIgnoreCase));
                var hasAuthHeader = !string.IsNullOrEmpty(authHeaderKey);
                _context.Logger.LogInformation($"[ClearNoteReviewData] Has Authorization header: {hasAuthHeader}");
                _context.Logger.LogInformation($"[ClearNoteReviewData] Authorization header key found: {authHeaderKey}");

                if (hasAuthHeader)
                {
                    var authHeader = request.Headers[authHeaderKey];
                    _context.Logger.LogInformation($"[ClearNoteReviewData] Authorization header preview: {authHeader.Substring(0, Math.Min(authHeader.Length, 30))}...");
                }

                // Get userId from request (JWT or x-user-id header)
                var userId = AuthHelper.GetUserIdFromRequest(request);
                _context.Logger.LogInformation($"[ClearNoteReviewData] UserId from JWT: {userId}");

                // Debug: Let's also try to manually decode the JWT to see what's happening
                if (hasAuthHeader && request.Headers[authHeaderKey].StartsWith("Bearer "))
                {
                    var token = request.Headers[authHeaderKey].Substring(7);
                    try
                    {
                        var parts = token.Split('.');
                        if (parts.Length == 3)
                        {
                            var payload = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(AddPadding(parts[1])));
                            _context.Logger.LogInformation($"[ClearNoteReviewData] JWT payload: {payload}");
                        }
                    }
                    catch (Exception ex)
                    {
                        _context.Logger.LogError($"[ClearNoteReviewData] Failed to manually decode JWT: {ex.Message}");
                    }
                }

                // Fallback to x-user-id header if JWT authentication fails
                if (string.IsNullOrEmpty(userId) && request.Headers?.TryGetValue("x-user-id", out var headerUserId) == true)
                {
                    userId = headerUserId;
                    _context.Logger.LogInformation($"[ClearNoteReviewData] UserId from header: {userId}");
                }

                if (string.IsNullOrEmpty(userId))
                {
                    _context.Logger.LogError($"[ClearNoteReviewData] No user ID found in request");
                    return CreateErrorResponse(401, "User authentication required");
                }

                _context.Logger.LogInformation($"[ClearNoteReviewData] Clearing review data for note: {noteId}, user: {userId}");

                // Verify note exists and belongs to user
                _context.Logger.LogInformation($"[ClearNoteReviewData] Checking if note exists and belongs to user...");
                var note = await _noteService.GetNoteByIdAsync(noteId, userId);
                if (note == null)
                {
                    _context.Logger.LogError($"[ClearNoteReviewData] Note not found or access denied for noteId: {noteId}, userId: {userId}");

                    // Try to check if note exists at all (without user restriction) for better error message
                    try
                    {
                        var noteWithoutUser = await _noteService.GetNoteByIdAsync(noteId);
                        if (noteWithoutUser != null)
                        {
                            _context.Logger.LogError($"[ClearNoteReviewData] Note exists but belongs to different user. Note owner: {noteWithoutUser.UserId}, Requesting user: {userId}");
                            return CreateErrorResponse(403, "Access denied: Note belongs to a different user");
                        }
                        else
                        {
                            _context.Logger.LogError($"[ClearNoteReviewData] Note does not exist: {noteId}");
                            return CreateErrorResponse(404, "Note not found");
                        }
                    }
                    catch (Exception ex)
                    {
                        _context.Logger.LogError($"[ClearNoteReviewData] Error checking note existence: {ex.Message}");
                        return CreateErrorResponse(404, "Note not found or access denied");
                    }
                }

                _context.Logger.LogInformation($"[ClearNoteReviewData] Note found: {note.Title}");

                // Get all atoms for this note
                var atoms = await _atomRepository.GetByNoteIdAsync(noteId, includeDeleted: false);
                if (atoms == null || atoms.Count == 0)
                {
                    return CreateSuccessResponse(new
                    {
                        message = "No atoms found for this note",
                        attemptsDeleted = 0,
                        questionsDeleted = 0
                    });
                }

                var atomIds = atoms.Select(a => a.AtomId).ToList();
                _context.Logger.LogInformation($"[ClearNoteReviewData] Found {atomIds.Count} atoms to clear review data for");

                // Clear UnifiedAttempts data
                var attemptsDeleted = await ClearUnifiedAttemptsAsync(atomIds, userId);
                _context.Logger.LogInformation($"[ClearNoteReviewData] Deleted {attemptsDeleted} attempt records");

                // Clear UnifiedSessionQuestions data
                var questionsDeleted = await ClearUnifiedSessionQuestionsAsync(atomIds);
                _context.Logger.LogInformation($"[ClearNoteReviewData] Deleted {questionsDeleted} question records");

                // Clear UnifiedReviewSessions data for note-specific sessions
                var sessionsDeleted = await ClearUnifiedReviewSessionsAsync(noteId, userId);
                _context.Logger.LogInformation($"[ClearNoteReviewData] Deleted {sessionsDeleted} review session records");

                return CreateSuccessResponse(new
                {
                    message = $"Successfully cleared all review data for note '{note.Title}'",
                    noteId = noteId,
                    atomsProcessed = atomIds.Count,
                    attemptsDeleted = attemptsDeleted,
                    questionsDeleted = questionsDeleted,
                    sessionsDeleted = sessionsDeleted
                });
            }
            catch (Exception ex)
            {
                _context.Logger.LogError($"[ClearNoteReviewData] Error: {ex.Message}");
                _context.Logger.LogError($"[ClearNoteReviewData] Stack trace: {ex.StackTrace}");
                return CreateErrorResponse(500, $"Failed to clear review data: {ex.Message}");
            }
        }

        /// <summary>
        /// Clear all UnifiedAttempts records for the given atom IDs
        /// </summary>
        private async Task<int> ClearUnifiedAttemptsAsync(List<string> atomIds, string userId)
        {
            int deletedCount = 0;

            foreach (var atomId in atomIds)
            {
                try
                {
                    // Scan for all attempts for this atom
                    var scanRequest = new ScanRequest
                    {
                        TableName = _unifiedAttemptsTableName,
                        FilterExpression = "AtomId = :atomId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            [":atomId"] = new AttributeValue { S = atomId }
                        }
                    };

                    var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);

                    // Delete each attempt record
                    foreach (var item in scanResponse.Items)
                    {
                        var attemptId = item["AttemptId"].S;

                        var deleteRequest = new DeleteItemRequest
                        {
                            TableName = _unifiedAttemptsTableName,
                            Key = new Dictionary<string, AttributeValue>
                            {
                                ["AttemptId"] = new AttributeValue { S = attemptId }
                            }
                        };

                        await _dynamoDbClient.DeleteItemAsync(deleteRequest);
                        deletedCount++;

                        _context.Logger.LogInformation($"[ClearNoteReviewData] Deleted attempt record: {attemptId}");
                    }
                }
                catch (Exception ex)
                {
                    _context.Logger.LogError($"[ClearNoteReviewData] Error clearing attempts for atom {atomId}: {ex.Message}");
                    // Continue with other atoms
                }
            }

            return deletedCount;
        }

        /// <summary>
        /// Clear all UnifiedSessionQuestions records for the given atom IDs
        /// </summary>
        private async Task<int> ClearUnifiedSessionQuestionsAsync(List<string> atomIds)
        {
            int deletedCount = 0;

            foreach (var atomId in atomIds)
            {
                try
                {
                    // Scan for all questions for this atom
                    var scanRequest = new ScanRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName,
                        FilterExpression = "AtomId = :atomId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            [":atomId"] = new AttributeValue { S = atomId }
                        }
                    };

                    var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);

                    // Delete each question record using the correct primary key (SessionId + QuestionId)
                    foreach (var item in scanResponse.Items)
                    {
                        var deleteRequest = new DeleteItemRequest
                        {
                            TableName = _unifiedSessionQuestionsTableName,
                            Key = new Dictionary<string, AttributeValue>
                            {
                                ["SessionId"] = item["SessionId"],
                                ["QuestionId"] = item["QuestionId"]
                            }
                        };

                        await _dynamoDbClient.DeleteItemAsync(deleteRequest);
                        deletedCount++;

                        _context.Logger.LogInformation($"[ClearNoteReviewData] Deleted question record: SessionId={item["SessionId"].S}, QuestionId={item["QuestionId"].S}");
                    }
                }
                catch (Exception ex)
                {
                    _context.Logger.LogError($"[ClearNoteReviewData] Error clearing questions for atom {atomId}: {ex.Message}");
                    // Continue with other atoms
                }
            }

            return deletedCount;
        }

        /// <summary>
        /// Clear all UnifiedReviewSessions records for note-specific sessions of the given note
        /// </summary>
        private async Task<int> ClearUnifiedReviewSessionsAsync(string noteId, string userId)
        {
            int deletedCount = 0;

            try
            {
                // Scan for all review sessions for this note and user
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    FilterExpression = "NoteId = :noteId AND UserId = :userId AND SessionType = :sessionType",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":noteId"] = new AttributeValue { S = noteId },
                        [":userId"] = new AttributeValue { S = userId },
                        [":sessionType"] = new AttributeValue { S = "note-specific" }
                    }
                };

                var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);

                // Delete each session record
                foreach (var item in scanResponse.Items)
                {
                    var sessionId = item["SessionId"].S;

                    var deleteRequest = new DeleteItemRequest
                    {
                        TableName = _unifiedReviewSessionsTableName,
                        Key = new Dictionary<string, AttributeValue>
                        {
                            ["SessionId"] = new AttributeValue { S = sessionId }
                        }
                    };

                    await _dynamoDbClient.DeleteItemAsync(deleteRequest);
                    deletedCount++;

                    _context.Logger.LogInformation($"[ClearNoteReviewData] Deleted review session record: {sessionId}");
                }
            }
            catch (Exception ex)
            {
                _context.Logger.LogError($"[ClearNoteReviewData] Error clearing review sessions for note {noteId}: {ex.Message}");
                // Continue execution - don't fail the entire operation
            }

            return deletedCount;
        }

        private APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse(object data)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new { success = true, data = data }),
                Headers = GetCorsHeaders()
            };
        }

        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(int statusCode, string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = statusCode,
                Body = JsonHelper.Serialize(new { success = false, message = message }),
                Headers = GetCorsHeaders()
            };
        }

        private Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS" },
                { "Access-Control-Allow-Headers", "Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, x-user-id" }
            };
        }

        private string AddPadding(string base64String)
        {
            switch (base64String.Length % 4)
            {
                case 2: return base64String + "==";
                case 3: return base64String + "=";
                default: return base64String;
            }
        }
    }
}
