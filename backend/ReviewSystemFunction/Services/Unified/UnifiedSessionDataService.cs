using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Unified session data service for database operations
    /// Handles all database interactions for the unified review system
    /// </summary>
    public class UnifiedSessionDataService : IUnifiedSessionDataService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _atomsTableName;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _unifiedAttemptsTableName;

        public UnifiedSessionDataService(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
        }

        /// <summary>
        /// Save unified session to database
        /// </summary>
        public async Task SaveUnifiedSessionAsync(UnifiedReviewSession session, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Saving unified session: {session.SessionId}");

            try
            {
                var item = new Dictionary<string, AttributeValue>
                {
                    ["SessionId"] = new AttributeValue { S = session.SessionId },
                    ["UserId"] = new AttributeValue { S = session.UserId },
                    ["StartTime"] = new AttributeValue { S = session.StartTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["Status"] = new AttributeValue { S = session.Status },
                    ["CurrentAtomIndex"] = new AttributeValue { N = session.CurrentAtomIndex.ToString() },
                    ["AtomProgresses"] = new AttributeValue { S = JsonConvert.SerializeObject(session.AtomProgresses) },
                    ["Settings"] = new AttributeValue { S = JsonConvert.SerializeObject(session.Settings) },
                    ["Metrics"] = new AttributeValue { S = JsonConvert.SerializeObject(session.Metrics) },
                    ["LastActivityTime"] = new AttributeValue { S = session.LastActivityTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["TTL"] = new AttributeValue { N = session.TTL.ToString() }
                };

                if (session.EndTime.HasValue)
                {
                    item["EndTime"] = new AttributeValue { S = session.EndTime.Value.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
                }

                var request = new PutItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(request);
                context.Logger.LogInformation($"[UnifiedSessionData] Successfully saved session: {session.SessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error saving session: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Load unified session from database
        /// </summary>
        public async Task<UnifiedReviewSession> LoadUnifiedSessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Loading unified session: {sessionId}");

            try
            {
                var request = new GetItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(request);

                if (!response.Item.Any())
                {
                    context.Logger.LogWarning($"[UnifiedSessionData] Session not found: {sessionId}");
                    return null;
                }

                var session = new UnifiedReviewSession
                {
                    SessionId = response.Item["SessionId"].S,
                    UserId = response.Item["UserId"].S,
                    StartTime = DateTime.Parse(response.Item["StartTime"].S),
                    Status = response.Item["Status"].S,
                    CurrentAtomIndex = int.Parse(response.Item["CurrentAtomIndex"].N),
                    AtomProgresses = JsonConvert.DeserializeObject<List<UnifiedAtomProgress>>(response.Item["AtomProgresses"].S),
                    Settings = JsonConvert.DeserializeObject<UnifiedSessionSettings>(response.Item["Settings"].S),
                    Metrics = JsonConvert.DeserializeObject<UnifiedSessionMetrics>(response.Item["Metrics"].S),
                    LastActivityTime = DateTime.Parse(response.Item["LastActivityTime"].S),
                    TTL = long.Parse(response.Item["TTL"].N)
                };

                if (response.Item.ContainsKey("EndTime"))
                {
                    session.EndTime = DateTime.Parse(response.Item["EndTime"].S);
                }

                context.Logger.LogInformation($"[UnifiedSessionData] Successfully loaded session: {sessionId}");
                return session;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error loading session: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Update unified session in database
        /// </summary>
        public async Task UpdateUnifiedSessionAsync(UnifiedReviewSession session, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Updating unified session: {session.SessionId}");

            try
            {
                session.LastActivityTime = DateTime.UtcNow;

                var updateExpression = "SET #status = :status, #currentAtomIndex = :currentAtomIndex, " +
                                     "#atomProgresses = :atomProgresses, #metrics = :metrics, " +
                                     "#lastActivityTime = :lastActivityTime";

                var expressionAttributeNames = new Dictionary<string, string>
                {
                    ["#status"] = "Status",
                    ["#currentAtomIndex"] = "CurrentAtomIndex",
                    ["#atomProgresses"] = "AtomProgresses",
                    ["#metrics"] = "Metrics",
                    ["#lastActivityTime"] = "LastActivityTime"
                };

                var expressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":status"] = new AttributeValue { S = session.Status },
                    [":currentAtomIndex"] = new AttributeValue { N = session.CurrentAtomIndex.ToString() },
                    [":atomProgresses"] = new AttributeValue { S = JsonConvert.SerializeObject(session.AtomProgresses) },
                    [":metrics"] = new AttributeValue { S = JsonConvert.SerializeObject(session.Metrics) },
                    [":lastActivityTime"] = new AttributeValue { S = session.LastActivityTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                };

                if (session.EndTime.HasValue)
                {
                    updateExpression += ", #endTime = :endTime";
                    expressionAttributeNames["#endTime"] = "EndTime";
                    expressionAttributeValues[":endTime"] = new AttributeValue { S = session.EndTime.Value.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
                }

                var request = new UpdateItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = session.SessionId }
                    },
                    UpdateExpression = updateExpression,
                    ExpressionAttributeNames = expressionAttributeNames,
                    ExpressionAttributeValues = expressionAttributeValues
                };

                await _dynamoDbClient.UpdateItemAsync(request);
                context.Logger.LogInformation($"[UnifiedSessionData] Successfully updated session: {session.SessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error updating session: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Delete unified session from database
        /// </summary>
        public async Task DeleteUnifiedSessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Deleting unified session: {sessionId}");

            try
            {
                var request = new DeleteItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId }
                    }
                };

                await _dynamoDbClient.DeleteItemAsync(request);
                context.Logger.LogInformation($"[UnifiedSessionData] Successfully deleted session: {sessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error deleting session: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Save atom attempt to database
        /// </summary>
        public async Task SaveAtomAttemptAsync(string sessionId, string atomId, UnifiedAttempt attempt, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Saving atom attempt: {attempt.AttemptId}");

            try
            {
                var item = new Dictionary<string, AttributeValue>
                {
                    ["AttemptId"] = new AttributeValue { S = attempt.AttemptId },
                    ["SessionId"] = new AttributeValue { S = sessionId },
                    ["AtomId"] = new AttributeValue { S = atomId ?? "" },
                    ["Level"] = new AttributeValue { N = attempt.Level.ToString() },
                    ["AttemptNumber"] = new AttributeValue { N = attempt.AttemptNumber.ToString() },
                    ["Timestamp"] = new AttributeValue { S = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["QuestionType"] = new AttributeValue { S = attempt.QuestionType ?? "" },
                    ["UserAnswer"] = new AttributeValue { S = attempt.UserAnswer ?? "" },
                    ["IsCorrect"] = new AttributeValue { BOOL = attempt.IsCorrect },
                    ["Score"] = new AttributeValue { N = attempt.Score.ToString() },
                    ["ResponseTimeMs"] = new AttributeValue { N = attempt.ResponseTimeMs.ToString() },
                    ["EvaluationResult"] = new AttributeValue { S = JsonConvert.SerializeObject(attempt.EvaluationResult) },
                    ["TTL"] = new AttributeValue { N = ((DateTimeOffset)attempt.Timestamp.AddDays(30)).ToUnixTimeSeconds().ToString() }
                };

                var request = new PutItemRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(request);
                context.Logger.LogInformation($"[UnifiedSessionData] Successfully saved attempt: {attempt.AttemptId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error saving attempt: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Load atoms for review with their current progression state
        /// Embeds logic from GetDueReviewsHandler and individual level services
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> LoadAtomsForReviewAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Loading atoms for review for user: {userId}, limit: {maxAtoms}");

            try
            {
                // Use Query with GSI for better performance
                var queryRequest = new QueryRequest
                {
                    TableName = _atomsTableName,
                    IndexName = "UserId-CreatedAt-index", // Use the existing GSI
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    },
                    Limit = maxAtoms * 2, // Get more than needed for priority filtering
                    ScanIndexForward = false // Get newest atoms first
                };

                context.Logger.LogInformation($"[UnifiedSessionData] Executing query for user: {userId} with limit: {maxAtoms * 2}");

                // Add timeout protection
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(30));
                var response = await _dynamoDbClient.QueryAsync(queryRequest, cts.Token);
                var atoms = new List<UnifiedAtomForReview>();

                context.Logger.LogInformation($"[UnifiedSessionData] Query returned {response.Items.Count} items");

                foreach (var item in response.Items)
                {
                    var atom = new UnifiedAtomForReview
                    {
                        AtomId = item["AtomId"].S,
                        UserId = item["UserId"].S,
                        Title = item.ContainsKey("Title") ? item["Title"].S : "",
                        Content = item.ContainsKey("Content") ? item["Content"].S : "",
                        NoteId = item.ContainsKey("NoteId") ? item["NoteId"].S : "",
                        Type = item.ContainsKey("Type") ? item["Type"].S : "concept",
                        Tags = item.ContainsKey("Tags") ? item["Tags"].SS?.ToList() ?? new List<string>() : new List<string>(),
                        CurrentLevel = item.ContainsKey("CurrentLevel") ? int.Parse(item["CurrentLevel"].N) : 1,
                        MaxLevel = item.ContainsKey("MaxLevel") ? int.Parse(item["MaxLevel"].N) : 3,
                        Priority = item.ContainsKey("Priority") ? double.Parse(item["Priority"].N) : 0.5,
                        LastReviewDate = item.ContainsKey("LastReviewDate") ? item["LastReviewDate"].S : null,

                        // Priority calculation factors
                        DifficultyScore = item.ContainsKey("DifficultyScore") ? double.Parse(item["DifficultyScore"].N) : 0.5,
                        ImportanceScore = item.ContainsKey("ImportanceScore") ? double.Parse(item["ImportanceScore"].N) : 0.5,
                        
                        // Level-specific status
                        Level1Status = item.ContainsKey("Level1Status") ? item["Level1Status"].S : "not_started",
                        Level2Status = item.ContainsKey("Level2Status") ? item["Level2Status"].S : "locked",
                        Level3Status = item.ContainsKey("Level3Status") ? item["Level3Status"].S : "locked",
                        
                        // Level-specific attempt tracking
                        Level1AttemptCount = item.ContainsKey("Level1AttemptCount") ? int.Parse(item["Level1AttemptCount"].N) : 0,
                        Level1CorrectCount = item.ContainsKey("Level1CorrectCount") ? int.Parse(item["Level1CorrectCount"].N) : 0,
                        LastLevel1QuestionType = item.ContainsKey("LastLevel1QuestionType") ? item["LastLevel1QuestionType"].S : null,
                        LastLevel1Date = item.ContainsKey("LastLevel1Date") ? item["LastLevel1Date"].S : null,
                        BestLevel1Score = item.ContainsKey("BestLevel1Score") ? int.Parse(item["BestLevel1Score"].N) : 0,
                        
                        LastLevel2QuestionType = item.ContainsKey("LastLevel2QuestionType") ? item["LastLevel2QuestionType"].S : null,
                        LastLevel2Date = item.ContainsKey("LastLevel2Date") ? item["LastLevel2Date"].S : null,
                        BestLevel2Score = item.ContainsKey("BestLevel2Score") ? int.Parse(item["BestLevel2Score"].N) : 0,
                        Level3Unlocked = item.ContainsKey("Level3Unlocked") ? (item["Level3Unlocked"].BOOL ?? false) : false,
                        
                        LastLevel3QuestionType = item.ContainsKey("LastLevel3QuestionType") ? item["LastLevel3QuestionType"].S : null,
                        LastLevel3Date = item.ContainsKey("LastLevel3Date") ? item["LastLevel3Date"].S : null,
                        LastLevel3Score = item.ContainsKey("LastLevel3Score") ? int.Parse(item["LastLevel3Score"].N) : 0,
                        Level3Mastered = item.ContainsKey("Level3Mastered") ? (item["Level3Mastered"].BOOL ?? false) : false,
                        
                        // Mastery tracking
                        Level1Mastery = item.ContainsKey("Level1Mastery") ? double.Parse(item["Level1Mastery"].N) : 0.0,
                        Level2Mastery = item.ContainsKey("Level2Mastery") ? double.Parse(item["Level2Mastery"].N) : 0.0,
                        Level3Mastery = item.ContainsKey("Level3Mastery") ? double.Parse(item["Level3Mastery"].N) : 0.0,
                        HasAchievedFullMastery = item.ContainsKey("HasAchievedFullMastery") ? (item["HasAchievedFullMastery"].BOOL ?? false) : false
                    };

                    atoms.Add(atom);
                }

                // Sort by priority and take the requested number
                var sortedAtoms = atoms.OrderByDescending(a => a.Priority).Take(maxAtoms).ToList();

                context.Logger.LogInformation($"[UnifiedSessionData] Loaded {sortedAtoms.Count} atoms for review");
                return sortedAtoms;
            }
            catch (OperationCanceledException ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Query timed out after 30 seconds: {ex.Message}");
                context.Logger.LogWarning($"[UnifiedSessionData] Returning empty list due to timeout");
                return new List<UnifiedAtomForReview>();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error loading atoms for review: {ex.Message}");
                context.Logger.LogError($"[UnifiedSessionData] Stack trace: {ex.StackTrace}");

                // Return empty list instead of throwing to prevent timeout
                context.Logger.LogWarning($"[UnifiedSessionData] Returning empty list due to error");
                return new List<UnifiedAtomForReview>();
            }
        }

        /// <summary>
        /// Update atom progression in the main atoms table
        /// Embeds logic from individual level services
        /// </summary>
        public async Task UpdateAtomProgressionInMainTableAsync(
            string atomId,
            string userId,
            UnifiedAtomProgress atomProgress,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Updating atom progression for: {atomId}");

            try
            {
                var updateExpression = "SET #lastReviewDate = :lastReviewDate, #priority = :priority";
                var expressionAttributeNames = new Dictionary<string, string>
                {
                    ["#lastReviewDate"] = "LastReviewDate",
                    ["#priority"] = "Priority",
                    ["#userId"] = "UserId"
                };
                var expressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":lastReviewDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    [":priority"] = new AttributeValue { N = "0.5" }, // Will be calculated based on performance
                    [":userId"] = new AttributeValue { S = userId }
                };

                // Update level-specific status based on progression
                if (atomProgress.Level1Passed)
                {
                    updateExpression += ", #level1Status = :level1Status, #level1Date = :level1Date";
                    expressionAttributeNames["#level1Status"] = "Level1Status";
                    expressionAttributeNames["#level1Date"] = "LastLevel1Date";
                    expressionAttributeValues[":level1Status"] = new AttributeValue { S = "completed" };
                    expressionAttributeValues[":level1Date"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
                }

                if (atomProgress.Level2Passed)
                {
                    updateExpression += ", #level2Status = :level2Status, #level2Date = :level2Date";
                    expressionAttributeNames["#level2Status"] = "Level2Status";
                    expressionAttributeNames["#level2Date"] = "LastLevel2Date";
                    expressionAttributeValues[":level2Status"] = new AttributeValue { S = "completed" };
                    expressionAttributeValues[":level2Date"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
                }

                if (atomProgress.Level3Passed)
                {
                    updateExpression += ", #level3Status = :level3Status, #level3Date = :level3Date";
                    expressionAttributeNames["#level3Status"] = "Level3Status";
                    expressionAttributeNames["#level3Date"] = "LastLevel3Date";
                    expressionAttributeValues[":level3Status"] = new AttributeValue { S = "completed" };
                    expressionAttributeValues[":level3Date"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
                }

                var request = new UpdateItemRequest
                {
                    TableName = _atomsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                        // Note: UserId is not part of the key schema for Atoms table
                    },
                    UpdateExpression = updateExpression,
                    ExpressionAttributeNames = expressionAttributeNames,
                    ExpressionAttributeValues = expressionAttributeValues,
                    // Add condition to ensure we're updating the correct user's atom
                    ConditionExpression = "#userId = :userId",
                };

                await _dynamoDbClient.UpdateItemAsync(request);
                context.Logger.LogInformation($"[UnifiedSessionData] Successfully updated atom progression: {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error updating atom progression: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Find active sessions for a user within a date range
        /// Used to enforce "1 session per day" rule
        /// Fixed to use proper DynamoDB query syntax
        /// </summary>
        public async Task<List<UnifiedReviewSession>> FindUserSessionsByDateRangeAsync(
            string userId,
            DateTime startDate,
            DateTime endDate,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Finding sessions for user {userId} between {startDate:yyyy-MM-dd HH:mm:ss} and {endDate:yyyy-MM-dd HH:mm:ss}");

            try
            {
                var sessions = new List<UnifiedReviewSession>();

                // Use Query on UserIdIndex GSI - simple and efficient
                // This GSI has only UserId as partition key, so we get all sessions for the user
                var queryRequest = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    IndexName = "UserIdIndex",
                    KeyConditionExpression = "UserId = :userId",
                    // Filter by active status only - date filtering will be done in application code
                    FilterExpression = "#status = :activeStatus",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":activeStatus"] = new AttributeValue { S = "active" }
                    }
                };

                context.Logger.LogInformation($"[UnifiedSessionData] Executing query with UserId: {userId}");
                context.Logger.LogInformation($"[UnifiedSessionData] Date range filter (app-level): {startDate:yyyy-MM-ddTHH:mm:ss.fffZ} to {endDate:yyyy-MM-ddTHH:mm:ss.fffZ}");
                context.Logger.LogInformation($"[UnifiedSessionData] Using UserIdIndex GSI for efficient lookup");

                var response = await _dynamoDbClient.QueryAsync(queryRequest);

                context.Logger.LogInformation($"[UnifiedSessionData] Query returned {response.Items.Count} items before filtering");

                foreach (var item in response.Items)
                {
                    var session = ConvertDynamoItemToUnifiedSession(item, context);
                    if (session != null)
                    {
                        // Session is already filtered by GSI (UserId) and FilterExpression (date range + Status = active)
                        // But let's add extra validation to be absolutely sure
                        if (session.StartTime >= startDate && session.StartTime < endDate && session.Status == "active")
                        {
                            context.Logger.LogInformation($"[UnifiedSessionData] Found valid active session: {session.SessionId} created at {session.StartTime:yyyy-MM-dd HH:mm:ss}");
                            sessions.Add(session);
                        }
                        else
                        {
                            context.Logger.LogWarning($"[UnifiedSessionData] Session failed validation: {session.SessionId} (StartTime: {session.StartTime:yyyy-MM-dd HH:mm:ss}, Status: {session.Status})");
                        }
                    }
                }

                context.Logger.LogInformation($"[UnifiedSessionData] Found {sessions.Count} active sessions for user {userId} in date range");

                // Log details of found sessions for debugging
                foreach (var session in sessions)
                {
                    context.Logger.LogInformation($"[UnifiedSessionData] Active session found: {session.SessionId} created at {session.StartTime:yyyy-MM-dd HH:mm:ss}");
                }

                return sessions;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error finding sessions for user {userId}: {ex.Message}");
                context.Logger.LogError($"[UnifiedSessionData] Exception details: {ex}");

                // Don't throw - return empty list to allow session creation to proceed
                // This ensures system remains functional even if query fails
                context.Logger.LogWarning($"[UnifiedSessionData] Returning empty session list due to query error - new session creation will be allowed");
                return new List<UnifiedReviewSession>();
            }
        }

        /// <summary>
        /// Convert DynamoDB item to UnifiedReviewSession object
        /// </summary>
        private UnifiedReviewSession ConvertDynamoItemToUnifiedSession(Dictionary<string, AttributeValue> item, ILambdaContext context)
        {
            try
            {
                var session = new UnifiedReviewSession
                {
                    SessionId = item["SessionId"].S,
                    UserId = item["UserId"].S,
                    StartTime = DateTime.Parse(item["StartTime"].S),
                    Status = item["Status"].S,
                    CurrentAtomIndex = int.Parse(item["CurrentAtomIndex"].N),
                    LastActivityTime = DateTime.Parse(item["LastActivityTime"].S),
                    TTL = long.Parse(item["TTL"].N)
                };

                if (item.ContainsKey("EndTime") && !string.IsNullOrEmpty(item["EndTime"].S))
                {
                    session.EndTime = DateTime.Parse(item["EndTime"].S);
                }

                if (item.ContainsKey("AtomProgresses") && !string.IsNullOrEmpty(item["AtomProgresses"].S))
                {
                    session.AtomProgresses = JsonConvert.DeserializeObject<List<UnifiedAtomProgress>>(item["AtomProgresses"].S) ?? new List<UnifiedAtomProgress>();
                }

                if (item.ContainsKey("Settings") && !string.IsNullOrEmpty(item["Settings"].S))
                {
                    session.Settings = JsonConvert.DeserializeObject<UnifiedSessionSettings>(item["Settings"].S) ?? new UnifiedSessionSettings();
                }

                if (item.ContainsKey("Metrics") && !string.IsNullOrEmpty(item["Metrics"].S))
                {
                    session.Metrics = JsonConvert.DeserializeObject<UnifiedSessionMetrics>(item["Metrics"].S) ?? new UnifiedSessionMetrics();
                }

                return session;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error converting DynamoDB item to session: {ex.Message}");
                return null;
            }
        }
    }
}
