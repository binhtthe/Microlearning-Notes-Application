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
        /// Check if an atom was reviewed today using UnifiedAttempts table
        /// Replaces the LastReviewedToday field from Atom model
        /// </summary>
        public async Task<bool> WasAtomReviewedTodayAsync(string atomId, string userId, ILambdaContext context)
        {
            try
            {
                var today = DateTime.UtcNow.Date;
                var todayStart = today.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
                var todayEnd = today.AddDays(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

                context.Logger.LogInformation($"[UnifiedSessionData] Checking if atom {atomId} was reviewed today ({todayStart} to {todayEnd})");

                // Scan UnifiedAttempts table for today's attempts for this atom
                // Note: This could be optimized with a GSI on AtomId-Timestamp in the future
                var request = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND #timestamp >= :todayStart AND #timestamp < :todayEnd",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#timestamp"] = "Timestamp"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId },
                        [":todayStart"] = new AttributeValue { S = todayStart },
                        [":todayEnd"] = new AttributeValue { S = todayEnd }
                    },
                    Limit = 1 // We only need to know if any attempts exist
                };

                var response = await _dynamoDbClient.ScanAsync(request);
                bool wasReviewed = response.Items.Count > 0;

                context.Logger.LogInformation($"[UnifiedSessionData] Atom {atomId} was reviewed today: {wasReviewed}");
                return wasReviewed;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error checking if atom was reviewed today: {ex.Message}");
                // Return false on error to be safe (allow review)
                return false;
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
                        // Priority field removed - calculated dynamically from UnifiedAttempts table
                        LastReviewDate = item.ContainsKey("LastReviewDate") ? item["LastReviewDate"].S : null,

                        // Priority calculation factors
                        DifficultyScore = item.ContainsKey("DifficultyScore") ? double.Parse(item["DifficultyScore"].N) : 0.5,
                        ImportanceScore = item.ContainsKey("ImportanceScore") ? double.Parse(item["ImportanceScore"].N) : 0.5,
                        
                        // Level-specific status
                        Level1Status = item.ContainsKey("Level1Status") ? item["Level1Status"].S : "not_started",
                        Level2Status = item.ContainsKey("Level2Status") ? item["Level2Status"].S : "locked",
                        Level3Status = item.ContainsKey("Level3Status") ? item["Level3Status"].S : "locked",
                        
                        // Legacy fields - will be calculated from UnifiedAttempts table after atom creation
                        Level1AttemptCount = 0, // Will be calculated from UnifiedAttempts
                        Level1CorrectCount = 0, // Will be calculated from UnifiedAttempts
                        LastLevel1QuestionType = null, // Will be calculated from UnifiedAttempts
                        LastLevel1Date = null, // Will be calculated from UnifiedAttempts
                        BestLevel1Score = 0, // Will be calculated from UnifiedAttempts

                        LastLevel2QuestionType = null, // Will be calculated from UnifiedAttempts
                        LastLevel2Date = null, // Will be calculated from UnifiedAttempts
                        BestLevel2Score = 0, // Will be calculated from UnifiedAttempts
                        Level3Unlocked = false, // Will be calculated from UnifiedAttempts

                        LastLevel3QuestionType = null, // Will be calculated from UnifiedAttempts
                        LastLevel3Date = null, // Will be calculated from UnifiedAttempts
                        LastLevel3Score = 0, // Will be calculated from UnifiedAttempts
                        Level3Mastered = false, // Will be calculated from UnifiedAttempts

                        // Mastery tracking - will be calculated from UnifiedAttempts table
                        Level1Mastery = 0.0, // Will be calculated from UnifiedAttempts
                        Level2Mastery = 0.0, // Will be calculated from UnifiedAttempts
                        Level3Mastery = 0.0, // Will be calculated from UnifiedAttempts
                        HasAchievedFullMastery = false // Will be calculated from UnifiedAttempts
                    };

                    atoms.Add(atom);
                }

                // Calculate legacy field values from UnifiedAttempts table for each atom
                foreach (var atom in atoms)
                {
                    await PopulateLegacyFieldsFromUnifiedAttemptsAsync(atom, userId, context);
                }

                // Sort by difficulty and importance scores (priority calculation moved to dedicated service)
                var sortedAtoms = atoms.OrderByDescending(a => a.DifficultyScore + a.ImportanceScore).Take(maxAtoms).ToList();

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
        /// Populate legacy fields from UnifiedAttempts table for priority calculation compatibility
        /// Calculates Level1AttemptCount, Level2Mastery, Level3Mastery, etc. from attempt history
        /// </summary>
        private async Task PopulateLegacyFieldsFromUnifiedAttemptsAsync(UnifiedAtomForReview atom, string userId, ILambdaContext context)
        {
            try
            {
                // Query UnifiedAttempts table for this atom's attempt history
                var request = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atom.AtomId },
                        [":userId"] = new AttributeValue { S = userId }
                    }
                };

                var response = await _dynamoDbClient.ScanAsync(request);
                var attempts = new List<UnifiedAttempt>();

                // Parse attempts from DynamoDB response
                foreach (var item in response.Items)
                {
                    var attempt = new UnifiedAttempt
                    {
                        AttemptId = item.GetValueOrDefault("AttemptId")?.S ?? "",
                        Level = item.ContainsKey("Level") ? int.Parse(item["Level"].N) : 1,
                        IsCorrect = item.GetValueOrDefault("IsCorrect")?.BOOL ?? false,
                        Score = item.ContainsKey("Score") ? int.Parse(item["Score"].N) : 0,
                        Timestamp = item.ContainsKey("Timestamp") ? DateTime.Parse(item["Timestamp"].S) : DateTime.UtcNow,
                        QuestionType = item.GetValueOrDefault("QuestionType")?.S ?? ""
                    };
                    attempts.Add(attempt);
                }

                // Calculate Level 1 statistics
                var level1Attempts = attempts.Where(a => a.Level == 1).ToList();
                atom.Level1AttemptCount = level1Attempts.Count;
                atom.Level1CorrectCount = level1Attempts.Count(a => a.IsCorrect);
                atom.BestLevel1Score = level1Attempts.Any() ? level1Attempts.Max(a => a.Score) : 0;
                atom.LastLevel1Date = level1Attempts.Any() ? level1Attempts.Max(a => a.Timestamp).ToString("yyyy-MM-dd") : null;
                atom.LastLevel1QuestionType = level1Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault()?.QuestionType;
                atom.Level1Mastery = level1Attempts.Any() ? level1Attempts.Max(a => a.Score) / 100.0 : 0.0;

                // Calculate Level 2 statistics
                var level2Attempts = attempts.Where(a => a.Level == 2).ToList();
                atom.BestLevel2Score = level2Attempts.Any() ? level2Attempts.Max(a => a.Score) : 0;
                atom.LastLevel2Date = level2Attempts.Any() ? level2Attempts.Max(a => a.Timestamp).ToString("yyyy-MM-dd") : null;
                atom.LastLevel2QuestionType = level2Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault()?.QuestionType;
                atom.Level2Mastery = level2Attempts.Any() ? level2Attempts.Max(a => a.Score) / 100.0 : 0.0;

                // Calculate Level 3 statistics
                var level3Attempts = attempts.Where(a => a.Level == 3).ToList();
                atom.LastLevel3Score = level3Attempts.Any() ? level3Attempts.Max(a => a.Score) : 0;
                atom.LastLevel3Date = level3Attempts.Any() ? level3Attempts.Max(a => a.Timestamp).ToString("yyyy-MM-dd") : null;
                atom.LastLevel3QuestionType = level3Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault()?.QuestionType;
                atom.Level3Mastery = level3Attempts.Any() ? level3Attempts.Max(a => a.Score) / 100.0 : 0.0;
                atom.Level3Mastered = atom.Level3Mastery >= 0.5; // 50% mastery threshold (>= 50 score)
                atom.Level3Unlocked = level2Attempts.Any(a => a.Score >= 70); // Level 3 unlocked if Level 2 score >= 70

                // Calculate overall mastery
                atom.HasAchievedFullMastery = atom.Level1Mastery >= 0.8 && atom.Level2Mastery >= 0.8 && atom.Level3Mastery >= 0.5;

                context.Logger.LogInformation($"[UnifiedSessionData] Populated legacy fields for atom {atom.AtomId}: L1={atom.Level1AttemptCount} attempts, L2={atom.Level2Mastery:F2} mastery, L3={atom.Level3Mastery:F2} mastery");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error populating legacy fields for atom {atom.AtomId}: {ex.Message}");
                // Leave default values on error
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
                // Daily review tracking removed - now handled by UnifiedAttempts table
                // No need to update Atom table fields since review data is stored in UnifiedAttempts
                context.Logger.LogInformation($"[UnifiedSessionData] Atom progression tracking moved to UnifiedAttempts table");

                // For now, we'll skip the database update since all review data is in UnifiedAttempts
                // In the future, this method could update other atom metadata if needed
                return;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error in atom progression update: {ex.Message}");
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
