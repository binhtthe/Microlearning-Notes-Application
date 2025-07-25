using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Service for comprehensive atom lifecycle management across review data tables
    /// Handles hard delete, soft delete, and restore operations for atoms and their associated review data
    /// </summary>
    public partial class UnifiedSessionCleanupService : IUnifiedSessionCleanupService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly UnifiedSessionDataService _sessionDataService;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _unifiedAttemptsTableName;
        private readonly string _unifiedSessionQuestionsTableName;

        public UnifiedSessionCleanupService(
            IAmazonDynamoDB dynamoDbClient,
            UnifiedSessionDataService sessionDataService)
        {
            _dynamoDbClient = dynamoDbClient;
            _sessionDataService = sessionDataService;
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
            _unifiedSessionQuestionsTableName = Environment.GetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE") ?? "UnifiedSessionQuestions";
        }

        /// <summary>
        /// Find all active sessions that contain a specific atom
        /// </summary>
        public async Task<List<UnifiedReviewSession>> FindSessionsContainingAtomAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[SessionCleanup] Finding sessions containing atom: {atomId} for user: {userId}");

            try
            {
                var sessionsWithAtom = new List<UnifiedReviewSession>();

                // Query all active sessions for the user using the UserIdIndex GSI
                var queryRequest = new QueryRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    IndexName = "UserIdIndex",
                    KeyConditionExpression = "UserId = :userId",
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

                var response = await _dynamoDbClient.QueryAsync(queryRequest);
                context.Logger.LogInformation($"[SessionCleanup] Found {response.Items.Count} active sessions for user");

                // Check each session to see if it contains the atom
                foreach (var item in response.Items)
                {
                    try
                    {
                        var session = MapSessionFromDynamoDb(item);
                        
                        // Check if this session contains the atom
                        if (session.AtomProgresses?.Any(ap => ap.AtomId == atomId) == true)
                        {
                            context.Logger.LogInformation($"[SessionCleanup] Session {session.SessionId} contains atom {atomId}");
                            sessionsWithAtom.Add(session);
                        }
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[SessionCleanup] Error parsing session: {ex.Message}");
                        // Continue with other sessions
                    }
                }

                context.Logger.LogInformation($"[SessionCleanup] Found {sessionsWithAtom.Count} sessions containing atom {atomId}");
                return sessionsWithAtom;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SessionCleanup] Error finding sessions containing atom: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Remove an atom from a specific session's AtomProgresses list
        /// </summary>
        public async Task<bool> RemoveAtomFromSessionAsync(
            string sessionId, 
            string atomId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[SessionCleanup] Removing atom {atomId} from session {sessionId}");

            try
            {
                // Get the current session
                var session = await _sessionDataService.LoadUnifiedSessionAsync(sessionId, context);
                if (session == null)
                {
                    context.Logger.LogWarning($"[SessionCleanup] Session {sessionId} not found");
                    return false;
                }

                // Find the atom in the session
                var atomProgressIndex = session.AtomProgresses.FindIndex(ap => ap.AtomId == atomId);
                if (atomProgressIndex == -1)
                {
                    context.Logger.LogWarning($"[SessionCleanup] Atom {atomId} not found in session {sessionId}");
                    return false;
                }

                // Remove the atom from the session
                session.AtomProgresses.RemoveAt(atomProgressIndex);

                // Adjust CurrentAtomIndex if necessary
                if (session.CurrentAtomIndex > atomProgressIndex)
                {
                    session.CurrentAtomIndex--;
                    context.Logger.LogInformation($"[SessionCleanup] Adjusted CurrentAtomIndex to {session.CurrentAtomIndex}");
                }
                else if (session.CurrentAtomIndex == atomProgressIndex)
                {
                    // If we're removing the current atom, we need to handle this carefully
                    if (session.CurrentAtomIndex >= session.AtomProgresses.Count)
                    {
                        // We were on the last atom, move back one if possible
                        session.CurrentAtomIndex = Math.Max(0, session.AtomProgresses.Count - 1);
                    }
                    context.Logger.LogInformation($"[SessionCleanup] Removed current atom, adjusted CurrentAtomIndex to {session.CurrentAtomIndex}");
                }

                // Update session metrics
                session.Metrics.TotalAtoms = session.AtomProgresses.Count;
                session.LastActivityTime = DateTime.UtcNow;

                // Save the updated session
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                context.Logger.LogInformation($"[SessionCleanup] Successfully removed atom {atomId} from session {sessionId}");
                return true;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SessionCleanup] Error removing atom from session: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Clean up all sessions containing a deleted atom
        /// </summary>
        public async Task<int> CleanupSessionsForDeletedAtomAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[SessionCleanup] Starting cleanup for deleted atom: {atomId}");

            try
            {
                // Find all sessions containing this atom
                var sessionsWithAtom = await FindSessionsContainingAtomAsync(atomId, userId, context);
                
                int cleanedUpCount = 0;

                foreach (var session in sessionsWithAtom)
                {
                    try
                    {
                        // Check if removing this atom would leave the session empty
                        if (WouldSessionBeEmptyAfterRemoval(session, atomId, context))
                        {
                            context.Logger.LogInformation($"[SessionCleanup] Session {session.SessionId} would be empty after removal, completing it");
                            await CompleteEmptySessionAsync(session.SessionId, context);
                        }
                        else
                        {
                            // Remove the atom from the session
                            var removed = await RemoveAtomFromSessionAsync(session.SessionId, atomId, context);
                            if (removed)
                            {
                                cleanedUpCount++;
                            }
                        }
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[SessionCleanup] Error cleaning up session {session.SessionId}: {ex.Message}");
                        // Continue with other sessions
                    }
                }

                context.Logger.LogInformation($"[SessionCleanup] Cleaned up {cleanedUpCount} sessions for atom {atomId}");
                return cleanedUpCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SessionCleanup] Error during session cleanup: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Check if removing an atom would leave a session empty
        /// </summary>
        public bool WouldSessionBeEmptyAfterRemoval(
            UnifiedReviewSession session, 
            string atomId, 
            ILambdaContext context)
        {
            if (session.AtomProgresses == null || session.AtomProgresses.Count <= 1)
            {
                context.Logger.LogInformation($"[SessionCleanup] Session {session.SessionId} has {session.AtomProgresses?.Count ?? 0} atoms, would be empty after removal");
                return true;
            }

            return false;
        }

        /// <summary>
        /// Handle session completion when all atoms are removed
        /// </summary>
        public async Task<bool> CompleteEmptySessionAsync(
            string sessionId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[SessionCleanup] Completing empty session: {sessionId}");

            try
            {
                var session = await _sessionDataService.LoadUnifiedSessionAsync(sessionId, context);
                if (session == null)
                {
                    context.Logger.LogWarning($"[SessionCleanup] Session {sessionId} not found for completion");
                    return false;
                }

                // Mark session as completed
                session.Status = "completed";
                session.EndTime = DateTime.UtcNow;
                session.LastActivityTime = DateTime.UtcNow;

                // Update metrics
                session.Metrics.SessionEndTime = DateTime.UtcNow;
                session.Metrics.TotalAtoms = 0;
                session.Metrics.CompletedAtoms = 0;

                // Save the updated session
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                context.Logger.LogInformation($"[SessionCleanup] Successfully completed empty session: {sessionId}");
                return true;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SessionCleanup] Error completing empty session: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Map DynamoDB item to UnifiedReviewSession object
        /// </summary>
        private UnifiedReviewSession MapSessionFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            var session = new UnifiedReviewSession
            {
                SessionId = item["SessionId"].S,
                UserId = item["UserId"].S,
                StartTime = DateTime.Parse(item["StartTime"].S),
                EndTime = item.ContainsKey("EndTime") ? DateTime.Parse(item["EndTime"].S) : null,
                Status = item["Status"].S,
                CurrentAtomIndex = int.Parse(item["CurrentAtomIndex"].N),
                AtomProgresses = JsonConvert.DeserializeObject<List<UnifiedAtomProgress>>(item["AtomProgresses"].S),
                Settings = JsonConvert.DeserializeObject<UnifiedSessionSettings>(item["Settings"].S),
                Metrics = JsonConvert.DeserializeObject<UnifiedSessionMetrics>(item["Metrics"].S),
                LastActivityTime = DateTime.Parse(item["LastActivityTime"].S),
                TTL = long.Parse(item["TTL"].N),
                SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "daily"
            };

            // Load NoteId if present
            if (item.ContainsKey("NoteId"))
            {
                session.NoteId = item["NoteId"].S;
            }

            return session;
        }

        // ===== COMPREHENSIVE ATOM LIFECYCLE MANAGEMENT =====

        /// <summary>
        /// Perform hard delete of an atom and all its associated review data
        /// </summary>
        public async Task<AtomLifecycleResult> HardDeleteAtomAsync(
            string atomId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleManager] Starting hard delete for atom: {atomId}");

            var result = new AtomLifecycleResult
            {
                AtomId = atomId,
                Operation = AtomLifecycleOperation.HardDelete,
                Success = true
            };

            try
            {
                // Step 1: Clean up attempt records
                context.Logger.LogInformation($"[LifecycleManager] Cleaning up attempt records for atom: {atomId}");
                result.AttemptsProcessed = await CleanupAttemptRecordsAsync(atomId, userId, context);

                // Step 2: Clean up question records
                context.Logger.LogInformation($"[LifecycleManager] Cleaning up question records for atom: {atomId}");
                result.QuestionsProcessed = await CleanupQuestionRecordsAsync(atomId, userId, context);

                // Step 3: Clean up session references (existing logic)
                context.Logger.LogInformation($"[LifecycleManager] Cleaning up session references for atom: {atomId}");
                result.SessionsProcessed = await CleanupSessionsForDeletedAtomAsync(atomId, userId, context);

                result.Message = $"Successfully hard deleted atom {atomId}. Processed: {result.AttemptsProcessed} attempts, {result.QuestionsProcessed} questions, {result.SessionsProcessed} sessions.";
                context.Logger.LogInformation($"[LifecycleManager] {result.Message}");

                return result;
            }
            catch (Exception ex)
            {
                result.Success = false;
                result.Message = $"Hard delete failed for atom {atomId}: {ex.Message}";
                result.Errors.Add(ex.Message);
                context.Logger.LogError($"[LifecycleManager] {result.Message}");
                return result;
            }
        }

        /// <summary>
        /// Perform soft delete of an atom (move to trash)
        /// </summary>
        public async Task<AtomLifecycleResult> SoftDeleteAtomAsync(
            string atomId,
            string userId,
            bool preserveReviewData,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleManager] Starting soft delete for atom: {atomId}, preserveReviewData: {preserveReviewData}");

            var result = new AtomLifecycleResult
            {
                AtomId = atomId,
                Operation = AtomLifecycleOperation.SoftDelete,
                Success = true
            };

            try
            {
                if (preserveReviewData)
                {
                    // Mark records as deleted instead of removing them
                    context.Logger.LogInformation($"[LifecycleManager] Marking attempt records as deleted for atom: {atomId}");
                    result.AttemptsProcessed = await MarkAttemptRecordsAsDeletedAsync(atomId, userId, context);

                    context.Logger.LogInformation($"[LifecycleManager] Marking question records as deleted for atom: {atomId}");
                    result.QuestionsProcessed = await MarkQuestionRecordsAsDeletedAsync(atomId, userId, context);
                }
                else
                {
                    // Remove records completely
                    context.Logger.LogInformation($"[LifecycleManager] Removing attempt records for atom: {atomId}");
                    result.AttemptsProcessed = await CleanupAttemptRecordsAsync(atomId, userId, context);

                    context.Logger.LogInformation($"[LifecycleManager] Removing question records for atom: {atomId}");
                    result.QuestionsProcessed = await CleanupQuestionRecordsAsync(atomId, userId, context);
                }

                // Always remove from active sessions
                context.Logger.LogInformation($"[LifecycleManager] Removing from active sessions for atom: {atomId}");
                result.SessionsProcessed = await CleanupSessionsForDeletedAtomAsync(atomId, userId, context);

                result.Message = $"Successfully soft deleted atom {atomId}. Processed: {result.AttemptsProcessed} attempts, {result.QuestionsProcessed} questions, {result.SessionsProcessed} sessions.";
                context.Logger.LogInformation($"[LifecycleManager] {result.Message}");

                return result;
            }
            catch (Exception ex)
            {
                result.Success = false;
                result.Message = $"Soft delete failed for atom {atomId}: {ex.Message}";
                result.Errors.Add(ex.Message);
                context.Logger.LogError($"[LifecycleManager] {result.Message}");
                return result;
            }
        }

        /// <summary>
        /// Restore an atom from trash and recover its review data
        /// </summary>
        public async Task<AtomLifecycleResult> RestoreAtomAsync(
            string atomId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleManager] Starting restore for atom: {atomId}");

            var result = new AtomLifecycleResult
            {
                AtomId = atomId,
                Operation = AtomLifecycleOperation.Restore,
                Success = true
            };

            try
            {
                // Step 1: Restore attempt records
                context.Logger.LogInformation($"[LifecycleManager] Restoring attempt records for atom: {atomId}");
                result.AttemptsProcessed = await RestoreAttemptRecordsAsync(atomId, userId, context);

                // Step 2: Restore question records
                context.Logger.LogInformation($"[LifecycleManager] Restoring question records for atom: {atomId}");
                result.QuestionsProcessed = await RestoreQuestionRecordsAsync(atomId, userId, context);

                // Step 3: Validate restored data
                context.Logger.LogInformation($"[LifecycleManager] Validating restored data for atom: {atomId}");
                var validationResult = await ValidateRestoredDataAsync(atomId, userId, context);

                if (!validationResult.IsValid)
                {
                    result.Warnings.AddRange(validationResult.Issues);
                    result.Warnings.AddRange(validationResult.Warnings);
                }

                result.Message = $"Successfully restored atom {atomId}. Processed: {result.AttemptsProcessed} attempts, {result.QuestionsProcessed} questions. Validation: {(validationResult.IsValid ? "Passed" : "Issues found")}.";
                context.Logger.LogInformation($"[LifecycleManager] {result.Message}");

                return result;
            }
            catch (Exception ex)
            {
                result.Success = false;
                result.Message = $"Restore failed for atom {atomId}: {ex.Message}";
                result.Errors.Add(ex.Message);
                context.Logger.LogError($"[LifecycleManager] {result.Message}");
                return result;
            }
        }

        /// <summary>
        /// Remove all attempt records for a specific atom from UnifiedAttempts table
        /// </summary>
        public async Task<int> CleanupAttemptRecordsAsync(
            string atomId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[AttemptCleanup] Starting cleanup for atom: {atomId}");

            try
            {
                // Scan for all attempts for this atom
                // Note: This uses scan because UnifiedAttempts table uses AttemptId as primary key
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
                context.Logger.LogInformation($"[AttemptCleanup] Found {scanResponse.Items.Count} attempt records for atom {atomId}");

                int deletedCount = 0;

                // Delete each attempt record
                foreach (var item in scanResponse.Items)
                {
                    try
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

                        context.Logger.LogInformation($"[AttemptCleanup] Deleted attempt record: {attemptId}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[AttemptCleanup] Failed to delete attempt record: {ex.Message}");
                        // Continue with other records
                    }
                }

                context.Logger.LogInformation($"[AttemptCleanup] Successfully deleted {deletedCount} attempt records for atom {atomId}");
                return deletedCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[AttemptCleanup] Error cleaning up attempt records for atom {atomId}: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Remove all generated questions for a specific atom from UnifiedSessionQuestions table
        /// </summary>
        public async Task<int> CleanupQuestionRecordsAsync(
            string atomId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[QuestionCleanup] Starting cleanup for atom: {atomId}");

            try
            {
                // Scan for all questions for this atom
                // Note: UnifiedSessionQuestions uses SessionId as hash key and AtomId_Level as range key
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
                context.Logger.LogInformation($"[QuestionCleanup] Found {scanResponse.Items.Count} question records for atom {atomId}");

                int deletedCount = 0;

                // Delete each question record
                foreach (var item in scanResponse.Items)
                {
                    try
                    {
                        var sessionId = item["SessionId"].S;
                        var atomIdLevel = item["AtomId_Level"].S;

                        var deleteRequest = new DeleteItemRequest
                        {
                            TableName = _unifiedSessionQuestionsTableName,
                            Key = new Dictionary<string, AttributeValue>
                            {
                                ["SessionId"] = new AttributeValue { S = sessionId },
                                ["AtomId_Level"] = new AttributeValue { S = atomIdLevel }
                            }
                        };

                        await _dynamoDbClient.DeleteItemAsync(deleteRequest);
                        deletedCount++;

                        context.Logger.LogInformation($"[QuestionCleanup] Deleted question record: {sessionId}#{atomIdLevel}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[QuestionCleanup] Failed to delete question record: {ex.Message}");
                        // Continue with other records
                    }
                }

                context.Logger.LogInformation($"[QuestionCleanup] Successfully deleted {deletedCount} question records for atom {atomId}");
                return deletedCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionCleanup] Error cleaning up question records for atom {atomId}: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Mark attempt records as deleted (soft delete) instead of removing them
        /// </summary>
        public async Task<int> MarkAttemptRecordsAsDeletedAsync(
            string atomId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[AttemptSoftDelete] Starting soft delete for atom: {atomId}");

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
                context.Logger.LogInformation($"[AttemptSoftDelete] Found {scanResponse.Items.Count} attempt records for atom {atomId}");

                int markedCount = 0;

                // Mark each attempt record as deleted
                foreach (var item in scanResponse.Items)
                {
                    try
                    {
                        var attemptId = item["AttemptId"].S;

                        var updateRequest = new UpdateItemRequest
                        {
                            TableName = _unifiedAttemptsTableName,
                            Key = new Dictionary<string, AttributeValue>
                            {
                                ["AttemptId"] = new AttributeValue { S = attemptId }
                            },
                            UpdateExpression = "SET IsDeleted = :isDeleted, DeletedAt = :deletedAt",
                            ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                            {
                                [":isDeleted"] = new AttributeValue { BOOL = true },
                                [":deletedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                            }
                        };

                        await _dynamoDbClient.UpdateItemAsync(updateRequest);
                        markedCount++;

                        context.Logger.LogInformation($"[AttemptSoftDelete] Marked attempt record as deleted: {attemptId}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[AttemptSoftDelete] Failed to mark attempt record as deleted: {ex.Message}");
                        // Continue with other records
                    }
                }

                context.Logger.LogInformation($"[AttemptSoftDelete] Successfully marked {markedCount} attempt records as deleted for atom {atomId}");
                return markedCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[AttemptSoftDelete] Error marking attempt records as deleted for atom {atomId}: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Mark question records as deleted (soft delete) instead of removing them
        /// </summary>
        public async Task<int> MarkQuestionRecordsAsDeletedAsync(
            string atomId,
            string userId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[QuestionSoftDelete] Starting soft delete for atom: {atomId}");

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
                context.Logger.LogInformation($"[QuestionSoftDelete] Found {scanResponse.Items.Count} question records for atom {atomId}");

                int markedCount = 0;

                // Mark each question record as deleted
                foreach (var item in scanResponse.Items)
                {
                    try
                    {
                        var sessionId = item["SessionId"].S;
                        var atomIdLevel = item["AtomId_Level"].S;

                        var updateRequest = new UpdateItemRequest
                        {
                            TableName = _unifiedSessionQuestionsTableName,
                            Key = new Dictionary<string, AttributeValue>
                            {
                                ["SessionId"] = new AttributeValue { S = sessionId },
                                ["AtomId_Level"] = new AttributeValue { S = atomIdLevel }
                            },
                            UpdateExpression = "SET IsDeleted = :isDeleted, DeletedAt = :deletedAt",
                            ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                            {
                                [":isDeleted"] = new AttributeValue { BOOL = true },
                                [":deletedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                            }
                        };

                        await _dynamoDbClient.UpdateItemAsync(updateRequest);
                        markedCount++;

                        context.Logger.LogInformation($"[QuestionSoftDelete] Marked question record as deleted: {sessionId}#{atomIdLevel}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[QuestionSoftDelete] Failed to mark question record as deleted: {ex.Message}");
                        // Continue with other records
                    }
                }

                context.Logger.LogInformation($"[QuestionSoftDelete] Successfully marked {markedCount} question records as deleted for atom {atomId}");
                return markedCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionSoftDelete] Error marking question records as deleted for atom {atomId}: {ex.Message}");
                throw;
            }
        }
    }
}
