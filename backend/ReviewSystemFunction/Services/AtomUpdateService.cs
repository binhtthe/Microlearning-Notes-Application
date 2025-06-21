using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Enums;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for updating atoms with new priority-based review logic
    /// Replaces the old NextReviewDate-based updates with LastReviewDate and performance tracking
    /// </summary>
    public class AtomUpdateService : IAtomUpdateService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _atomsTableName;
        private readonly IPriorityCalculationService _priorityCalculationService;

        public AtomUpdateService(
            IAmazonDynamoDB dynamoDbClient,
            IPriorityCalculationService priorityCalculationService)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _priorityCalculationService = priorityCalculationService;
        }

        /// <summary>
        /// Update atom after Level 1 completion using new priority-based logic
        /// </summary>
        public async Task UpdateAtomAfterLevel1CompletionAsync(string atomId, int attemptsUsed, bool isCorrect, ILambdaContext context)
        {
            context.Logger.LogInformation($"Updating atom {atomId} after Level 1 completion - attempts: {attemptsUsed}, correct: {isCorrect}");

            var currentTime = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            
            var updateExpression = "SET LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt";
            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":lastReviewDate"] = new AttributeValue { S = currentTime },
                [":updatedAt"] = new AttributeValue { S = currentTime }
            };

            if (isCorrect)
            {
                // Level 1 completed successfully - store attempts used and advance to Level 2
                updateExpression += ", Level1AttemptsUsed = :attemptsUsed, #level = :level2, Level1Status = :completed, Level2Status = :active";
                expressionAttributeValues[":attemptsUsed"] = new AttributeValue { N = attemptsUsed.ToString() };
                expressionAttributeValues[":level2"] = new AttributeValue { N = "2" };
                expressionAttributeValues[":completed"] = new AttributeValue { S = AtomLevelStatus.Completed.ToString() };
                expressionAttributeValues[":active"] = new AttributeValue { S = AtomLevelStatus.Active.ToString() };
            }
            else
            {
                // Level 1 failed - keep at Level 1 but update attempt count
                updateExpression += ", Level1AttemptCount = Level1AttemptCount + :attemptInc";
                expressionAttributeValues[":attemptInc"] = new AttributeValue { N = "1" };
            }

            var updateRequest = new UpdateItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    ["#level"] = "Level" // Level is a reserved keyword in DynamoDB
                },
                ExpressionAttributeValues = expressionAttributeValues
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);
            context.Logger.LogInformation($"Successfully updated atom {atomId} after Level 1 completion");
        }

        /// <summary>
        /// Update atom after Level 2 completion using new priority-based logic
        /// </summary>
        public async Task UpdateAtomAfterLevel2CompletionAsync(string atomId, double masteryScore, bool isCorrect, ILambdaContext context)
        {
            context.Logger.LogInformation($"Updating atom {atomId} after Level 2 completion - mastery: {masteryScore}, correct: {isCorrect}");

            var currentTime = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            
            var updateExpression = "SET LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt";
            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":lastReviewDate"] = new AttributeValue { S = currentTime },
                [":updatedAt"] = new AttributeValue { S = currentTime }
            };

            if (isCorrect)
            {
                // Level 2 completed - store mastery score
                updateExpression += ", Level2Mastery = :mastery, Level2Status = :completed";
                expressionAttributeValues[":mastery"] = new AttributeValue { N = masteryScore.ToString() };
                expressionAttributeValues[":completed"] = new AttributeValue { S = AtomLevelStatus.Completed.ToString() };

                // Advance to Level 3 if mastery score is >= 75
                if (masteryScore >= 75)
                {
                    updateExpression += ", #level = :level3, Level3Status = :active";
                    expressionAttributeValues[":level3"] = new AttributeValue { N = "3" };
                    expressionAttributeValues[":active"] = new AttributeValue { S = AtomLevelStatus.Active.ToString() };
                }
            }
            else
            {
                // Level 2 failed - update attempt count
                updateExpression += ", Level2AttemptCount = Level2AttemptCount + :attemptInc";
                expressionAttributeValues[":attemptInc"] = new AttributeValue { N = "1" };
            }

            var updateRequest = new UpdateItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    ["#level"] = "Level" // Level is a reserved keyword in DynamoDB
                },
                ExpressionAttributeValues = expressionAttributeValues
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);
            context.Logger.LogInformation($"Successfully updated atom {atomId} after Level 2 completion");
        }

        /// <summary>
        /// Update atom after Level 3 completion using new priority-based logic
        /// </summary>
        public async Task UpdateAtomAfterLevel3CompletionAsync(string atomId, double masteryScore, bool isCorrect, ILambdaContext context)
        {
            context.Logger.LogInformation($"Updating atom {atomId} after Level 3 completion - mastery: {masteryScore}, correct: {isCorrect}");

            var currentTime = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            
            var updateExpression = "SET LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt";
            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":lastReviewDate"] = new AttributeValue { S = currentTime },
                [":updatedAt"] = new AttributeValue { S = currentTime }
            };

            if (isCorrect)
            {
                // Level 3 completed - store mastery score and mark as mastered
                updateExpression += ", Level3Mastery = :mastery, Level3Status = :completed, MasteryStatus = :mastered";
                expressionAttributeValues[":mastery"] = new AttributeValue { N = masteryScore.ToString() };
                expressionAttributeValues[":completed"] = new AttributeValue { S = AtomLevelStatus.Completed.ToString() };
                expressionAttributeValues[":mastered"] = new AttributeValue { S = AtomMasteryStatus.Mastered.ToString() };
            }
            else
            {
                // Level 3 failed - update attempt count
                updateExpression += ", Level3AttemptCount = Level3AttemptCount + :attemptInc";
                expressionAttributeValues[":attemptInc"] = new AttributeValue { N = "1" };
            }

            var updateRequest = new UpdateItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeValues = expressionAttributeValues
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);
            context.Logger.LogInformation($"Successfully updated atom {atomId} after Level 3 completion");
        }

        /// <summary>
        /// Update atom's LastReviewDate and recalculate priority
        /// </summary>
        public async Task UpdateAtomLastReviewDateAsync(string atomId, ILambdaContext context)
        {
            var currentTime = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            
            var updateRequest = new UpdateItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                },
                UpdateExpression = "SET LastReviewDate = :lastReviewDate, UpdatedAt = :updatedAt",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":lastReviewDate"] = new AttributeValue { S = currentTime },
                    [":updatedAt"] = new AttributeValue { S = currentTime }
                }
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);
            context.Logger.LogInformation($"Updated LastReviewDate for atom {atomId}");
        }
    }
}
