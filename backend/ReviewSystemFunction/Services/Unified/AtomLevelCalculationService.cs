using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Service for calculating atom review levels based on attempt history
    /// Provides accurate level determination for UI display
    /// </summary>
    public class AtomLevelCalculationService : IAtomLevelCalculationService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _unifiedAttemptsTableName;

        public AtomLevelCalculationService(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
        }

        /// <summary>
        /// Calculate the next review level for an atom based on attempt history
        /// Returns 1, 2, 3, or 4 (where 4 means "Completed")
        /// </summary>
        public async Task<int> CalculateNextReviewLevelAsync(string atomId, string userId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[AtomLevelCalculation] Calculating level for atom {atomId}, user {userId}");

                // Get all attempts for this atom and user
                var attempts = await GetAtomAttemptsAsync(atomId, userId, context);
                
                if (attempts.Count == 0)
                {
                    context.Logger.LogInformation($"[AtomLevelCalculation] No attempts found for atom {atomId} - returning Level 1");
                    return 1; // No attempts = start at Level 1
                }

                // Analyze attempts by level
                var level1Attempts = attempts.Where(a => a.Level == 1).ToList();
                var level2Attempts = attempts.Where(a => a.Level == 2).ToList();
                var level3Attempts = attempts.Where(a => a.Level == 3).ToList();

                context.Logger.LogInformation($"[AtomLevelCalculation] Found attempts - L1: {level1Attempts.Count}, L2: {level2Attempts.Count}, L3: {level3Attempts.Count}");

                // Level 1 Analysis
                var level1Completed = IsLevel1Completed(level1Attempts, context);
                if (!level1Completed)
                {
                    context.Logger.LogInformation($"[AtomLevelCalculation] Level 1 not completed - returning Level 1");
                    return 1;
                }

                // Level 2 Analysis
                var level2Completed = IsLevel2Completed(level2Attempts, context);
                if (!level2Completed)
                {
                    context.Logger.LogInformation($"[AtomLevelCalculation] Level 1 completed but Level 2 not completed - returning Level 2");
                    return 2;
                }

                // Level 3 Analysis
                var level3Completed = IsLevel3Completed(level3Attempts, context);
                if (!level3Completed)
                {
                    context.Logger.LogInformation($"[AtomLevelCalculation] Level 2 completed but Level 3 not completed - returning Level 3");
                    return 3;
                }

                context.Logger.LogInformation($"[AtomLevelCalculation] All levels completed - returning Completed (4)");
                return 4; // All levels completed
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[AtomLevelCalculation] Error calculating level for atom {atomId}: {ex.Message}");
                return 1; // Default to Level 1 on error
            }
        }

        /// <summary>
        /// Calculate levels for multiple atoms efficiently
        /// </summary>
        public async Task<Dictionary<string, int>> CalculateNextReviewLevelsAsync(List<string> atomIds, string userId, ILambdaContext context)
        {
            var results = new Dictionary<string, int>();
            
            foreach (var atomId in atomIds)
            {
                var level = await CalculateNextReviewLevelAsync(atomId, userId, context);
                results[atomId] = level;
            }
            
            return results;
        }

        /// <summary>
        /// Update the ReviewLevel field in the Atoms table
        /// </summary>
        public async Task UpdateAtomLevelInDatabaseAsync(string atomId, int level, ILambdaContext context)
        {
            try
            {
                var updateRequest = new UpdateItemRequest
                {
                    TableName = "Atoms",
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                    },
                    UpdateExpression = "SET ReviewLevel = :level, UpdatedAt = :updatedAt",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":level"] = new AttributeValue { N = level.ToString() },
                        [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                    }
                };

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                context.Logger.LogInformation($"[AtomLevelCalculation] Updated atom {atomId} ReviewLevel to {level}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[AtomLevelCalculation] Error updating atom {atomId} ReviewLevel: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get all attempts for an atom and user from UnifiedAttempts table
        /// </summary>
        private async Task<List<AttemptData>> GetAtomAttemptsAsync(string atomId, string userId, ILambdaContext context)
        {
            var request = new ScanRequest
            {
                TableName = _unifiedAttemptsTableName,
                FilterExpression = "AtomId = :atomId AND UserId = :userId",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":atomId"] = new AttributeValue { S = atomId },
                    [":userId"] = new AttributeValue { S = userId }
                }
            };

            var response = await _dynamoDbClient.ScanAsync(request);
            var attempts = new List<AttemptData>();

            foreach (var item in response.Items)
            {
                attempts.Add(new AttemptData
                {
                    Level = item.ContainsKey("Level") ? int.Parse(item["Level"].N) : 1,
                    IsCorrect = item.ContainsKey("IsCorrect") ? (item["IsCorrect"].BOOL ?? false) : false,
                    Score = item.ContainsKey("Score") ? int.Parse(item["Score"].N) : 0,
                    Timestamp = item.ContainsKey("Timestamp") ? item["Timestamp"].S : ""
                });
            }

            return attempts.OrderBy(a => a.Timestamp).ToList();
        }

        /// <summary>
        /// Check if Level 1 is completed (best score >= 70, consistent with Level 2)
        /// </summary>
        private bool IsLevel1Completed(List<AttemptData> level1Attempts, ILambdaContext context)
        {
            if (level1Attempts.Count == 0)
            {
                context.Logger.LogInformation($"[AtomLevelCalculation] Level 1 analysis: No attempts found. Completed: false");
                return false;
            }

            var bestScore = level1Attempts.Max(a => a.Score);
            var isCompleted = bestScore >= 70;

            context.Logger.LogInformation($"[AtomLevelCalculation] Level 1 analysis: Best score {bestScore} out of {level1Attempts.Count} attempts. Completed: {isCompleted}");
            return isCompleted;
        }

        /// <summary>
        /// Check if Level 2 is completed (best score >= 70)
        /// </summary>
        private bool IsLevel2Completed(List<AttemptData> level2Attempts, ILambdaContext context)
        {
            if (level2Attempts.Count == 0)
            {
                context.Logger.LogInformation($"[AtomLevelCalculation] Level 2 analysis: No attempts found. Completed: false");
                return false;
            }

            var bestScore = level2Attempts.Max(a => a.Score);
            var isCompleted = bestScore >= 70;
            
            context.Logger.LogInformation($"[AtomLevelCalculation] Level 2 analysis: Best score {bestScore} out of {level2Attempts.Count} attempts. Completed: {isCompleted}");
            return isCompleted;
        }

        /// <summary>
        /// Check if Level 3 is completed (best score >= 50)
        /// </summary>
        private bool IsLevel3Completed(List<AttemptData> level3Attempts, ILambdaContext context)
        {
            if (level3Attempts.Count == 0)
            {
                context.Logger.LogInformation($"[AtomLevelCalculation] Level 3 analysis: No attempts found. Completed: false");
                return false;
            }

            var bestScore = level3Attempts.Max(a => a.Score);
            var isCompleted = bestScore >= 50;
            
            context.Logger.LogInformation($"[AtomLevelCalculation] Level 3 analysis: Best score {bestScore} out of {level3Attempts.Count} attempts. Completed: {isCompleted}");
            return isCompleted;
        }
    }

    /// <summary>
    /// Interface for atom level calculation service
    /// </summary>
    public interface IAtomLevelCalculationService
    {
        /// <summary>
        /// Calculate the next review level for an atom based on attempt history
        /// Returns 1, 2, 3, or 4 (where 4 means "Completed")
        /// </summary>
        Task<int> CalculateNextReviewLevelAsync(string atomId, string userId, ILambdaContext context);

        /// <summary>
        /// Calculate levels for multiple atoms efficiently
        /// </summary>
        Task<Dictionary<string, int>> CalculateNextReviewLevelsAsync(List<string> atomIds, string userId, ILambdaContext context);

        /// <summary>
        /// Update the Level field in the Atoms table
        /// </summary>
        Task UpdateAtomLevelInDatabaseAsync(string atomId, int level, ILambdaContext context);
    }

    /// <summary>
    /// Simple data structure for attempt analysis
    /// </summary>
    public class AttemptData
    {
        public int Level { get; set; }
        public bool IsCorrect { get; set; }
        public int Score { get; set; }
        public string Timestamp { get; set; }
    }
}
