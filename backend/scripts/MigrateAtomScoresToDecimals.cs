using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Common.Utilities;

namespace Scripts
{
    /// <summary>
    /// Migration script to convert atom difficulty and importance scores from integer (1-5) to decimal (1.0-5.0) scale
    /// This enables more granular scoring with 0.1 precision
    /// </summary>
    public class MigrateAtomScoresToDecimals
    {
        private readonly AmazonDynamoDBClient _dynamoDbClient;
        private const string TableName = "Atoms";
        private const int BatchSize = 25; // DynamoDB batch write limit

        public MigrateAtomScoresToDecimals()
        {
            _dynamoDbClient = new AmazonDynamoDBClient();
        }

        /// <summary>
        /// Main migration method
        /// </summary>
        public async Task<DecimalMigrationResult> RunMigrationAsync(bool dryRun = true)
        {
            var result = new DecimalMigrationResult();
            
            try
            {
                Console.WriteLine($"Starting atom scores migration to decimal scale (DryRun: {dryRun})...");
                
                // Scan all atoms
                var scanRequest = new ScanRequest
                {
                    TableName = TableName,
                    ProjectionExpression = "AtomId, ImportanceScore, DifficultyScore",
                    FilterExpression = "attribute_exists(ImportanceScore) OR attribute_exists(DifficultyScore)"
                };

                string lastEvaluatedKey = null;
                var atomsToUpdate = new List<AtomDecimalUpdate>();

                do
                {
                    if (!string.IsNullOrEmpty(lastEvaluatedKey))
                    {
                        scanRequest.ExclusiveStartKey = new Dictionary<string, AttributeValue>
                        {
                            ["AtomId"] = new AttributeValue { S = lastEvaluatedKey }
                        };
                    }

                    var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                    
                    foreach (var item in scanResponse.Items)
                    {
                        var atomId = item["AtomId"].S;
                        var update = ProcessAtomScores(atomId, item);
                        
                        if (update.NeedsUpdate)
                        {
                            atomsToUpdate.Add(update);
                            result.TotalAtomsProcessed++;
                            
                            if (update.ImportanceChanged)
                                result.ImportanceScoresUpdated++;
                            if (update.DifficultyChanged)
                                result.DifficultyScoresUpdated++;
                        }
                    }

                    lastEvaluatedKey = scanResponse.LastEvaluatedKey?.GetValueOrDefault("AtomId")?.S;
                    
                } while (!string.IsNullOrEmpty(lastEvaluatedKey));

                Console.WriteLine($"Found {atomsToUpdate.Count} atoms that need decimal conversion");

                // Update atoms in batches
                if (!dryRun && atomsToUpdate.Count > 0)
                {
                    await UpdateAtomsInBatches(atomsToUpdate, result);
                }
                else if (dryRun)
                {
                    Console.WriteLine("DRY RUN - No actual updates performed");
                    LogSampleUpdates(atomsToUpdate);
                }

                result.Success = true;
                Console.WriteLine($"Migration completed successfully!");
                Console.WriteLine($"Total atoms processed: {result.TotalAtomsProcessed}");
                Console.WriteLine($"Importance scores updated: {result.ImportanceScoresUpdated}");
                Console.WriteLine($"Difficulty scores updated: {result.DifficultyScoresUpdated}");
                Console.WriteLine($"Failed updates: {result.FailedUpdates}");

            }
            catch (Exception ex)
            {
                result.Success = false;
                result.ErrorMessage = ex.Message;
                Console.WriteLine($"Migration failed: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
            }

            return result;
        }

        /// <summary>
        /// Process an individual atom's scores and determine if updates are needed
        /// </summary>
        private AtomDecimalUpdate ProcessAtomScores(string atomId, Dictionary<string, AttributeValue> item)
        {
            var update = new AtomDecimalUpdate { AtomId = atomId };

            // Check ImportanceScore
            if (item.TryGetValue("ImportanceScore", out var importanceAttr))
            {
                if (importanceAttr.N != null && decimal.TryParse(importanceAttr.N, out var importanceValue))
                {
                    // Check if it's an integer value (1, 2, 3, 4, 5) that needs conversion to decimal
                    if (IsIntegerValue(importanceValue) && importanceValue >= 1 && importanceValue <= 5)
                    {
                        update.OldImportanceScore = (int)importanceValue;
                        update.NewImportanceScore = ScoreMigrationUtility.ConvertIntegerToDecimalScale((int)importanceValue);
                        update.ImportanceChanged = true;
                    }
                }
            }

            // Check DifficultyScore
            if (item.TryGetValue("DifficultyScore", out var difficultyAttr))
            {
                if (difficultyAttr.N != null && decimal.TryParse(difficultyAttr.N, out var difficultyValue))
                {
                    // Check if it's an integer value (1, 2, 3, 4, 5) that needs conversion to decimal
                    if (IsIntegerValue(difficultyValue) && difficultyValue >= 1 && difficultyValue <= 5)
                    {
                        update.OldDifficultyScore = (int)difficultyValue;
                        update.NewDifficultyScore = ScoreMigrationUtility.ConvertIntegerToDecimalScale((int)difficultyValue);
                        update.DifficultyChanged = true;
                    }
                }
            }

            update.NeedsUpdate = update.ImportanceChanged || update.DifficultyChanged;
            return update;
        }

        /// <summary>
        /// Check if a decimal value is actually an integer (no decimal places)
        /// </summary>
        private bool IsIntegerValue(decimal value)
        {
            return value == Math.Floor(value);
        }

        /// <summary>
        /// Update atoms in batches using DynamoDB batch write
        /// </summary>
        private async Task UpdateAtomsInBatches(List<AtomDecimalUpdate> atomsToUpdate, DecimalMigrationResult result)
        {
            for (int i = 0; i < atomsToUpdate.Count; i += BatchSize)
            {
                var batch = atomsToUpdate.GetRange(i, Math.Min(BatchSize, atomsToUpdate.Count - i));
                await UpdateBatch(batch, result);
                
                Console.WriteLine($"Updated batch {(i / BatchSize) + 1}, processed {Math.Min(i + BatchSize, atomsToUpdate.Count)}/{atomsToUpdate.Count} atoms");
                
                // Small delay to avoid throttling
                await Task.Delay(100);
            }
        }

        /// <summary>
        /// Update a single batch of atoms
        /// </summary>
        private async Task UpdateBatch(List<AtomDecimalUpdate> batch, DecimalMigrationResult result)
        {
            foreach (var update in batch)
            {
                var updateExpression = "SET ";
                var expressionAttributeValues = new Dictionary<string, AttributeValue>();
                var updateParts = new List<string>();

                if (update.ImportanceChanged)
                {
                    updateParts.Add("ImportanceScore = :importance");
                    expressionAttributeValues[":importance"] = new AttributeValue { N = update.NewImportanceScore.ToString("F1") };
                }

                if (update.DifficultyChanged)
                {
                    updateParts.Add("DifficultyScore = :difficulty");
                    expressionAttributeValues[":difficulty"] = new AttributeValue { N = update.NewDifficultyScore.ToString("F1") };
                }

                updateExpression += string.Join(", ", updateParts);

                var updateRequest = new UpdateItemRequest
                {
                    TableName = TableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = update.AtomId }
                    },
                    UpdateExpression = updateExpression,
                    ExpressionAttributeValues = expressionAttributeValues
                };

                try
                {
                    await _dynamoDbClient.UpdateItemAsync(updateRequest);
                    result.SuccessfulUpdates++;
                }
                catch (Exception ex)
                {
                    result.FailedUpdates++;
                    Console.WriteLine($"Failed to update atom {update.AtomId}: {ex.Message}");
                }
            }
        }

