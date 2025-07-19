using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Service for comprehensive atom lifecycle management across review data tables
    /// Handles hard delete, soft delete, and restore operations for atoms and their associated review data
    /// </summary>
    public interface IUnifiedSessionCleanupService
    {
        /// <summary>
        /// Find all active sessions that contain a specific atom
        /// </summary>
        /// <param name="atomId">The atom ID to search for</param>
        /// <param name="userId">The user ID to limit the search scope</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>List of sessions containing the atom</returns>
        Task<List<UnifiedReviewSession>> FindSessionsContainingAtomAsync(
            string atomId, 
            string userId, 
            ILambdaContext context);

        /// <summary>
        /// Remove an atom from a specific session's AtomProgresses list
        /// Updates the session in the database and adjusts CurrentAtomIndex if needed
        /// </summary>
        /// <param name="sessionId">The session to update</param>
        /// <param name="atomId">The atom to remove</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if the atom was removed successfully</returns>
        Task<bool> RemoveAtomFromSessionAsync(
            string sessionId, 
            string atomId, 
            ILambdaContext context);

        /// <summary>
        /// Clean up all sessions containing a deleted atom
        /// This is the main method called when an atom is deleted
        /// </summary>
        /// <param name="atomId">The atom that was deleted</param>
        /// <param name="userId">The user ID who owns the atom</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of sessions that were cleaned up</returns>
        Task<int> CleanupSessionsForDeletedAtomAsync(
            string atomId, 
            string userId, 
            ILambdaContext context);

        /// <summary>
        /// Check if removing an atom would leave a session empty
        /// If so, the session should be marked as completed or abandoned
        /// </summary>
        /// <param name="session">The session to check</param>
        /// <param name="atomId">The atom being removed</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if the session would be empty after removal</returns>
        bool WouldSessionBeEmptyAfterRemoval(
            UnifiedReviewSession session, 
            string atomId, 
            ILambdaContext context);

        /// <summary>
        /// Handle session completion when all atoms are removed
        /// Marks the session as completed and updates metrics
        /// </summary>
        /// <param name="sessionId">The session to complete</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>True if the session was completed successfully</returns>
        Task<bool> CompleteEmptySessionAsync(
            string sessionId,
            ILambdaContext context);

        // ===== COMPREHENSIVE ATOM LIFECYCLE MANAGEMENT =====

        /// <summary>
        /// Perform hard delete of an atom and all its associated review data
        /// Removes data from UnifiedAttempts, UnifiedSessionQuestions, and UnifiedReviewSessions tables
        /// </summary>
        /// <param name="atomId">The atom to hard delete</param>
        /// <param name="userId">The user ID who owns the atom</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Lifecycle operation result with detailed cleanup information</returns>
        Task<AtomLifecycleResult> HardDeleteAtomAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Perform soft delete of an atom (move to trash)
        /// Removes atom from active sessions but preserves historical review data
        /// </summary>
        /// <param name="atomId">The atom to soft delete</param>
        /// <param name="userId">The user ID who owns the atom</param>
        /// <param name="preserveReviewData">Whether to preserve review data for potential restoration</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Lifecycle operation result with cleanup information</returns>
        Task<AtomLifecycleResult> SoftDeleteAtomAsync(
            string atomId,
            string userId,
            bool preserveReviewData,
            ILambdaContext context);

        /// <summary>
        /// Restore an atom from trash and recover its review data
        /// Validates and restores data from UnifiedAttempts, UnifiedSessionQuestions, and UnifiedReviewSessions
        /// </summary>
        /// <param name="atomId">The atom to restore</param>
        /// <param name="userId">The user ID who owns the atom</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Lifecycle operation result with restoration information</returns>
        Task<AtomLifecycleResult> RestoreAtomAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Remove all attempt records for a specific atom from UnifiedAttempts table
        /// </summary>
        /// <param name="atomId">The atom ID to clean up</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of attempt records deleted</returns>
        Task<int> CleanupAttemptRecordsAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Remove all generated questions for a specific atom from UnifiedSessionQuestions table
        /// </summary>
        /// <param name="atomId">The atom ID to clean up</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of question records deleted</returns>
        Task<int> CleanupQuestionRecordsAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Mark attempt records as deleted (soft delete) instead of removing them
        /// Used for soft delete operations where data preservation is required
        /// </summary>
        /// <param name="atomId">The atom ID to mark as deleted</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of attempt records marked as deleted</returns>
        Task<int> MarkAttemptRecordsAsDeletedAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Mark question records as deleted (soft delete) instead of removing them
        /// Used for soft delete operations where data preservation is required
        /// </summary>
        /// <param name="atomId">The atom ID to mark as deleted</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of question records marked as deleted</returns>
        Task<int> MarkQuestionRecordsAsDeletedAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Restore attempt records from soft delete state
        /// Used during atom restoration to recover review history
        /// </summary>
        /// <param name="atomId">The atom ID to restore</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of attempt records restored</returns>
        Task<int> RestoreAttemptRecordsAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Restore question records from soft delete state
        /// Used during atom restoration to recover generated questions
        /// </summary>
        /// <param name="atomId">The atom ID to restore</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Number of question records restored</returns>
        Task<int> RestoreQuestionRecordsAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Validate that restored review data is still consistent and valid
        /// Checks for data corruption, missing references, and invalid states
        /// </summary>
        /// <param name="atomId">The atom ID to validate</param>
        /// <param name="userId">The user ID for scoping</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Validation result with any issues found</returns>
        Task<DataValidationResult> ValidateRestoredDataAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Perform batch lifecycle operations for multiple atoms
        /// Optimized for performance when processing many atoms at once
        /// </summary>
        /// <param name="atomIds">List of atom IDs to process</param>
        /// <param name="userId">The user ID who owns the atoms</param>
        /// <param name="operation">The lifecycle operation to perform</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Batch operation result with individual atom results</returns>
        Task<BatchLifecycleResult> BatchLifecycleOperationAsync(
            List<string> atomIds,
            string userId,
            AtomLifecycleOperation operation,
            ILambdaContext context);

        /// <summary>
        /// Perform optimized batch cleanup for hard delete operations
        /// Uses batch operations where possible for better performance
        /// </summary>
        /// <param name="atomIds">List of atom IDs to hard delete</param>
        /// <param name="userId">The user ID who owns the atoms</param>
        /// <param name="context">Lambda context for logging</param>
        /// <returns>Batch operation result with individual atom results</returns>
        Task<BatchLifecycleResult> BatchHardDeleteOptimizedAsync(
            List<string> atomIds,
            string userId,
            ILambdaContext context);
    }

    /// <summary>
    /// Result of an atom lifecycle operation
    /// </summary>
    public class AtomLifecycleResult
    {
        public bool Success { get; set; }
        public string Message { get; set; }
        public string AtomId { get; set; }
        public AtomLifecycleOperation Operation { get; set; }
        public int AttemptsProcessed { get; set; }
        public int QuestionsProcessed { get; set; }
        public int SessionsProcessed { get; set; }
        public List<string> Warnings { get; set; } = new List<string>();
        public List<string> Errors { get; set; } = new List<string>();
        public DateTime ProcessedAt { get; set; } = DateTime.UtcNow;
    }

    /// <summary>
    /// Result of data validation operation
    /// </summary>
    public class DataValidationResult
    {
        public bool IsValid { get; set; }
        public List<string> Issues { get; set; } = new List<string>();
        public List<string> Warnings { get; set; } = new List<string>();
        public int AttemptsValidated { get; set; }
        public int QuestionsValidated { get; set; }
        public int SessionsValidated { get; set; }
    }

    /// <summary>
    /// Result of batch lifecycle operations
    /// </summary>
    public class BatchLifecycleResult
    {
        public bool OverallSuccess { get; set; }
        public int TotalProcessed { get; set; }
        public int SuccessfulOperations { get; set; }
        public int FailedOperations { get; set; }
        public List<AtomLifecycleResult> IndividualResults { get; set; } = new List<AtomLifecycleResult>();
        public List<string> BatchErrors { get; set; } = new List<string>();
        public DateTime ProcessedAt { get; set; } = DateTime.UtcNow;
    }

    /// <summary>
    /// Types of atom lifecycle operations
    /// </summary>
    public enum AtomLifecycleOperation
    {
        HardDelete,
        SoftDelete,
        Restore,
        Validate
    }
}
