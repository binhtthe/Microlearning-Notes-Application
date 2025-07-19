using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Extension of UnifiedSessionCleanupService for batch operations
    /// </summary>
    public partial class UnifiedSessionCleanupService
    {
        /// <summary>
        /// Perform batch lifecycle operations for multiple atoms
        /// </summary>
        public async Task<BatchLifecycleResult> BatchLifecycleOperationAsync(
            List<string> atomIds, 
            string userId, 
            AtomLifecycleOperation operation, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[BatchLifecycle] Starting batch {operation} operation for {atomIds.Count} atoms");

            var result = new BatchLifecycleResult
            {
                TotalProcessed = atomIds.Count,
                OverallSuccess = true
            };

            try
            {
                // Process atoms in parallel batches for better performance
                const int batchSize = 10; // Process 10 atoms at a time
                var batches = atomIds
                    .Select((atomId, index) => new { atomId, index })
                    .GroupBy(x => x.index / batchSize)
                    .Select(g => g.Select(x => x.atomId).ToList())
                    .ToList();

                context.Logger.LogInformation($"[BatchLifecycle] Processing {batches.Count} batches of up to {batchSize} atoms each");

                foreach (var batch in batches)
                {
                    var batchTasks = batch.Select(atomId => ProcessSingleAtomAsync(atomId, userId, operation, context));
                    var batchResults = await Task.WhenAll(batchTasks);

                    result.IndividualResults.AddRange(batchResults);

                    // Update counters
                    result.SuccessfulOperations += batchResults.Count(r => r.Success);
                    result.FailedOperations += batchResults.Count(r => !r.Success);

                    context.Logger.LogInformation($"[BatchLifecycle] Completed batch with {batchResults.Count(r => r.Success)} successes and {batchResults.Count(r => !r.Success)} failures");
                }

                result.OverallSuccess = result.FailedOperations == 0;

                context.Logger.LogInformation($"[BatchLifecycle] Batch operation completed. Success: {result.SuccessfulOperations}, Failed: {result.FailedOperations}");
                return result;
            }
            catch (Exception ex)
            {
                result.OverallSuccess = false;
                result.BatchErrors.Add($"Batch operation failed: {ex.Message}");
                context.Logger.LogError($"[BatchLifecycle] Batch operation error: {ex.Message}");
                return result;
            }
        }

        /// <summary>
        /// Process a single atom for batch operations
        /// </summary>
        private async Task<AtomLifecycleResult> ProcessSingleAtomAsync(
            string atomId, 
            string userId, 
            AtomLifecycleOperation operation, 
            ILambdaContext context)
        {
            try
            {
                switch (operation)
                {
                    case AtomLifecycleOperation.HardDelete:
                        return await HardDeleteAtomAsync(atomId, userId, context);
                    
                    case AtomLifecycleOperation.SoftDelete:
                        return await SoftDeleteAtomAsync(atomId, userId, true, context); // Default to preserving data
                    
                    case AtomLifecycleOperation.Restore:
                        return await RestoreAtomAsync(atomId, userId, context);
                    
                    case AtomLifecycleOperation.Validate:
                        var validationResult = await ValidateRestoredDataAsync(atomId, userId, context);
                        return new AtomLifecycleResult
                        {
                            Success = validationResult.IsValid,
                            AtomId = atomId,
                            Operation = operation,
                            Message = validationResult.IsValid ? "Validation passed" : $"Validation failed: {string.Join(", ", validationResult.Issues)}",
                            Warnings = validationResult.Warnings
                        };
                    
                    default:
                        return new AtomLifecycleResult
                        {
                            Success = false,
                            AtomId = atomId,
                            Operation = operation,
                            Message = $"Unknown operation: {operation}",
                            Errors = new List<string> { $"Unknown operation: {operation}" }
                        };
                }
            }
            catch (Exception ex)
            {
                return new AtomLifecycleResult
                {
                    Success = false,
                    AtomId = atomId,
                    Operation = operation,
                    Message = $"Operation failed: {ex.Message}",
                    Errors = new List<string> { ex.Message }
                };
            }
        }

        /// <summary>
        /// Perform optimized batch cleanup for hard delete operations
        /// Uses batch operations where possible for better performance
        /// </summary>
        public async Task<BatchLifecycleResult> BatchHardDeleteOptimizedAsync(
            List<string> atomIds, 
            string userId, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[BatchOptimized] Starting optimized batch hard delete for {atomIds.Count} atoms");

            var result = new BatchLifecycleResult
            {
                TotalProcessed = atomIds.Count,
                OverallSuccess = true
            };

            try
            {
                // Step 1: Batch cleanup attempt records
                context.Logger.LogInformation($"[BatchOptimized] Batch cleaning up attempt records");
                var attemptCleanupTasks = atomIds.Select(atomId => CleanupAttemptRecordsAsync(atomId, userId, context));
                var attemptResults = await Task.WhenAll(attemptCleanupTasks);

                // Step 2: Batch cleanup question records
                context.Logger.LogInformation($"[BatchOptimized] Batch cleaning up question records");
                var questionCleanupTasks = atomIds.Select(atomId => CleanupQuestionRecordsAsync(atomId, userId, context));
                var questionResults = await Task.WhenAll(questionCleanupTasks);

                // Step 3: Batch cleanup session references
                context.Logger.LogInformation($"[BatchOptimized] Batch cleaning up session references");
                var sessionCleanupTasks = atomIds.Select(atomId => CleanupSessionsForDeletedAtomAsync(atomId, userId, context));
                var sessionResults = await Task.WhenAll(sessionCleanupTasks);

                // Create individual results
                for (int i = 0; i < atomIds.Count; i++)
                {
                    var atomResult = new AtomLifecycleResult
                    {
                        Success = true,
                        AtomId = atomIds[i],
                        Operation = AtomLifecycleOperation.HardDelete,
                        AttemptsProcessed = attemptResults[i],
                        QuestionsProcessed = questionResults[i],
                        SessionsProcessed = sessionResults[i],
                        Message = $"Successfully hard deleted atom {atomIds[i]}. Processed: {attemptResults[i]} attempts, {questionResults[i]} questions, {sessionResults[i]} sessions."
                    };

                    result.IndividualResults.Add(atomResult);
                    result.SuccessfulOperations++;
                }

                context.Logger.LogInformation($"[BatchOptimized] Optimized batch hard delete completed successfully for {atomIds.Count} atoms");
                return result;
            }
            catch (Exception ex)
            {
                result.OverallSuccess = false;
                result.BatchErrors.Add($"Optimized batch hard delete failed: {ex.Message}");
                context.Logger.LogError($"[BatchOptimized] Optimized batch operation error: {ex.Message}");

                // Mark all as failed
                foreach (var atomId in atomIds)
                {
                    result.IndividualResults.Add(new AtomLifecycleResult
                    {
                        Success = false,
                        AtomId = atomId,
                        Operation = AtomLifecycleOperation.HardDelete,
                        Message = $"Batch operation failed: {ex.Message}",
                        Errors = new List<string> { ex.Message }
                    });
                    result.FailedOperations++;
                }

                return result;
            }
        }

        /// <summary>
        /// Get lifecycle operation statistics for monitoring and reporting
        /// </summary>
        public async Task<LifecycleStatistics> GetLifecycleStatisticsAsync(
            string userId, 
            DateTime? startDate, 
            DateTime? endDate, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[LifecycleStats] Getting lifecycle statistics for user: {userId}");

            var stats = new LifecycleStatistics
            {
                UserId = userId,
                StartDate = startDate ?? DateTime.UtcNow.AddDays(-30),
                EndDate = endDate ?? DateTime.UtcNow
            };

            try
            {
                // This would require additional tracking tables or CloudWatch metrics
                // For now, return basic structure
                context.Logger.LogInformation($"[LifecycleStats] Statistics collection not yet implemented");
                
                return stats;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[LifecycleStats] Error getting statistics: {ex.Message}");
                throw;
            }
        }
    }

    /// <summary>
    /// Statistics for lifecycle operations
    /// </summary>
    public class LifecycleStatistics
    {
        public string UserId { get; set; }
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public int TotalHardDeletes { get; set; }
        public int TotalSoftDeletes { get; set; }
        public int TotalRestores { get; set; }
        public int TotalAttemptsProcessed { get; set; }
        public int TotalQuestionsProcessed { get; set; }
        public int TotalSessionsProcessed { get; set; }
        public List<string> RecentErrors { get; set; } = new List<string>();
    }
}
