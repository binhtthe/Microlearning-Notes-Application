using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Priority-based review orchestrator for the 3-level review system
    /// Uses LastReviewDate with priority calculations based on elapsed time, level priority, and performance factors
    /// Selects atoms for review across Level 1, Level 2, and Level 3
    /// </summary>
    public class ThreeLevelReviewService : IThreeLevelReviewService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _atomsTableName;
        private readonly IPriorityCalculationService _priorityCalculationService;
        private readonly IReviewQuotaService _reviewQuotaService;

        public ThreeLevelReviewService(
            IAmazonDynamoDB dynamoDbClient,
            IPriorityCalculationService priorityCalculationService,
            IReviewQuotaService reviewQuotaService)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _priorityCalculationService = priorityCalculationService;
            _reviewQuotaService = reviewQuotaService;
        }

        /// <summary>
        /// Main orchestration method using the new priority-based logic
        /// </summary>
        public async Task<ReviewData> GetDueReviewsDataAsync(string userId, int limit, ILambdaContext context)
        {
            var currentDate = DateTime.UtcNow;
            context.Logger.LogInformation($"Getting review atoms using priority-based logic for user: {userId}, limit: {limit}");

            // Get all atoms for the user (we'll filter and prioritize in memory)
            var allAtoms = await GetAllUserAtomsAsync(userId, context);
            context.Logger.LogInformation($"Retrieved {allAtoms.Count} total atoms for user");

            // Filter out atoms that have been reviewed today
            var todayDateString = currentDate.ToString("yyyy-MM-dd");
            var unreviewedAtoms = allAtoms.Where(atom =>
                string.IsNullOrEmpty(atom.LastReviewedToday) ||
                atom.LastReviewedToday != todayDateString
            ).ToList();

            context.Logger.LogInformation($"Filtered to {unreviewedAtoms.Count} atoms not reviewed today (excluded {allAtoms.Count - unreviewedAtoms.Count} already reviewed)");

            // Calculate priorities for unreviewed atoms
            foreach (var atom in unreviewedAtoms)
            {
                atom.Priority = _priorityCalculationService.CalculateAtomPriority(atom, currentDate);
            }

            // BALANCED SELECTION: Use quota service to ensure balanced level distribution
            var quotaDistribution = _reviewQuotaService.CalculateQuotas(unreviewedAtoms, limit);
            context.Logger.LogInformation($"Quota distribution - L1: {quotaDistribution.Level1Quota}, L2: {quotaDistribution.Level2Quota}, L3: {quotaDistribution.Level3Quota}");

            // Sort atoms by level and priority within each level
            var level1Atoms = unreviewedAtoms.Where(a => a.Level == 1).OrderByDescending(a => a.Priority).ToList();
            var level2Atoms = unreviewedAtoms.Where(a => a.Level == 2).OrderByDescending(a => a.Priority).ToList();
            var level3Atoms = unreviewedAtoms.Where(a => a.Level == 3).OrderByDescending(a => a.Priority).ToList();

            // Select atoms according to quotas
            var selectedAtoms = new List<ReviewAtom>();
            selectedAtoms.AddRange(level1Atoms.Take(quotaDistribution.Level1Quota));
            selectedAtoms.AddRange(level2Atoms.Take(quotaDistribution.Level2Quota));
            selectedAtoms.AddRange(level3Atoms.Take(quotaDistribution.Level3Quota));

            // Sort the final selection by priority for display order
            selectedAtoms = selectedAtoms.OrderByDescending(a => a.Priority).ToList();

            // Log balanced selection for debugging
            context.Logger.LogInformation($"Selected {selectedAtoms.Count} atoms with balanced distribution:");
            var actualL1 = selectedAtoms.Count(a => a.Level == 1);
            var actualL2 = selectedAtoms.Count(a => a.Level == 2);
            var actualL3 = selectedAtoms.Count(a => a.Level == 3);
            context.Logger.LogInformation($"Actual distribution - L1: {actualL1}, L2: {actualL2}, L3: {actualL3}");

            for (int i = 0; i < Math.Min(5, selectedAtoms.Count); i++)
            {
                var atom = selectedAtoms[i];
                context.Logger.LogInformation($"  #{i+1}: {atom.AtomId} - Priority: {atom.Priority:F3}, Level: {atom.Level}");
            }

            // Set ReviewLevel for each selected atom
            foreach (var atom in selectedAtoms)
            {
                atom.ReviewLevel = atom.Level;
            }

            context.Logger.LogInformation($"Selected {selectedAtoms.Count} atoms for review session");

            // Calculate estimated review time
            var estimatedTime = CalculateEstimatedTime(selectedAtoms);

            return new ReviewData
            {
                SortedAtoms = selectedAtoms, // Already limited to correct count
                EstimatedTimeMinutes = estimatedTime
                // NextReviewTime removed - using priority-based algorithm
            };
        }

        /// <summary>
        /// Get atoms for display purposes - includes all atoms due today (including already reviewed)
        /// This is used for the review page display to show status of all atoms
        /// </summary>
        public async Task<ReviewData> GetDueReviewsForDisplayAsync(string userId, int limit, ILambdaContext context)
        {
            var currentDate = DateTime.UtcNow;
            context.Logger.LogInformation($"Getting review atoms for display (including reviewed) for user: {userId}, limit: {limit}");

            // Get all atoms for the user (we'll filter and prioritize in memory)
            var allAtoms = await GetAllUserAtomsAsync(userId, context);
            context.Logger.LogInformation($"Retrieved {allAtoms.Count} total atoms for user");

            // For display, we don't filter out reviewed atoms - show all atoms due today
            // Calculate priorities for all atoms
            foreach (var atom in allAtoms)
            {
                atom.Priority = _priorityCalculationService.CalculateAtomPriority(atom, currentDate);
            }

            // BALANCED SELECTION: Use quota service to ensure balanced level distribution
            var quotaDistribution = _reviewQuotaService.CalculateQuotas(allAtoms, limit);
            context.Logger.LogInformation($"Display quota distribution - L1: {quotaDistribution.Level1Quota}, L2: {quotaDistribution.Level2Quota}, L3: {quotaDistribution.Level3Quota}");

            // Sort atoms by level and priority within each level
            var level1Atoms = allAtoms.Where(a => a.Level == 1).OrderByDescending(a => a.Priority).ToList();
            var level2Atoms = allAtoms.Where(a => a.Level == 2).OrderByDescending(a => a.Priority).ToList();
            var level3Atoms = allAtoms.Where(a => a.Level == 3).OrderByDescending(a => a.Priority).ToList();

            // Select atoms according to quotas
            var selectedAtoms = new List<ReviewAtom>();
            selectedAtoms.AddRange(level1Atoms.Take(quotaDistribution.Level1Quota));
            selectedAtoms.AddRange(level2Atoms.Take(quotaDistribution.Level2Quota));
            selectedAtoms.AddRange(level3Atoms.Take(quotaDistribution.Level3Quota));

            // Sort the final selection by priority for display order
            selectedAtoms = selectedAtoms.OrderByDescending(a => a.Priority).ToList();

            // Set ReviewLevel for each selected atom
            foreach (var atom in selectedAtoms)
            {
                atom.ReviewLevel = atom.Level;
            }

            context.Logger.LogInformation($"Selected {selectedAtoms.Count} atoms for display (including reviewed)");

            // Calculate estimated review time
            var estimatedTime = CalculateEstimatedTime(selectedAtoms);

            return new ReviewData
            {
                SortedAtoms = selectedAtoms, // Already limited to correct count
                EstimatedTimeMinutes = estimatedTime
                // NextReviewTime removed - using priority-based algorithm
            };
        }

        /// <summary>
        /// Get all atoms for a user using GSI query (more efficient than scan)
        /// Uses UserIndex GSI if available, otherwise falls back to scan
        /// </summary>
        private async Task<List<ReviewAtom>> GetAllUserAtomsAsync(string userId, ILambdaContext context)
        {
            var atoms = new List<ReviewAtom>();

            try
            {
                // Try to use GSI query first (more efficient)
                var queryRequest = new QueryRequest
                {
                    TableName = _atomsTableName,
                    IndexName = "UserId-CreatedAt-index", // Correct GSI name
                    KeyConditionExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    }
                };

                QueryResponse queryResponse;
                do
                {
                    queryResponse = await _dynamoDbClient.QueryAsync(queryRequest);
                    
                    foreach (var item in queryResponse.Items)
                    {
                        try
                        {
                            var atom = MapDynamoDbItemToReviewAtom(item);
                            atoms.Add(atom);
                        }
                        catch (Exception ex)
                        {
                            context.Logger.LogError($"Error mapping atom: {ex.Message}");
                        }
                    }

                    queryRequest.ExclusiveStartKey = queryResponse.LastEvaluatedKey;
                } while (queryResponse.LastEvaluatedKey != null);

                context.Logger.LogInformation($"Retrieved {atoms.Count} atoms using GSI query");
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"GSI query failed, falling back to scan: {ex.Message}");

                // Fallback to scan if GSI query fails
                var scanRequest = new ScanRequest
                {
                    TableName = _atomsTableName,
                    FilterExpression = "UserId = :userId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId }
                    }
                };

                ScanResponse scanResponse;
                do
                {
                    scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);

                    foreach (var item in scanResponse.Items)
                    {
                        try
                        {
                            var atom = MapDynamoDbItemToReviewAtom(item);
                            atoms.Add(atom);
                        }
                        catch (Exception mappingEx)
                        {
                            context.Logger.LogError($"Error mapping atom: {mappingEx.Message}");
                        }
                    }

                    scanRequest.ExclusiveStartKey = scanResponse.LastEvaluatedKey;
                } while (scanResponse.LastEvaluatedKey != null);

                context.Logger.LogInformation($"Retrieved {atoms.Count} atoms using scan fallback");
            }

            return atoms;
        }

        /// <summary>
        /// Legacy method for backward compatibility - delegates to new logic
        /// </summary>
        public async Task<List<ReviewAtom>> GetDueAtomsAsync(string userId, int limit, ILambdaContext context)
        {
            var reviewData = await GetDueReviewsDataAsync(userId, limit, context);
            return reviewData.SortedAtoms;
        }

        /// <summary>
        /// New priority calculation using the priority service
        /// </summary>
        public double CalculatePriority(ReviewAtom atom)
        {
            return _priorityCalculationService.CalculateAtomPriority(atom, DateTime.UtcNow);
        }

        public int CalculateEstimatedTime(List<ReviewAtom> atoms)
        {
            var totalMinutes = 0.0;

            foreach (var atom in atoms)
            {
                var baseTime = 1.5;
                var difficultyMultiplier = 1.0 + ((double)(atom.DifficultyScore ?? 0.5m) - 0.5);
                var reviewCountAdjustment = Math.Max(0.5, 1.0 - (atom.ReviewCount * 0.1));
                
                totalMinutes += baseTime * difficultyMultiplier * reviewCountAdjustment;
            }

            return (int)Math.Ceiling(totalMinutes);
        }

        // GetNextReviewTime removed - using priority-based algorithm

        /// <summary>
        /// Map DynamoDB item to ReviewAtom with new priority-based fields
        /// </summary>
        private ReviewAtom MapDynamoDbItemToReviewAtom(Dictionary<string, AttributeValue> item)
        {
            return new ReviewAtom
            {
                AtomId = item.TryGetValue("AtomId", out var atomId) ? atomId.S : null,
                UserId = item.TryGetValue("UserId", out var userId) ? userId.S : null,
                Title = item.TryGetValue("Title", out var title) ? title.S : null,
                Content = item.TryGetValue("Content", out var content) ? content.S : null,
                Type = item.TryGetValue("Type", out var type) ? type.S : "concept",
                CreatedAt = item.TryGetValue("CreatedAt", out var createdAt) ? createdAt.S : null,
                UpdatedAt = item.TryGetValue("UpdatedAt", out var updatedAt) ? updatedAt.S : null,
                LastReviewDate = item.TryGetValue("LastReviewDate", out var lastReviewDate) ? lastReviewDate.S : null,
                ReviewCount = ParseInt(item.TryGetValue("ReviewCount", out var reviewCount) ? reviewCount : null),
                DifficultyScore = ParseDecimal(item.TryGetValue("DifficultyScore", out var difficultyScore) ? difficultyScore : null),
                ImportanceScore = ParseDecimal(item.TryGetValue("ImportanceScore", out var importanceScore) ? importanceScore : null),
                EaseFactor = ParseEaseFactor(item.TryGetValue("EaseFactor", out var easeFactor) ? easeFactor : null),
                CurrentInterval = ParseInt(item.TryGetValue("CurrentInterval", out var currentInterval) ? currentInterval : null),
                Tags = item.TryGetValue("Tags", out var tags) ?
                    (tags.L?.Select(av => av.S).Where(s => s != null).ToList() ?? tags.SS?.ToList() ?? new List<string>()) :
                    new List<string>(),
                NoteId = item.TryGetValue("NoteId", out var noteId) ? noteId.S : null,

                // Legacy level-specific fields (for backward compatibility)
                Level1Status = ParseEnum<Common.Enums.AtomLevelStatus>(item.TryGetValue("Level1Status", out var level1Status) ? level1Status.S : null),
                Level2Status = ParseEnum<Common.Enums.AtomLevelStatus>(item.TryGetValue("Level2Status", out var level2Status) ? level2Status.S : null),
                Level3Status = ParseEnum<Common.Enums.AtomLevelStatus>(item.TryGetValue("Level3Status", out var level3Status) ? level3Status.S : null),
                Level1CorrectCount = ParseInt(item.TryGetValue("Level1CorrectCount", out var level1CorrectCount) ? level1CorrectCount : null),
                Level2CorrectCount = ParseInt(item.TryGetValue("Level2CorrectCount", out var level2CorrectCount) ? level2CorrectCount : null),
                Level3CorrectCount = ParseInt(item.TryGetValue("Level3CorrectCount", out var level3CorrectCount) ? level3CorrectCount : null),
                Level1AttemptCount = ParseInt(item.TryGetValue("Level1AttemptCount", out var level1AttemptCount) ? level1AttemptCount : null),
                Level2AttemptCount = ParseInt(item.TryGetValue("Level2AttemptCount", out var level2AttemptCount) ? level2AttemptCount : null),
                Level3AttemptCount = ParseInt(item.TryGetValue("Level3AttemptCount", out var level3AttemptCount) ? level3AttemptCount : null),
                LastLevel1Date = item.TryGetValue("LastLevel1Date", out var lastLevel1Date) ? lastLevel1Date.S : null,
                LastLevel2Date = item.TryGetValue("LastLevel2Date", out var lastLevel2Date) ? lastLevel2Date.S : null,
                LastLevel3Date = item.TryGetValue("LastLevel3Date", out var lastLevel3Date) ? lastLevel3Date.S : null,
                LastReviewedToday = item.TryGetValue("LastReviewedToday", out var lastReviewedToday) ? lastReviewedToday.S : null,

                MasteryStatus = ParseEnum<Common.Enums.AtomMasteryStatus>(item.TryGetValue("MasteryStatus", out var masteryStatus) ? masteryStatus.S : null),

                // New priority-based fields
                Level1AttemptsUsed = ParseNullableInt(item.TryGetValue("Level1AttemptsUsed", out var level1AttemptsUsed) ? level1AttemptsUsed : null),
                Level2Mastery = ParseNullableDouble(item.TryGetValue("Level2Mastery", out var level2Mastery) ? level2Mastery : null),
                Level3Mastery = ParseNullableDouble(item.TryGetValue("Level3Mastery", out var level3Mastery) ? level3Mastery : null),
                Priority = ParseDouble(item.TryGetValue("Priority", out var priority) ? priority : null),
                Level = ParseInt(item.TryGetValue("Level", out var level) ? level : null, 1), // Default to Level 1

                // Initialize default objects
                ReviewSchedule = new Common.Models.ReviewSchedule(),
                ReviewData = new Common.Models.ReviewData(),
                LevelContent = new Common.Models.AtomLevelContent(),

                // Default review level (will be set based on Level field)
                ReviewLevel = 1
            };
        }

        // Helper parsing methods
        private decimal ParseDecimal(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return 0.5m;

            return decimal.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result)
                ? result
                : 0.5m;
        }

        private decimal ParseEaseFactor(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return 2.5m;

            return decimal.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result)
                ? result
                : 2.5m;
        }

        private int ParseInt(AttributeValue attributeValue, int defaultValue = 0)
        {
            if (attributeValue?.N == null)
                return defaultValue;

            return int.TryParse(attributeValue.N, out var result) ? result : defaultValue;
        }

        private int? ParseNullableInt(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return null;

            return int.TryParse(attributeValue.N, out var result) ? result : null;
        }

        private double ParseDouble(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return 0.0;

            return double.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result)
                ? result
                : 0.0;
        }

        private double? ParseNullableDouble(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return null;

            return double.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result)
                ? result
                : null;
        }

        private T ParseEnum<T>(string value) where T : struct, Enum
        {
            if (string.IsNullOrEmpty(value))
                return default(T);

            return Enum.TryParse<T>(value, true, out var result) ? result : default(T);
        }
    }
}