        /// <summary>
        /// Log sample updates for dry run
        /// </summary>
        private void LogSampleUpdates(List<AtomDecimalUpdate> atomsToUpdate)
        {
            Console.WriteLine("\nSample updates (first 5):");
            for (int i = 0; i < Math.Min(5, atomsToUpdate.Count); i++)
            {
                var update = atomsToUpdate[i];
                Console.WriteLine($"Atom {update.AtomId}:");
                
                if (update.ImportanceChanged)
                {
                    Console.WriteLine($"  ImportanceScore: {update.OldImportanceScore} → {update.NewImportanceScore:F1}");
                }
                
                if (update.DifficultyChanged)
                {
                    Console.WriteLine($"  DifficultyScore: {update.OldDifficultyScore} → {update.NewDifficultyScore:F1}");
                }
            }
        }
    }

    /// <summary>
    /// Represents an atom that needs decimal score updates
    /// </summary>
    public class AtomDecimalUpdate
    {
        public string AtomId { get; set; }
        public bool NeedsUpdate { get; set; }
        
        public bool ImportanceChanged { get; set; }
        public int? OldImportanceScore { get; set; }
        public decimal NewImportanceScore { get; set; }
        
        public bool DifficultyChanged { get; set; }
        public int? OldDifficultyScore { get; set; }
        public decimal NewDifficultyScore { get; set; }
    }

    /// <summary>
    /// Migration result summary for decimal conversion
    /// </summary>
    public class DecimalMigrationResult
    {
        public bool Success { get; set; }
        public string ErrorMessage { get; set; }
        public int TotalAtomsProcessed { get; set; }
        public int ImportanceScoresUpdated { get; set; }
        public int DifficultyScoresUpdated { get; set; }
        public int SuccessfulUpdates { get; set; }
        public int FailedUpdates { get; set; }
    }
}
