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
        /// Main orchestration method that combines all business logic for getting due reviews.
        /// Implements progressive level system: Level 1 → Level 2 → Level 3
        /// Atoms must complete each level before progressing to the next.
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
            var currentDateTime = DateTime.UtcNow;
            var currentTimeUtc = currentDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            // Use end of today for the query to include all atoms due today regardless of time
            var endOfToday = currentDateTime.Date.AddDays(1).AddTicks(-1);
            var endOfTodayUtc = endOfToday.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

            context.Logger.LogLine($"Getting due atoms for user {userId}, current UTC time: {currentTimeUtc}, query until: {endOfTodayUtc}, limit: {limit}");

            // Use UserReviewDateIndex for efficient querying
            // Query for atoms due today or earlier (using end of today to include all times)
            var request = new QueryRequest
            {
                TableName = _atomsTableName,
                IndexName = "UserReviewDateIndex",
                KeyConditionExpression = "UserId = :userId AND NextReviewDate <= :endOfToday",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":userId"] = new AttributeValue { S = userId },
                    [":endOfToday"] = new AttributeValue { S = endOfTodayUtc }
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
                            context.Logger.LogLine($"Processing atom {atom.AtomId} - checking all review levels");

                            // Check which level this atom is due for (Level 1, 2, or 3)
                            var dueLevel = GetDueLevelForAtom(atom, currentDateTime, context);

                            if (dueLevel > 0)
                            {
                                // Set the review level for this atom
                                atom.ReviewLevel = dueLevel;
                                dueAtoms.Add(atom);
                                context.Logger.LogLine($"✅ Added atom {atom.AtomId} to due list for Level {dueLevel} review");
                                context.Logger.LogLine($"   Atom ReviewLevel field is now set to: {atom.ReviewLevel}");

                                if (dueAtoms.Count >= limit)
                                {
                                    context.Logger.LogLine($"Reached target limit of {limit} atoms, breaking loop");
                                    return dueAtoms.Take(limit).ToList();
                                }
                            }
                            else
                            {
                                context.Logger.LogLine($"❌ Atom {atom.AtomId} not due for any level review yet");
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
                // Compare only the date part, ignoring time
                return nextReviewDate.Date <= currentTime.Date;
            }

            // Nếu không parse được, coi như due để tránh bỏ sót
            return true;
        }

        /// <summary>
        /// Determines which level (1, 2, or 3) an atom is due for review.
        /// Returns 0 if the atom is not due for any level review.
        /// IMPORTANT: Atoms must complete Level 1 before Level 2, and Level 2 before Level 3.
        /// </summary>
        private int GetDueLevelForAtom(ReviewAtom atom, DateTime currentTime, ILambdaContext context)
        {
            context.Logger.LogLine($"Checking due levels for atom {atom.AtomId}:");
            context.Logger.LogLine($"  Level1Status: {atom.Level1Status}, NextLevel1ReviewDate: {atom.NextLevel1ReviewDate}");
            context.Logger.LogLine($"  Level2Status: {atom.Level2Status}, NextLevel2ReviewDate: {atom.NextLevel2ReviewDate}");
            context.Logger.LogLine($"  Level3Status: {atom.Level3Status}, NextLevel3ReviewDate: {atom.NextLevel3ReviewDate}");

            // Level 1: Always check first - atoms start here or return here for review
            if (atom.Level1Status != Common.Enums.AtomLevelStatus.Completed ||
                IsLevelDueForReview(atom.NextLevel1ReviewDate, currentTime))
            {
                // Atom needs Level 1 review (either not completed yet or due for review)
                if (atom.Level1Status == Common.Enums.AtomLevelStatus.Active ||
                    atom.Level1Status == Common.Enums.AtomLevelStatus.Failed ||
                    atom.Level1Status == Common.Enums.AtomLevelStatus.Locked ||
                    IsLevelDueForReview(atom.NextLevel1ReviewDate, currentTime))
                {
                    context.Logger.LogLine($"  → Atom {atom.AtomId} is due for Level 1 review");
                    return 1;
                }
            }

            // Level 2: Only available if Level 1 is completed
            if (atom.Level1Status == Common.Enums.AtomLevelStatus.Completed)
            {
                if (atom.Level2Status != Common.Enums.AtomLevelStatus.Completed ||
                    IsLevelDueForReview(atom.NextLevel2ReviewDate, currentTime))
                {
                    // Atom needs Level 2 review (either not completed yet or due for review)
                    if (atom.Level2Status == Common.Enums.AtomLevelStatus.Active ||
                        atom.Level2Status == Common.Enums.AtomLevelStatus.Failed ||
                        IsLevelDueForReview(atom.NextLevel2ReviewDate, currentTime))
                    {
                        context.Logger.LogLine($"  → Atom {atom.AtomId} is due for Level 2 review");
                        return 2;
                    }
                }

                // Level 3: Only available if both Level 1 and Level 2 are completed
                if (atom.Level2Status == Common.Enums.AtomLevelStatus.Completed)
                {
                    if (atom.Level3Status != Common.Enums.AtomLevelStatus.Completed ||
                        IsLevelDueForReview(atom.NextLevel3ReviewDate, currentTime))
                    {
                        // Atom needs Level 3 review (either not completed yet or due for review)
                        if (atom.Level3Status == Common.Enums.AtomLevelStatus.Active ||
                            atom.Level3Status == Common.Enums.AtomLevelStatus.Failed ||
                            IsLevelDueForReview(atom.NextLevel3ReviewDate, currentTime))
                        {
                            context.Logger.LogLine($"  → Atom {atom.AtomId} is due for Level 3 review");
                            return 3;
                        }
                    }
                }
            }

            // Fallback: If no level-specific data is available, check traditional NextReviewDate
            if (string.IsNullOrEmpty(atom.NextLevel1ReviewDate) &&
                string.IsNullOrEmpty(atom.NextLevel2ReviewDate) &&
                string.IsNullOrEmpty(atom.NextLevel3ReviewDate))
            {
                if (IsAtomDueForReview(atom.NextReviewDate, currentTime))
                {
                    context.Logger.LogLine($"  → Atom {atom.AtomId} is due for Level 1 review (fallback to traditional logic)");
                    return 1; // Default to Level 1 for backward compatibility
                }
            }

            context.Logger.LogLine($"  → Atom {atom.AtomId} is not due for any level review");
            return 0; // Not due for any level
        }

        /// <summary>
        /// Checks if a specific level is due for review based on the review date.
        /// Compares only the date part (year-month-day), ignoring time.
        /// </summary>
        private bool IsLevelDueForReview(string reviewDateString, DateTime currentTime)
        {
            if (string.IsNullOrEmpty(reviewDateString))
                return false;

            if (DateTime.TryParse(reviewDateString, out var reviewDate))
            {
                // Compare only the date part, ignoring time
                return reviewDate.Date <= currentTime.Date;
            }

            return false; // If can't parse, assume not due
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
                LevelContent = new Common.Models.AtomLevelContent(),

                // Default review level (will be set by GetDueLevelForAtom)
                ReviewLevel = 1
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

            // Calculate urgency based on the specific level's review date
            var urgency = CalculateUrgencyScoreForLevel(atom);

            // Add level priority multiplier - Level 1 gets highest priority since it's required for progression
            var levelMultiplier = atom.ReviewLevel switch
            {
                1 => 1.2,   // Level 1: highest priority (required for progression)
                2 => 1.0,   // Level 2: normal priority (only after Level 1 completion)
                3 => 0.8,   // Level 3: lower priority (only after Level 2 completion)
                _ => 1.0    // Default
            };

            return importance * urgency * levelMultiplier;
        }

        /// <summary>
        /// Calculate urgency score based on the specific level's review date
        /// </summary>
        private double CalculateUrgencyScoreForLevel(ReviewAtom atom)
        {
            string reviewDate = atom.ReviewLevel switch
            {
                1 => atom.NextLevel1ReviewDate,
                2 => atom.NextLevel2ReviewDate,
                3 => atom.NextLevel3ReviewDate,
                _ => atom.NextReviewDate // Fallback to traditional date
            };

            return CalculateUrgencyScore(reviewDate);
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
