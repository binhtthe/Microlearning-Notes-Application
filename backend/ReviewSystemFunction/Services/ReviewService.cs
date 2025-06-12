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
    public class ReviewService : IReviewService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _atomsTableName;

        public ReviewService(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
        }

        /// <summary>
        /// Main orchestration method that combines all business logic for getting due reviews
        /// </summary>
        public async Task<ReviewData> GetDueReviewsDataAsync(string userId, int limit, ILambdaContext context)
        {
            // Get due atoms from DynamoDB
            var dueAtoms = await GetDueAtomsAsync(userId, limit, context);

            // Sort by priority (importance * urgency)
            var sortedAtoms = dueAtoms
                .Select(atom => new
                {
                    Atom = atom,
                    Priority = CalculatePriority(atom)
                })
                .OrderByDescending(x => x.Priority)
                .Select(x => x.Atom)
                .ToList();

            // Calculate estimated review time
            var estimatedTime = CalculateEstimatedTime(sortedAtoms);

            // Get next review time
            var nextReviewTime = GetNextReviewTime(sortedAtoms);

            // Return all data in a single object
            return new ReviewData
            {
                SortedAtoms = sortedAtoms,
                EstimatedTimeMinutes = estimatedTime,
                NextReviewTime = nextReviewTime
            };
        }

        public async Task<List<ReviewAtom>> GetDueAtomsAsync(string userId, int limit, ILambdaContext context)
        {
            var currentTimeUtc = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            var currentDateTime = DateTime.UtcNow; // Store the same DateTime for consistent comparison
            context.Logger.LogLine($"Getting due atoms for user {userId}, current UTC time: {currentTimeUtc}, limit: {limit}");

            // Use UserReviewDateIndex for efficient querying
            var request = new QueryRequest
            {
                TableName = _atomsTableName,
                IndexName = "UserReviewDateIndex",
                KeyConditionExpression = "UserId = :userId AND NextReviewDate <= :currentTime",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":userId"] = new AttributeValue { S = userId },
                    [":currentTime"] = new AttributeValue { S = currentTimeUtc }
                },
                Limit = Math.Max(limit * 2, 50), // Ensure minimum limit
                ScanIndexForward = true, // Sort by NextReviewDate ascending
                ConsistentRead = false // Note: GSI queries cannot use strongly consistent reads
            };

            var dueAtoms = new List<ReviewAtom>();
            var maxIterations = 10; // Giới hạn số lần lặp để tránh vòng lặp vô tận
            var iterationCount = 0;
            var consecutiveEmptyResults = 0;

            QueryResponse response;

            do
            {
                iterationCount++;

                // Kiểm tra giới hạn iterations
                if (iterationCount > maxIterations)
                {
                    context.Logger.LogLine($"Breaking loop after {maxIterations} iterations to prevent infinite loop");
                    break;
                }

                try
                {
                    response = await _dynamoDbClient.QueryAsync(request);

                    context.Logger.LogLine($"Iteration {iterationCount}: Query returned {response.Items.Count} items, " +
                                         $"LastEvaluatedKey: {(response.LastEvaluatedKey != null ? "present" : "null")}");
                    
                    // Debug: Log detailed information about first item if exists
                    if (response.Items.Count > 0)
                    {
                        var firstItem = response.Items[0];
                        context.Logger.LogLine($"First item structure:");
                        foreach (var kvp in firstItem)
                        {
                            var valueInfo = kvp.Value.S ?? kvp.Value.N ?? kvp.Value.B?.ToString() ?? 
                                          (kvp.Value.L != null ? $"List[{kvp.Value.L.Count}]" : 
                                           kvp.Value.SS != null ? $"StringSet[{kvp.Value.SS.Count}]" : "Unknown");
                            context.Logger.LogLine($"  {kvp.Key}: {valueInfo}");
                        }
                    }

                    // Kiểm tra nếu có kết quả trống liên tiếp
                    if (response.Items.Count == 0)
                    {
                        consecutiveEmptyResults++;
                        context.Logger.LogLine($"Empty result #{consecutiveEmptyResults}");

                        // Nếu có quá nhiều kết quả trống liên tiếp, thoát vòng lặp
                        if (consecutiveEmptyResults >= 3)
                        {
                            context.Logger.LogLine("Too many consecutive empty results, breaking loop");
                            break;
                        }
                    }
                    else
                    {
                        consecutiveEmptyResults = 0; // Reset counter khi có kết quả
                    }

                    // Xử lý các items trả về
                    foreach (var item in response.Items)
                    {
                        try
                        {
                            // Debug: Log raw DynamoDB item
                            context.Logger.LogLine($"Raw DynamoDB item keys: {string.Join(", ", item.Keys)}");
                            
                            var atom = MapDynamoDbItemToReviewAtom(item);
                            context.Logger.LogLine($"Mapped atom - ID: {atom.AtomId}, Title: '{atom.Title}', Content: '{atom.Content?.Substring(0, Math.Min(50, atom.Content?.Length ?? 0))}...'");
                            context.Logger.LogLine($"Processing atom {atom.AtomId} with NextReviewDate: {atom.NextReviewDate}");

                            // Double-check điều kiện due date using the same timestamp for consistency
                            if (DateTime.TryParse(atom.NextReviewDate, out var nextReviewDate))
                            {
                                if (nextReviewDate <= currentDateTime)
                                {
                                    dueAtoms.Add(atom);
                                    context.Logger.LogLine($"✅ Added atom {atom.AtomId} to due list (NextReview: {atom.NextReviewDate} <= Current: {currentTimeUtc})");

                                    if (dueAtoms.Count >= limit)
                                    {
                                        context.Logger.LogLine($"Reached target limit of {limit} atoms, breaking loop");
                                        return dueAtoms.Take(limit).ToList();
                                    }
                                }
                                else
                                {
                                    context.Logger.LogLine($"❌ Atom {atom.AtomId} not due yet: {atom.NextReviewDate} > {currentTimeUtc}");
                                }
                            }
                            else
                            {
                                // Nếu không parse được date, vẫn add để tránh bỏ sót
                                dueAtoms.Add(atom);
                                context.Logger.LogLine($"⚠️ Warning: Could not parse NextReviewDate for atom {atom.AtomId}, adding anyway");
                            }
                        }
                        catch (Exception ex)
                        {
                            context.Logger.LogLine($"❌ Error mapping item to ReviewAtom: {ex.Message}");
                            // Tiếp tục với item tiếp theo thay vì throw exception
                        }
                    }

                    // Nếu đã đủ số lượng cần thiết, thoát vòng lặp
                    if (dueAtoms.Count >= limit)
                    {
                        context.Logger.LogLine($"Collected enough atoms ({dueAtoms.Count}), breaking loop");
                        break;
                    }

                    // Kiểm tra LastEvaluatedKey để quyết định có tiếp tục không
                    if (response.LastEvaluatedKey != null)
                    {
                        // Log chi tiết LastEvaluatedKey để debug
                        var lastKeyJson = System.Text.Json.JsonSerializer.Serialize(
                            response.LastEvaluatedKey.ToDictionary(
                                kvp => kvp.Key,
                                kvp => kvp.Value.S ?? kvp.Value.N ?? kvp.Value.B?.ToString() ?? "unknown"
                            )
                        );
                        context.Logger.LogLine($"Setting ExclusiveStartKey: {lastKeyJson}");

                        request.ExclusiveStartKey = response.LastEvaluatedKey;
                    }
                    else
                    {
                        context.Logger.LogLine("No more items to fetch (LastEvaluatedKey is null)");
                        break;
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogLine($"Error during DynamoDB query: {ex.Message}");
                    throw; // Re-throw để caller có thể xử lý
                }

            } while (response.LastEvaluatedKey != null && dueAtoms.Count < limit);

            context.Logger.LogLine($"Returning {dueAtoms.Count} due atoms after {iterationCount} iterations");

            // Return the requested number of atoms (already sorted by index)
            return dueAtoms.Take(limit).ToList();
        }

        // Helper method để parse và validate date (optional)
        private bool IsAtomDueForReview(string nextReviewDateString, DateTime currentTime)
        {
            if (DateTime.TryParse(nextReviewDateString, out var nextReviewDate))
            {
                return nextReviewDate <= currentTime;
            }

            // Nếu không parse được, coi như due để tránh bỏ sót
            return true;
        }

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
                NextReviewDate = item.TryGetValue("NextReviewDate", out var nextReviewDate) ? nextReviewDate.S : null,
                LastReviewDate = item.TryGetValue("LastReviewDate", out var lastReviewDate) ? lastReviewDate.S : null,
                ReviewCount = ParseInt(item.TryGetValue("ReviewCount", out var reviewCount) ? reviewCount : null),
                DifficultyScore = ParseDecimal(item.TryGetValue("DifficultyScore", out var difficultyScore) ? difficultyScore : null),
                ImportanceScore = ParseDecimal(item.TryGetValue("ImportanceScore", out var importanceScore) ? importanceScore : null),
                EaseFactor = ParseEaseFactor(item.TryGetValue("EaseFactor", out var easeFactor) ? easeFactor : null),
                CurrentInterval = ParseInt(item.TryGetValue("CurrentInterval", out var currentInterval) ? currentInterval : null),
                // Fix Tags mapping: support both List (L) and String Set (SS) formats
                Tags = item.TryGetValue("Tags", out var tags) ?
                    (tags.L?.Select(av => av.S).Where(s => s != null).ToList() ?? tags.SS?.ToList() ?? new List<string>()) :
                    new List<string>(),
                NoteId = item.TryGetValue("NoteId", out var noteId) ? noteId.S : null,

                // Level-specific fields for 3-level review system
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
                NextLevel1ReviewDate = item.TryGetValue("NextLevel1ReviewDate", out var nextLevel1ReviewDate) ? nextLevel1ReviewDate.S : null,
                NextLevel2ReviewDate = item.TryGetValue("NextLevel2ReviewDate", out var nextLevel2ReviewDate) ? nextLevel2ReviewDate.S : null,
                NextLevel3ReviewDate = item.TryGetValue("NextLevel3ReviewDate", out var nextLevel3ReviewDate) ? nextLevel3ReviewDate.S : null,
                MasteryStatus = ParseEnum<Common.Enums.AtomMasteryStatus>(item.TryGetValue("MasteryStatus", out var masteryStatus) ? masteryStatus.S : null),

                // Initialize default objects
                ReviewSchedule = new Common.Models.ReviewSchedule(),
                ReviewData = new Common.Models.ReviewData(),
                LevelContent = new Common.Models.AtomLevelContent()
            };
        }

        private bool IsAtomDueForReview(string nextReviewDate)
        {
            if (string.IsNullOrEmpty(nextReviewDate))
                return true;

            return DateTime.TryParse(nextReviewDate, out var reviewDate) && 
                   reviewDate <= DateTime.UtcNow;
        }

        public double CalculatePriority(ReviewAtom atom)
        {
            var importance = (double)(atom.ImportanceScore ?? 0.5m);
            var urgency = CalculateUrgencyScore(atom.NextReviewDate);
            return importance * urgency;
        }

        private double CalculateUrgencyScore(string nextReviewDate)
        {
            if (string.IsNullOrEmpty(nextReviewDate))
                return 1.0;

            if (!DateTime.TryParse(nextReviewDate, out var reviewDate))
                return 0.5;

            var currentTime = DateTime.UtcNow;
            
            if (reviewDate <= currentTime)
            {
                var overdueHours = (currentTime - reviewDate).TotalHours;
                return Math.Min(1.0, 0.5 + (overdueHours / 48.0));
            }
            
            return 0.1;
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

        public string GetNextReviewTime(List<ReviewAtom> atoms)
        {
            if (!atoms.Any())
                return null;

            return DateTime.UtcNow.AddHours(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        }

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

        private int ParseInt(AttributeValue attributeValue)
        {
            if (attributeValue?.N == null)
                return 0;

            return int.TryParse(attributeValue.N, out var result) ? result : 0;
        }

        private T ParseEnum<T>(string value) where T : struct, Enum
        {
            if (string.IsNullOrEmpty(value))
                return default(T);

            if (Enum.TryParse<T>(value, out var result))
                return result;

            return default(T);
        }
    }
}
