using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Extension of UnifiedSessionCleanupService for restore and validation operations
    /// </summary>
    public partial class UnifiedSessionCleanupService
    {
        /// <summary>
        /// Restore attempt records from soft delete state
        /// </summary>
        public async Task<int> RestoreAttemptRecordsAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[AttemptRestore] Starting restore for atom: {atomId}");

            try
            {
                // Scan for all soft-deleted attempts for this atom
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND IsDeleted = :isDeleted",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId },
                        [":isDeleted"] = new AttributeValue { BOOL = true }
                    }
                };

                var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                context.Logger.LogInformation($"[AttemptRestore] Found {scanResponse.Items.Count} soft-deleted attempt records for atom {atomId}");

                int restoredCount = 0;

                // Restore each attempt record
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
                            UpdateExpression = "REMOVE IsDeleted, DeletedAt SET RestoredAt = :restoredAt",
                            ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                            {
                                [":restoredAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                            }
                        };

                        await _dynamoDbClient.UpdateItemAsync(updateRequest);
                        restoredCount++;
                        
                        context.Logger.LogInformation($"[AttemptRestore] Restored attempt record: {attemptId}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[AttemptRestore] Failed to restore attempt record: {ex.Message}");
                        // Continue with other records
                    }
                }

                context.Logger.LogInformation($"[AttemptRestore] Successfully restored {restoredCount} attempt records for atom {atomId}");
                return restoredCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[AttemptRestore] Error restoring attempt records for atom {atomId}: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Restore question records from soft delete state
        /// </summary>
        public async Task<int> RestoreQuestionRecordsAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[QuestionRestore] Starting restore for atom: {atomId}");

            try
            {
                // Scan for all soft-deleted questions for this atom
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "AtomId = :atomId AND IsDeleted = :isDeleted",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId },
                        [":isDeleted"] = new AttributeValue { BOOL = true }
                    }
                };

                var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                context.Logger.LogInformation($"[QuestionRestore] Found {scanResponse.Items.Count} soft-deleted question records for atom {atomId}");

                int restoredCount = 0;

                // Restore each question record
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
                            UpdateExpression = "REMOVE IsDeleted, DeletedAt SET RestoredAt = :restoredAt",
                            ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                            {
                                [":restoredAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                            }
                        };

                        await _dynamoDbClient.UpdateItemAsync(updateRequest);
                        restoredCount++;
                        
                        context.Logger.LogInformation($"[QuestionRestore] Restored question record: {sessionId}#{atomIdLevel}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[QuestionRestore] Failed to restore question record: {ex.Message}");
                        // Continue with other records
                    }
                }

                context.Logger.LogInformation($"[QuestionRestore] Successfully restored {restoredCount} question records for atom {atomId}");
                return restoredCount;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionRestore] Error restoring question records for atom {atomId}: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Validate that restored review data is still consistent and valid
        /// </summary>
        public async Task<DataValidationResult> ValidateRestoredDataAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[DataValidation] Starting validation for atom: {atomId}");

            var result = new DataValidationResult
            {
                IsValid = true
            };

            try
            {
                // Validate attempt records
                await ValidateAttemptRecordsAsync(atomId, userId, result, context);

                // Validate question records
                await ValidateQuestionRecordsAsync(atomId, userId, result, context);

                // Validate session references
                await ValidateSessionReferencesAsync(atomId, userId, result, context);

                result.IsValid = result.Issues.Count == 0;
                
                context.Logger.LogInformation($"[DataValidation] Validation completed for atom {atomId}. Valid: {result.IsValid}, Issues: {result.Issues.Count}, Warnings: {result.Warnings.Count}");
                return result;
            }
            catch (Exception ex)
            {
                result.IsValid = false;
                result.Issues.Add($"Validation failed: {ex.Message}");
                context.Logger.LogError($"[DataValidation] Error validating data for atom {atomId}: {ex.Message}");
                return result;
            }
        }

        /// <summary>
        /// Validate attempt records for consistency
        /// </summary>
        private async Task ValidateAttemptRecordsAsync(
            string atomId, 
            string userId, 
            DataValidationResult result, 
            ILambdaContext context)
        {
            try
            {
                // Scan for all attempts for this atom
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId AND attribute_not_exists(IsDeleted)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId }
                    }
                };

                var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                result.AttemptsValidated = scanResponse.Items.Count;

                context.Logger.LogInformation($"[DataValidation] Validating {result.AttemptsValidated} attempt records for atom {atomId}");

                foreach (var item in scanResponse.Items)
                {
                    // Check for required fields
                    if (!item.ContainsKey("AttemptId") || string.IsNullOrEmpty(item["AttemptId"].S))
                    {
                        result.Issues.Add("Attempt record missing AttemptId");
                    }

                    if (!item.ContainsKey("Level") || !int.TryParse(item["Level"].N, out int level) || level < 1 || level > 3)
                    {
                        result.Issues.Add("Attempt record has invalid Level");
                    }

                    if (!item.ContainsKey("Timestamp"))
                    {
                        result.Issues.Add("Attempt record missing Timestamp");
                    }

                    // Check for data consistency
                    if (item.ContainsKey("Score") && int.TryParse(item["Score"].N, out int score))
                    {
                        if (score < 0 || score > 100)
                        {
                            result.Warnings.Add($"Attempt record has score outside valid range: {score}");
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                result.Issues.Add($"Failed to validate attempt records: {ex.Message}");
            }
        }

        /// <summary>
        /// Validate question records for consistency
        /// </summary>
        private async Task ValidateQuestionRecordsAsync(
            string atomId, 
            string userId, 
            DataValidationResult result, 
            ILambdaContext context)
        {
            try
            {
                // Scan for all questions for this atom
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "AtomId = :atomId AND attribute_not_exists(IsDeleted)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId }
                    }
                };

                var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                result.QuestionsValidated = scanResponse.Items.Count;

                context.Logger.LogInformation($"[DataValidation] Validating {result.QuestionsValidated} question records for atom {atomId}");

                foreach (var item in scanResponse.Items)
                {
                    // Check for required fields
                    if (!item.ContainsKey("SessionId") || string.IsNullOrEmpty(item["SessionId"].S))
                    {
                        result.Issues.Add("Question record missing SessionId");
                    }

                    if (!item.ContainsKey("AtomId_Level") || string.IsNullOrEmpty(item["AtomId_Level"].S))
                    {
                        result.Issues.Add("Question record missing AtomId_Level");
                    }

                    // Validate AtomId_Level format
                    if (item.ContainsKey("AtomId_Level"))
                    {
                        var atomIdLevel = item["AtomId_Level"].S;
                        if (!atomIdLevel.StartsWith(atomId + "#"))
                        {
                            result.Issues.Add($"Question record AtomId_Level format invalid: {atomIdLevel}");
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                result.Issues.Add($"Failed to validate question records: {ex.Message}");
            }
        }

        /// <summary>
        /// Validate session references for consistency
        /// </summary>
        private async Task ValidateSessionReferencesAsync(
            string atomId, 
            string userId, 
            DataValidationResult result, 
            ILambdaContext context)
        {
            try
            {
                // Find sessions that might reference this atom
                var sessions = await FindSessionsContainingAtomAsync(atomId, userId, context);
                result.SessionsValidated = sessions.Count;

                context.Logger.LogInformation($"[DataValidation] Validating {result.SessionsValidated} session references for atom {atomId}");

                foreach (var session in sessions)
                {
                    // Check if atom exists in session's AtomProgresses
                    var atomProgress = session.AtomProgresses?.FirstOrDefault(ap => ap.AtomId == atomId);
                    if (atomProgress == null)
                    {
                        result.Warnings.Add($"Session {session.SessionId} references atom {atomId} but atom not found in AtomProgresses");
                    }

                    // Check session status consistency
                    if (session.Status == "completed" && session.AtomProgresses?.Any() == true)
                    {
                        result.Warnings.Add($"Session {session.SessionId} marked as completed but still contains atoms");
                    }
                }
            }
            catch (Exception ex)
            {
                result.Issues.Add($"Failed to validate session references: {ex.Message}");
            }
        }
    }
}
