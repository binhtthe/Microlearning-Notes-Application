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
                    ["TTL"] = new AttributeValue { N = session.TTL.ToString() },
                    ["SessionType"] = new AttributeValue { S = session.SessionType ?? "daily" }
                };

                // Add NoteId if it's a note-specific session
                if (!string.IsNullOrEmpty(session.NoteId))
                {
                    item["NoteId"] = new AttributeValue { S = session.NoteId };
                }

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
                    TTL = long.Parse(response.Item["TTL"].N),
                    SessionType = response.Item.ContainsKey("SessionType") ? response.Item["SessionType"].S : "daily"
                };

                // Load NoteId if present
                if (response.Item.ContainsKey("NoteId"))
                {
                    session.NoteId = response.Item["NoteId"].S;
                }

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

                // Scan UnifiedAttempts table for today's attempts for this atom by this user
                // Note: This could be optimized with a GSI on AtomId-Timestamp in the future
                var request = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND #timestamp >= :todayStart AND #timestamp < :todayEnd AND (UserId = :userId OR attribute_not_exists(UserId))",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#timestamp"] = "Timestamp"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId },
                        [":todayStart"] = new AttributeValue { S = todayStart },
                        [":todayEnd"] = new AttributeValue { S = todayEnd },
                        [":userId"] = new AttributeValue { S = userId }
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
                    ["AtomId"] = new AttributeValue { S = attempt.AtomId ?? atomId ?? "" },
                    ["UserId"] = new AttributeValue { S = attempt.UserId ?? "" },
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

                // Add QuestionId if available
                if (!string.IsNullOrEmpty(attempt.QuestionId))
                {
                    item["QuestionId"] = new AttributeValue { S = attempt.QuestionId };
                }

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
                    // Filter out archived and deleted atoms at the database level
                    FilterExpression = "(attribute_not_exists(IsArchived) OR IsArchived = :isArchivedFalse) AND (attribute_not_exists(IsDeleted) OR IsDeleted = :isDeletedFalse)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":isArchivedFalse"] = new AttributeValue { BOOL = false },
                        [":isDeletedFalse"] = new AttributeValue { BOOL = false }
                    },
                    Limit = maxAtoms * 2, // Get more than needed for priority filtering
                    ScanIndexForward = false // Get newest atoms first
                };

                context.Logger.LogInformation($"[UnifiedSessionData] Executing query for user: {userId} with limit: {maxAtoms * 2}, filtering out archived and deleted atoms");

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
                        ReviewLevel = item.ContainsKey("ReviewLevel") ? int.Parse(item["ReviewLevel"].N) : 1,
                        // Priority field removed - calculated dynamically from UnifiedAttempts table
                        LastReviewDate = item.ContainsKey("LastReviewDate") ? item["LastReviewDate"].S : null,

                        // Priority calculation factors
                        DifficultyScore = item.ContainsKey("DifficultyScore") ? double.Parse(item["DifficultyScore"].N) : 0.5,
                        ImportanceScore = item.ContainsKey("ImportanceScore") ? double.Parse(item["ImportanceScore"].N) : 0.5,
                        
                        // Level-specific status
                        Level1Status = item.ContainsKey("Level1Status") ? item["Level1Status"].S : "not_started",
                        Level2Status = item.ContainsKey("Level2Status") ? item["Level2Status"].S : "locked",
                        Level3Status = item.ContainsKey("Level3Status") ? item["Level3Status"].S : "locked",
                        
                        // Statistics fields - will be calculated from UnifiedAttempts table
                        Level1AttemptCount = 0,
                        Level1CorrectCount = 0,
                        LastLevel1QuestionType = null,
                        LastLevel1Date = null,
                        BestLevel1Score = 0,

                        LastLevel2QuestionType = null,
                        LastLevel2Date = null,
                        BestLevel2Score = 0,
                        Level3Unlocked = false,

                        LastLevel3QuestionType = null,
                        LastLevel3Date = null,
                        LastLevel3Score = 0,
                        Level3Mastered = false,

                        // Mastery tracking
                        Level1Mastery = 0.0,
                        Level2Mastery = 0.0,
                        Level3Mastery = 0.0,
                        HasAchievedFullMastery = false
                    };

                    atoms.Add(atom);
                }

                // Calculate current statistics from UnifiedAttempts table for each atom
                foreach (var atom in atoms)
                {
                    await CalculateAtomStatisticsFromAttemptsAsync(atom, userId, context);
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
        /// Calculate current statistics from UnifiedAttempts table for priority calculation
        /// Calculates Level1AttemptCount, Level2Mastery, Level3Mastery, etc. from attempt history
        /// </summary>
        public async Task CalculateAtomStatisticsFromAttemptsAsync(UnifiedAtomForReview atom, string userId, ILambdaContext context)
        {
            try
            {
                // Query UnifiedAttempts table for this atom's attempt history
                // Handle backward compatibility: some attempts may not have UserId field
                var request = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND (UserId = :userId OR attribute_not_exists(UserId))",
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
                        QuestionId = item.GetValueOrDefault("QuestionId")?.S, // Parse QuestionId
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

                // Update level status fields based on attempt statistics
                // Level 1 Status: completed if 3+ correct attempts, failed if 3+ attempts with <3 correct, not_started if no attempts
                context.Logger.LogInformation($"[UnifiedSessionData] Level 1 status calculation for {atom.AtomId}: AttemptCount={atom.Level1AttemptCount}, CorrectCount={atom.Level1CorrectCount}");

                if (atom.Level1AttemptCount >= 3 && atom.Level1CorrectCount >= 3)
                {
                    atom.Level1Status = "completed";
                    context.Logger.LogInformation($"[UnifiedSessionData] Set Level1Status to completed for {atom.AtomId}");
                }
                else if (atom.Level1AttemptCount >= 3)
                {
                    atom.Level1Status = "failed";
                    context.Logger.LogInformation($"[UnifiedSessionData] Set Level1Status to failed for {atom.AtomId}");
                }
                else if (atom.Level1AttemptCount > 0)
                {
                    atom.Level1Status = "in_progress";
                    context.Logger.LogInformation($"[UnifiedSessionData] Set Level1Status to in_progress for {atom.AtomId}");
                }
                else
                {
                    atom.Level1Status = "not_started";
                    context.Logger.LogInformation($"[UnifiedSessionData] Set Level1Status to not_started for {atom.AtomId}");
                }

                // Level 2 Status: completed if best score >= 70, failed if attempted but score < 70, locked if Level 1 not completed
                if (atom.Level1Status != "completed")
                {
                    atom.Level2Status = "locked";
                }
                else if (atom.BestLevel2Score >= 70)
                {
                    atom.Level2Status = "completed";
                }
                else if (level2Attempts.Any())
                {
                    atom.Level2Status = "failed";
                }
                else
                {
                    atom.Level2Status = "not_started";
                }

                // Level 3 Status: completed if best score >= 50, failed if attempted but score < 50, locked if Level 2 not completed
                if (atom.Level2Status != "completed")
                {
                    atom.Level3Status = "locked";
                }
                else if (atom.LastLevel3Score >= 50)
                {
                    atom.Level3Status = "completed";
                }
                else if (level3Attempts.Any())
                {
                    atom.Level3Status = "failed";
                }
                else
                {
                    atom.Level3Status = "not_started";
                }

                context.Logger.LogInformation($"[UnifiedSessionData] Calculated statistics for atom {atom.AtomId}: L1={atom.Level1AttemptCount} attempts ({atom.Level1Status}), L2={atom.Level2Mastery:F2} mastery ({atom.Level2Status}), L3={atom.Level3Mastery:F2} mastery ({atom.Level3Status})");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error calculating statistics for atom {atom.AtomId}: {ex.Message}");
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
                // Review data is stored in UnifiedAttempts table
                context.Logger.LogInformation($"[UnifiedSessionData] Atom progression tracking handled by UnifiedAttempts table");

                // Skip database update since all review data is in UnifiedAttempts
                // This method could update other atom metadata if needed in the future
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
                    // Filter by active OR paused status - date filtering will be done in application code
                    FilterExpression = "#status = :activeStatus OR #status = :pausedStatus",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":activeStatus"] = new AttributeValue { S = "active" },
                        [":pausedStatus"] = new AttributeValue { S = "paused" }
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
                        // Session is already filtered by GSI (UserId) and FilterExpression (Status = active OR paused)
                        // But let's add extra validation to be absolutely sure
                        if (session.StartTime >= startDate && session.StartTime < endDate && (session.Status == "active" || session.Status == "paused"))
                        {
                            context.Logger.LogInformation($"[UnifiedSessionData] Found valid active/paused session: {session.SessionId} created at {session.StartTime:yyyy-MM-dd HH:mm:ss}, Status: {session.Status}");
                            sessions.Add(session);
                        }
                        else
                        {
                            context.Logger.LogWarning($"[UnifiedSessionData] Session failed validation: {session.SessionId} (StartTime: {session.StartTime:yyyy-MM-dd HH:mm:ss}, Status: {session.Status})");
                        }
                    }
                }

                context.Logger.LogInformation($"[UnifiedSessionData] Found {sessions.Count} active/paused sessions for user {userId} in date range");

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
        /// Load ALL atoms from a specific note for note-specific review sessions
        /// Unlike the priority-based system, this loads every atom from the note
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> LoadAllAtomsFromNoteAsync(string userId, string noteId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Loading ALL atoms from note {noteId} for user: {userId}");

            try
            {
                // Query atoms by UserId (partition key) and filter by NoteId
                var queryRequest = new QueryRequest
                {
                    TableName = _atomsTableName,
                    IndexName = "UserId-CreatedAt-index", // Use the correct GSI name
                    KeyConditionExpression = "UserId = :userId",
                    FilterExpression = "NoteId = :noteId AND (attribute_not_exists(IsArchived) OR IsArchived = :isArchivedFalse) AND (attribute_not_exists(IsDeleted) OR IsDeleted = :isDeletedFalse)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":noteId"] = new AttributeValue { S = noteId },
                        [":isArchivedFalse"] = new AttributeValue { BOOL = false },
                        [":isDeletedFalse"] = new AttributeValue { BOOL = false }
                    },
                    ScanIndexForward = false // Get newest atoms first
                };

                context.Logger.LogInformation($"[UnifiedSessionData] Executing note-specific query for user: {userId}, noteId: {noteId}");

                // Add timeout protection
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(30));
                var response = await _dynamoDbClient.QueryAsync(queryRequest, cts.Token);
                var atoms = new List<UnifiedAtomForReview>();

                context.Logger.LogInformation($"[UnifiedSessionData] Note-specific query returned {response.Items.Count} items");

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
                        DifficultyScore = item.ContainsKey("DifficultyScore") ? double.Parse(item["DifficultyScore"].N) : 0.5,
                        ImportanceScore = item.ContainsKey("ImportanceScore") ? double.Parse(item["ImportanceScore"].N) : 0.5
                        // CreatedAt and UpdatedAt properties don't exist in UnifiedAtomForReview model
                    };

                    atoms.Add(atom);
                }

                context.Logger.LogInformation($"[UnifiedSessionData] Loaded {atoms.Count} atoms from note {noteId}");
                return atoms;
            }
            catch (OperationCanceledException ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Note-specific query timed out after 30 seconds: {ex.Message}");
                context.Logger.LogWarning($"[UnifiedSessionData] Returning empty list due to timeout");
                return new List<UnifiedAtomForReview>();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error loading atoms from note {noteId}: {ex.Message}");
                context.Logger.LogError($"[UnifiedSessionData] Stack trace: {ex.StackTrace}");

                // Return empty list instead of throwing to prevent timeout
                context.Logger.LogWarning($"[UnifiedSessionData] Returning empty list due to error");
                return new List<UnifiedAtomForReview>();
            }
        }

        /// <summary>
        /// Synchronize atom completion status between daily and note-specific sessions
        /// When an atom is completed in one session type, update its status in the other type
        /// </summary>
        public async Task SynchronizeAtomCompletionAsync(string userId, string atomId, UnifiedAtomProgress completedAtom, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Synchronizing atom completion for atom {atomId}, user {userId}");

            try
            {
                // Get all active sessions for this user (last 7 days)
                var recentStart = DateTime.UtcNow.AddDays(-7);
                var now = DateTime.UtcNow;

                var activeSessions = await FindUserSessionsByDateRangeAsync(userId, recentStart, now, context);

                // Filter for active sessions that contain this atom
                var sessionsWithAtom = activeSessions.Where(s =>
                    (s.Status == "active" || s.Status == "paused") &&
                    s.AtomProgresses != null &&
                    s.AtomProgresses.Any(ap => ap.AtomId == atomId)).ToList();

                context.Logger.LogInformation($"[UnifiedSessionData] Found {sessionsWithAtom.Count} active sessions containing atom {atomId}");

                foreach (var session in sessionsWithAtom)
                {
                    var atomProgress = session.AtomProgresses.FirstOrDefault(ap => ap.AtomId == atomId);
                    if (atomProgress != null && atomProgress.CompletionStatus != completedAtom.CompletionStatus)
                    {
                        context.Logger.LogInformation($"[UnifiedSessionData] Synchronizing atom {atomId} in session {session.SessionId} from status '{atomProgress.CompletionStatus}' to '{completedAtom.CompletionStatus}'");

                        // Update the atom progress with the completed status
                        atomProgress.CompletionStatus = completedAtom.CompletionStatus;
                        atomProgress.CurrentLevel = completedAtom.CurrentLevel;

                        // Sync attempts if the completed atom has more recent attempts
                        if (completedAtom.Level1Attempts?.Any() == true)
                        {
                            var latestLevel1 = completedAtom.Level1Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault();
                            var existingLevel1 = atomProgress.Level1Attempts?.OrderByDescending(a => a.Timestamp).FirstOrDefault();

                            if (latestLevel1 != null && (existingLevel1 == null || latestLevel1.Timestamp > existingLevel1.Timestamp))
                            {
                                atomProgress.Level1Attempts = completedAtom.Level1Attempts;
                            }
                        }

                        if (completedAtom.Level2Attempts?.Any() == true)
                        {
                            var latestLevel2 = completedAtom.Level2Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault();
                            var existingLevel2 = atomProgress.Level2Attempts?.OrderByDescending(a => a.Timestamp).FirstOrDefault();

                            if (latestLevel2 != null && (existingLevel2 == null || latestLevel2.Timestamp > existingLevel2.Timestamp))
                            {
                                atomProgress.Level2Attempts = completedAtom.Level2Attempts;
                            }
                        }

                        if (completedAtom.Level3Attempts?.Any() == true)
                        {
                            var latestLevel3 = completedAtom.Level3Attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault();
                            var existingLevel3 = atomProgress.Level3Attempts?.OrderByDescending(a => a.Timestamp).FirstOrDefault();

                            if (latestLevel3 != null && (existingLevel3 == null || latestLevel3.Timestamp > existingLevel3.Timestamp))
                            {
                                atomProgress.Level3Attempts = completedAtom.Level3Attempts;
                            }
                        }

                        // Update session metrics if atom was completed
                        if (completedAtom.CompletionStatus == "completed" && atomProgress.CompletionStatus != "completed")
                        {
                            session.Metrics.CompletedAtoms++;

                            // Update level-specific completion counts
                            if (completedAtom.Level1Attempts?.Any(a => a.IsCorrect) == true)
                                session.Metrics.AtomsPassedLevel1++;
                            if (completedAtom.Level2Attempts?.Any(a => a.IsCorrect) == true)
                                session.Metrics.AtomsPassedLevel2++;
                            if (completedAtom.Level3Attempts?.Any(a => a.IsCorrect) == true)
                                session.Metrics.AtomsPassedLevel3++;
                        }

                        // Save the updated session
                        await UpdateUnifiedSessionAsync(session, context);
                        context.Logger.LogInformation($"[UnifiedSessionData] Successfully synchronized atom {atomId} in session {session.SessionId}");
                    }
                }

                context.Logger.LogInformation($"[UnifiedSessionData] Completed synchronization for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error synchronizing atom completion: {ex.Message}");
                context.Logger.LogError($"[UnifiedSessionData] Stack trace: {ex.StackTrace}");
                // Don't throw - synchronization is a best-effort operation
            }
        }

        /// <summary>
        /// Check if an atom has been completed in any active session (daily or note-specific)
        /// This helps prevent duplicate work across session types
        /// </summary>
        public async Task<bool> IsAtomCompletedInAnySessionAsync(string userId, string atomId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Checking if atom {atomId} is completed in any session for user {userId}");

            try
            {
                // Get all active sessions for this user (last 7 days)
                var recentStart = DateTime.UtcNow.AddDays(-7);
                var now = DateTime.UtcNow;

                var activeSessions = await FindUserSessionsByDateRangeAsync(userId, recentStart, now, context);

                // Check if atom is completed in any active session
                var isCompleted = activeSessions.Any(s =>
                    (s.Status == "active" || s.Status == "paused" || s.Status == "completed") &&
                    s.AtomProgresses != null &&
                    s.AtomProgresses.Any(ap => ap.AtomId == atomId && ap.CompletionStatus == "completed"));

                context.Logger.LogInformation($"[UnifiedSessionData] Atom {atomId} completion status: {isCompleted}");
                return isCompleted;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error checking atom completion status: {ex.Message}");
                return false; // Default to not completed on error
            }
        }

        /// <summary>
        /// Get the most recent completion status of an atom across all sessions
        /// Returns the atom progress from the session where it was most recently updated
        /// </summary>
        public async Task<UnifiedAtomProgress> GetMostRecentAtomProgressAsync(string userId, string atomId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedSessionData] Getting most recent progress for atom {atomId}, user {userId}");

            try
            {
                // Get all sessions for this user (last 30 days for comprehensive search)
                var recentStart = DateTime.UtcNow.AddDays(-30);
                var now = DateTime.UtcNow;

                var recentSessions = await FindUserSessionsByDateRangeAsync(userId, recentStart, now, context);

                // Find all atom progresses for this atom across all sessions
                var atomProgresses = new List<(UnifiedAtomProgress progress, DateTime lastUpdate)>();

                foreach (var session in recentSessions)
                {
                    var atomProgress = session.AtomProgresses?.FirstOrDefault(ap => ap.AtomId == atomId);
                    if (atomProgress != null)
                    {
                        // Determine the most recent update time from attempts
                        var lastUpdateTime = session.LastActivityTime;

                        var allAttempts = new List<UnifiedAttempt>();
                        if (atomProgress.Level1Attempts != null) allAttempts.AddRange(atomProgress.Level1Attempts);
                        if (atomProgress.Level2Attempts != null) allAttempts.AddRange(atomProgress.Level2Attempts);
                        if (atomProgress.Level3Attempts != null) allAttempts.AddRange(atomProgress.Level3Attempts);

                        if (allAttempts.Any())
                        {
                            lastUpdateTime = allAttempts.Max(a => a.Timestamp);
                        }

                        atomProgresses.Add((atomProgress, lastUpdateTime));
                    }
                }

                // Return the most recently updated atom progress
                var mostRecent = atomProgresses.OrderByDescending(ap => ap.lastUpdate).FirstOrDefault();

                context.Logger.LogInformation($"[UnifiedSessionData] Found {atomProgresses.Count} atom progresses, returning most recent from {mostRecent.lastUpdate:yyyy-MM-dd HH:mm:ss}");
                return mostRecent.progress;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedSessionData] Error getting most recent atom progress: {ex.Message}");
                return null;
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
                    TTL = long.Parse(item["TTL"].N),
                    SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "daily"
                };

                // Load NoteId if present
                if (item.ContainsKey("NoteId"))
                {
                    session.NoteId = item["NoteId"].S;
                }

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
