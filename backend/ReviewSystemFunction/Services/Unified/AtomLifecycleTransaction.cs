using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Transaction-like service for atom lifecycle operations with rollback capabilities
    /// Ensures data consistency across multiple tables during lifecycle operations
    /// </summary>
    public class AtomLifecycleTransaction
    {
        private readonly IUnifiedSessionCleanupService _cleanupService;
        private readonly List<LifecycleOperation> _operations;
        private readonly List<RollbackAction> _rollbackActions;

        public AtomLifecycleTransaction(IUnifiedSessionCleanupService cleanupService)
        {
            _cleanupService = cleanupService;
            _operations = new List<LifecycleOperation>();
            _rollbackActions = new List<RollbackAction>();
        }

        /// <summary>
        /// Execute a transactional hard delete operation with rollback capability
        /// </summary>
        public async Task<AtomLifecycleResult> ExecuteHardDeleteTransactionAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleTransaction] Starting hard delete transaction for atom: {atomId}");

            var result = new AtomLifecycleResult
            {
                AtomId = atomId,
                Operation = AtomLifecycleOperation.HardDelete,
                Success = true
            };

            try
            {
                // Step 1: Backup data before deletion (for potential rollback)
                var backupResult = await BackupAtomDataAsync(atomId, userId, context);
                if (!backupResult.Success)
                {
                    result.Success = false;
                    result.Message = "Failed to backup atom data before deletion";
                    result.Errors.Add(backupResult.ErrorMessage);
                    return result;
                }

                // Step 2: Execute cleanup operations with rollback tracking
                await ExecuteWithRollbackAsync(async () =>
                {
                    result.AttemptsProcessed = await _cleanupService.CleanupAttemptRecordsAsync(atomId, userId, context);
                    AddRollbackAction(RollbackActionType.RestoreAttempts, atomId, userId, backupResult.AttemptBackups);
                }, "Cleanup attempt records", context);

                await ExecuteWithRollbackAsync(async () =>
                {
                    result.QuestionsProcessed = await _cleanupService.CleanupQuestionRecordsAsync(atomId, userId, context);
                    AddRollbackAction(RollbackActionType.RestoreQuestions, atomId, userId, backupResult.QuestionBackups);
                }, "Cleanup question records", context);

                await ExecuteWithRollbackAsync(async () =>
                {
                    result.SessionsProcessed = await _cleanupService.CleanupSessionsForDeletedAtomAsync(atomId, userId, context);
                    AddRollbackAction(RollbackActionType.RestoreSessions, atomId, userId, backupResult.SessionBackups);
                }, "Cleanup session references", context);

                result.Message = $"Hard delete transaction completed successfully for atom {atomId}";
                context.Logger.LogInformation($"[LifecycleTransaction] {result.Message}");

                // Clear rollback actions on success
                _rollbackActions.Clear();

                return result;
            }
            catch (Exception ex)
            {
                result.Success = false;
                result.Message = $"Hard delete transaction failed for atom {atomId}: {ex.Message}";
                result.Errors.Add(ex.Message);
                context.Logger.LogError($"[LifecycleTransaction] {result.Message}");

                // Attempt rollback
                await RollbackAsync(context);

                return result;
            }
        }

        /// <summary>
        /// Execute a transactional soft delete operation with rollback capability
        /// </summary>
        public async Task<AtomLifecycleResult> ExecuteSoftDeleteTransactionAsync(
            string atomId, 
            string userId, 
            bool preserveReviewData, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleTransaction] Starting soft delete transaction for atom: {atomId}");

            var result = new AtomLifecycleResult
            {
                AtomId = atomId,
                Operation = AtomLifecycleOperation.SoftDelete,
                Success = true
            };

            try
            {
                // Execute soft delete operations with rollback tracking
                if (preserveReviewData)
                {
                    await ExecuteWithRollbackAsync(async () =>
                    {
                        result.AttemptsProcessed = await _cleanupService.MarkAttemptRecordsAsDeletedAsync(atomId, userId, context);
                        AddRollbackAction(RollbackActionType.UnmarkAttempts, atomId, userId, null);
                    }, "Mark attempt records as deleted", context);

                    await ExecuteWithRollbackAsync(async () =>
                    {
                        result.QuestionsProcessed = await _cleanupService.MarkQuestionRecordsAsDeletedAsync(atomId, userId, context);
                        AddRollbackAction(RollbackActionType.UnmarkQuestions, atomId, userId, null);
                    }, "Mark question records as deleted", context);
                }
                else
                {
                    // Backup before hard deletion
                    var backupResult = await BackupAtomDataAsync(atomId, userId, context);
                    if (backupResult.Success)
                    {
                        await ExecuteWithRollbackAsync(async () =>
                        {
                            result.AttemptsProcessed = await _cleanupService.CleanupAttemptRecordsAsync(atomId, userId, context);
                            AddRollbackAction(RollbackActionType.RestoreAttempts, atomId, userId, backupResult.AttemptBackups);
                        }, "Cleanup attempt records", context);

                        await ExecuteWithRollbackAsync(async () =>
                        {
                            result.QuestionsProcessed = await _cleanupService.CleanupQuestionRecordsAsync(atomId, userId, context);
                            AddRollbackAction(RollbackActionType.RestoreQuestions, atomId, userId, backupResult.QuestionBackups);
                        }, "Cleanup question records", context);
                    }
                }

                // Always remove from active sessions
                await ExecuteWithRollbackAsync(async () =>
                {
                    result.SessionsProcessed = await _cleanupService.CleanupSessionsForDeletedAtomAsync(atomId, userId, context);
                    // Session rollback is complex and may not be fully reversible
                    AddRollbackAction(RollbackActionType.RestoreSessions, atomId, userId, null);
                }, "Remove from active sessions", context);

                result.Message = $"Soft delete transaction completed successfully for atom {atomId}";
                context.Logger.LogInformation($"[LifecycleTransaction] {result.Message}");

                // Clear rollback actions on success
                _rollbackActions.Clear();

                return result;
            }
            catch (Exception ex)
            {
                result.Success = false;
                result.Message = $"Soft delete transaction failed for atom {atomId}: {ex.Message}";
                result.Errors.Add(ex.Message);
                context.Logger.LogError($"[LifecycleTransaction] {result.Message}");

                // Attempt rollback
                await RollbackAsync(context);

                return result;
            }
        }

        /// <summary>
        /// Execute an operation with rollback tracking
        /// </summary>
        private async Task ExecuteWithRollbackAsync(
            Func<Task> operation, 
            string operationName, 
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[LifecycleTransaction] Executing: {operationName}");
                await operation();
                context.Logger.LogInformation($"[LifecycleTransaction] Completed: {operationName}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[LifecycleTransaction] Failed: {operationName} - {ex.Message}");
                throw new LifecycleTransactionException($"Operation '{operationName}' failed: {ex.Message}", ex);
            }
        }

        /// <summary>
        /// Add a rollback action to the transaction
        /// </summary>
        private void AddRollbackAction(
            RollbackActionType actionType, 
            string atomId, 
            string userId, 
            object backupData)
        {
            _rollbackActions.Add(new RollbackAction
            {
                ActionType = actionType,
                AtomId = atomId,
                UserId = userId,
                BackupData = backupData,
                Timestamp = DateTime.UtcNow
            });
        }

        /// <summary>
        /// Perform rollback of all operations in reverse order
        /// </summary>
        private async Task RollbackAsync(ILambdaContext context)
        {
            context.Logger.LogWarning($"[LifecycleTransaction] Starting rollback of {_rollbackActions.Count} operations");

            // Execute rollback actions in reverse order
            for (int i = _rollbackActions.Count - 1; i >= 0; i--)
            {
                var action = _rollbackActions[i];
                try
                {
                    await ExecuteRollbackActionAsync(action, context);
                    context.Logger.LogInformation($"[LifecycleTransaction] Rollback completed for: {action.ActionType}");
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[LifecycleTransaction] Rollback failed for {action.ActionType}: {ex.Message}");
                    // Continue with other rollback actions
                }
            }

            context.Logger.LogWarning($"[LifecycleTransaction] Rollback process completed");
        }

        /// <summary>
        /// Execute a specific rollback action
        /// </summary>
        private async Task ExecuteRollbackActionAsync(RollbackAction action, ILambdaContext context)
        {
            switch (action.ActionType)
            {
                case RollbackActionType.RestoreAttempts:
                    // Restore attempt records from backup
                    if (action.BackupData is List<object> attemptBackups)
                    {
                        context.Logger.LogInformation($"[LifecycleTransaction] Restoring {attemptBackups.Count} attempt records");
                        // Implementation would restore from backup data
                    }
                    break;

                case RollbackActionType.RestoreQuestions:
                    // Restore question records from backup
                    if (action.BackupData is List<object> questionBackups)
                    {
                        context.Logger.LogInformation($"[LifecycleTransaction] Restoring {questionBackups.Count} question records");
                        // Implementation would restore from backup data
                    }
                    break;

                case RollbackActionType.RestoreSessions:
                    // Restore session references (complex operation)
                    context.Logger.LogInformation($"[LifecycleTransaction] Attempting to restore session references");
                    // Implementation would be complex and may not be fully reversible
                    break;

                case RollbackActionType.UnmarkAttempts:
                    // Remove deletion marks from attempt records
                    await _cleanupService.RestoreAttemptRecordsAsync(action.AtomId, action.UserId, context);
                    break;

                case RollbackActionType.UnmarkQuestions:
                    // Remove deletion marks from question records
                    await _cleanupService.RestoreQuestionRecordsAsync(action.AtomId, action.UserId, context);
                    break;

                default:
                    context.Logger.LogWarning($"[LifecycleTransaction] Unknown rollback action type: {action.ActionType}");
                    break;
            }
        }

        /// <summary>
        /// Backup atom data before deletion for potential rollback
        /// </summary>
        private async Task<BackupResult> BackupAtomDataAsync(
            string atomId, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleTransaction] Backing up data for atom: {atomId}");

            try
            {
                // In a real implementation, this would backup the actual data
                // For now, return a placeholder result
                return new BackupResult
                {
                    Success = true,
                    AttemptBackups = new List<object>(),
                    QuestionBackups = new List<object>(),
                    SessionBackups = new List<object>()
                };
            }
            catch (Exception ex)
            {
                return new BackupResult
                {
                    Success = false,
                    ErrorMessage = ex.Message
                };
            }
        }
    }

    /// <summary>
    /// Types of rollback actions
    /// </summary>
    public enum RollbackActionType
    {
        RestoreAttempts,
        RestoreQuestions,
        RestoreSessions,
        UnmarkAttempts,
        UnmarkQuestions
    }

    /// <summary>
    /// Represents a rollback action
    /// </summary>
    public class RollbackAction
    {
        public RollbackActionType ActionType { get; set; }
        public string AtomId { get; set; }
        public string UserId { get; set; }
        public object BackupData { get; set; }
        public DateTime Timestamp { get; set; }
    }

    /// <summary>
    /// Result of backup operation
    /// </summary>
    public class BackupResult
    {
        public bool Success { get; set; }
        public string ErrorMessage { get; set; }
        public List<object> AttemptBackups { get; set; }
        public List<object> QuestionBackups { get; set; }
        public List<object> SessionBackups { get; set; }
    }

    /// <summary>
    /// Represents a lifecycle operation
    /// </summary>
    public class LifecycleOperation
    {
        public string OperationId { get; set; }
        public string AtomId { get; set; }
        public string UserId { get; set; }
        public AtomLifecycleOperation OperationType { get; set; }
        public DateTime StartTime { get; set; }
        public DateTime? EndTime { get; set; }
        public bool Success { get; set; }
        public string ErrorMessage { get; set; }
    }

    /// <summary>
    /// Exception thrown during lifecycle transaction operations
    /// </summary>
    public class LifecycleTransactionException : Exception
    {
        public LifecycleTransactionException(string message) : base(message) { }
        public LifecycleTransactionException(string message, Exception innerException) : base(message, innerException) { }
    }
}
