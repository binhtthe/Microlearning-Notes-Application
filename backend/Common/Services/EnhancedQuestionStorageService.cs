using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using Newtonsoft.Json;

namespace Common.Services
{
    /// <summary>
    /// Enhanced service for storing and retrieving multiple questions per atom/level
    /// Supports Level 1 multiple attempts and Level 3 difficulty swaps
    /// </summary>
    public class EnhancedQuestionStorageService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _unifiedSessionQuestionsTableName;

        public EnhancedQuestionStorageService(IAmazonDynamoDB dynamoDbClient, string tableName)
        {
            _dynamoDbClient = dynamoDbClient;
            _unifiedSessionQuestionsTableName = tableName;
        }

        /// <summary>
        /// Store a new question with enhanced metadata for multiple question support
        /// FIXED: Now uses the QuestionId from the question data to maintain consistency
        /// </summary>
        public async Task<string> StoreQuestionAsync(
            string sessionId,
            string atomId,
            int level,
            UnifiedQuestionData questionData,
            string generationReason = "initial",
            ILambdaContext context = null)
        {
            try
            {
                // Use the QuestionId from the question data to maintain consistency
                var questionId = questionData.QuestionId;

                // Create the correct primary key structure for the actual table schema
                var atomIdLevel = $"{atomId}#{level}";

                // Get next sequence number for this atom/level
                var sequenceNumber = await GetNextSequenceNumberAsync(sessionId, atomId, level, context);

                // Create enhanced question key for internal tracking (stored as attribute, not primary key)
                var questionKey = $"{sessionId}#{atomId}#{level}#{questionId}";

                // Deactivate previous active question if this is a replacement
                if (generationReason != "initial")
                {
                    await DeactivatePreviousQuestionsAsync(sessionId, atomId, level, context);
                }

                var item = new Dictionary<string, AttributeValue>
                {
                    // PRIMARY KEY: SessionId (Hash) + QuestionId (Range) - NEW schema for multi-question support
                    ["SessionId"] = new AttributeValue { S = sessionId },
                    ["QuestionId"] = new AttributeValue { S = questionId },

                    // Additional attributes
                    ["QuestionKey"] = new AttributeValue { S = questionKey }, // Internal tracking only
                    ["AtomId_Level"] = new AttributeValue { S = atomIdLevel }, // For GSI queries
                    ["AtomId"] = new AttributeValue { S = atomId },
                    ["Level"] = new AttributeValue { N = level.ToString() },
                    ["QuestionType"] = new AttributeValue { S = questionData.QuestionType ?? "unknown" },
                    ["QuestionSequence"] = new AttributeValue { N = sequenceNumber.ToString() },
                    ["GenerationReason"] = new AttributeValue { S = generationReason },
                    ["QuestionContent"] = new AttributeValue { S = questionData.Question ?? "" },
                    ["CorrectAnswer"] = new AttributeValue { S = questionData.CorrectAnswer ?? "" },
                    ["QuestionData"] = new AttributeValue { S = JsonConvert.SerializeObject(questionData) },
                    ["GeneratedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["GeneratedBy"] = new AttributeValue { S = context?.FunctionName ?? "unknown" },
                    ["IsActive"] = new AttributeValue { BOOL = true },
                    ["UsedInAttempts"] = new AttributeValue { S = JsonConvert.SerializeObject(new List<string>()) },
                    ["IsAnswered"] = new AttributeValue { BOOL = false },
                    ["TTL"] = new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddDays(30)).ToUnixTimeSeconds().ToString() }
                };

                var request = new PutItemRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(request);

                context?.Logger.LogInformation($"[EnhancedQuestionStorage] Stored question {questionId} for atom {atomId}, level {level}, sequence {sequenceNumber}, reason: {generationReason}");

                return questionId;
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error storing question: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get the active question for a specific atom/level
        /// CORRECTED: Now uses efficient GetItem with proper primary key structure
        /// </summary>
        public async Task<UnifiedSessionQuestion> GetActiveQuestionAsync(
            string sessionId,
            string atomId,
            int level,
            ILambdaContext context = null)
        {
            try
            {
                var atomIdLevel = $"{atomId}#{level}";

                // Use efficient GetItem with the correct primary key structure
                var getRequest = new GetItemRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId },
                        ["AtomId_Level"] = new AttributeValue { S = atomIdLevel }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item != null && response.Item.Count > 0)
                {
                    var question = ParseUnifiedSessionQuestion(response.Item);

                    // Check if the question is active (since we can only store one question per atom/level now)
                    if (question.IsActive)
                    {
                        return question;
                    }
                }

                context?.Logger.LogWarning($"[EnhancedQuestionStorage] No active question found for session {sessionId}, atom {atomId}, level {level}");
                return null;
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error getting active question: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get a specific question by QuestionId
        /// </summary>
        public async Task<UnifiedSessionQuestion> GetQuestionByIdAsync(
            string questionId,
            ILambdaContext context = null)
        {
            try
            {
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "QuestionId = :questionId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":questionId", new AttributeValue { S = questionId } }
                    },
                    Limit = 1
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                
                if (response.Items.Count > 0)
                {
                    return ParseUnifiedSessionQuestion(response.Items[0]);
                }

                context?.Logger.LogWarning($"[EnhancedQuestionStorage] Question not found: {questionId}");
                return null;
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error getting question by ID: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get all questions for a specific atom/level (for statistics and review)
        /// CORRECTED: With the actual table schema, there's only one question per atom/level
        /// </summary>
        public async Task<List<UnifiedSessionQuestion>> GetAllQuestionsForAtomLevelAsync(
            string sessionId,
            string atomId,
            int level,
            ILambdaContext context = null)
        {
            try
            {
                var atomIdLevel = $"{atomId}#{level}";
                var questions = new List<UnifiedSessionQuestion>();

                // Use efficient GetItem since there's only one question per atom/level
                var getRequest = new GetItemRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId },
                        ["AtomId_Level"] = new AttributeValue { S = atomIdLevel }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item != null && response.Item.Count > 0)
                {
                    questions.Add(ParseUnifiedSessionQuestion(response.Item));
                }

                return questions.OrderBy(q => q.QuestionSequence).ToList();
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error getting all questions: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Mark a question as used by an attempt and set IsAnswered = true
        /// IMPORTANT: IsAnswered is set to true whenever a user provides ANY answer,
        /// regardless of whether the answer is correct, incorrect, or partially correct.
        /// This field indicates "user has attempted the question", not "user answered correctly".
        /// FIXED: Now uses proper primary key structure (SessionId + QuestionId) for updates
        /// </summary>
        public async Task MarkQuestionAsUsedAsync(
            string questionId,
            string attemptId,
            ILambdaContext context = null)
        {
            try
            {
                // First, get the current question to update UsedInAttempts list
                var question = await GetQuestionByIdAsync(questionId, context);
                if (question == null)
                {
                    context?.Logger.LogWarning($"[EnhancedQuestionStorage] Cannot mark non-existent question as used: {questionId}");
                    return;
                }

                // Add attemptId to UsedInAttempts list if not already present
                if (!question.UsedInAttempts.Contains(attemptId))
                {
                    question.UsedInAttempts.Add(attemptId);
                }

                // Update the question in database using CORRECT primary key structure
                var updateRequest = new UpdateItemRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = question.SessionId },
                        ["QuestionId"] = new AttributeValue { S = questionId } // FIXED: Use SessionId + QuestionId primary key
                    },
                    UpdateExpression = "SET UsedInAttempts = :usedInAttempts, IsAnswered = :isAnswered, AnsweredAt = :answeredAt",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":usedInAttempts", new AttributeValue { S = JsonConvert.SerializeObject(question.UsedInAttempts) } },
                        { ":isAnswered", new AttributeValue { BOOL = true } },
                        { ":answeredAt", new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") } }
                    }
                };

                await _dynamoDbClient.UpdateItemAsync(updateRequest);

                context?.Logger.LogInformation($"[EnhancedQuestionStorage] Marked question {questionId} as used by attempt {attemptId}");
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error marking question as used: {ex.Message}");
                throw;
            }
        }

        #region Private Helper Methods

        private async Task<int> GetNextSequenceNumberAsync(string sessionId, string atomId, int level, ILambdaContext context)
        {
            try
            {
                var existingQuestions = await GetAllQuestionsForAtomLevelAsync(sessionId, atomId, level, context);
                // With the corrected schema, we can only have one question per atom/level
                // So sequence number is either 1 (new) or increment existing
                if (existingQuestions.Count == 0)
                {
                    return 1;
                }
                else
                {
                    return existingQuestions.Max(q => q.QuestionSequence) + 1;
                }
            }
            catch
            {
                return 1; // Default to 1 if error occurs
            }
        }

        private async Task DeactivatePreviousQuestionsAsync(string sessionId, string atomId, int level, ILambdaContext context)
        {
            try
            {
                // With the NEW schema, we have multiple questions per atom/level combination
                // We need to query by GSI to find all questions for this atom/level and deactivate them
                var atomIdLevel = $"{atomId}#{level}";

                var queryRequest = new QueryRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    IndexName = "AtomId_Level-QuestionSequence-index",
                    KeyConditionExpression = "AtomId_Level = :atomIdLevel",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomIdLevel", new AttributeValue { S = atomIdLevel } }
                    },
                    ProjectionExpression = "SessionId, QuestionId"
                };

                var response = await _dynamoDbClient.QueryAsync(queryRequest);

                // Deactivate each question found
                foreach (var item in response.Items)
                {
                    var questionSessionId = item["SessionId"].S;
                    var questionId = item["QuestionId"].S;

                    var updateRequest = new UpdateItemRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName,
                        Key = new Dictionary<string, AttributeValue>
                        {
                            ["SessionId"] = new AttributeValue { S = questionSessionId },
                            ["QuestionId"] = new AttributeValue { S = questionId } // NEW primary key structure
                        },
                        UpdateExpression = "SET IsActive = :isActive",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":isActive", new AttributeValue { BOOL = false } }
                        },
                        ConditionExpression = "attribute_exists(SessionId)"
                    };

                    try
                    {
                        await _dynamoDbClient.UpdateItemAsync(updateRequest);
                        context?.Logger.LogInformation($"[EnhancedQuestionStorage] Deactivated question {questionId} for atom {atomId}, level {level}");
                    }
                    catch (ConditionalCheckFailedException)
                    {
                        // Question doesn't exist - this is fine
                        context?.Logger.LogInformation($"[EnhancedQuestionStorage] Question {questionId} already removed");
                    }
                }
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error deactivating previous questions: {ex.Message}");
                // Don't throw - this is not critical
            }
        }

        private UnifiedSessionQuestion ParseUnifiedSessionQuestion(Dictionary<string, AttributeValue> item)
        {
            // Parse UsedInAttempts - handle both JSON string format (new) and string set format (legacy)
            List<string> usedInAttempts = new List<string>();
            if (item.ContainsKey("UsedInAttempts"))
            {
                var usedInAttemptsAttr = item["UsedInAttempts"];
                if (usedInAttemptsAttr.S != null)
                {
                    // New JSON string format
                    try
                    {
                        usedInAttempts = JsonConvert.DeserializeObject<List<string>>(usedInAttemptsAttr.S) ?? new List<string>();
                    }
                    catch
                    {
                        usedInAttempts = new List<string>();
                    }
                }
                else if (usedInAttemptsAttr.SS != null)
                {
                    // Legacy string set format
                    usedInAttempts = usedInAttemptsAttr.SS;
                }
            }

            return new UnifiedSessionQuestion
            {
                SessionId = item.GetValueOrDefault("SessionId")?.S ?? "",
                QuestionKey = item.GetValueOrDefault("QuestionKey")?.S ?? "",
                QuestionId = item.GetValueOrDefault("QuestionId")?.S ?? "",
                AtomId = item.GetValueOrDefault("AtomId")?.S ?? "",
                Level = item.ContainsKey("Level") ? int.Parse(item["Level"].N) : 1,
                AtomId_Level = item.GetValueOrDefault("AtomId_Level")?.S ?? "",
                QuestionType = item.GetValueOrDefault("QuestionType")?.S ?? "",
                QuestionSequence = item.ContainsKey("QuestionSequence") ? int.Parse(item["QuestionSequence"].N) : 1,
                GenerationReason = item.GetValueOrDefault("GenerationReason")?.S ?? "initial",
                QuestionContent = item.GetValueOrDefault("QuestionContent")?.S ?? "",
                CorrectAnswer = item.GetValueOrDefault("CorrectAnswer")?.S ?? "",
                QuestionData = item.GetValueOrDefault("QuestionData")?.S ?? "",
                GeneratedAt = item.ContainsKey("GeneratedAt") ? DateTime.Parse(item["GeneratedAt"].S) : DateTime.UtcNow,
                GeneratedBy = item.GetValueOrDefault("GeneratedBy")?.S ?? "",
                IsActive = item.GetValueOrDefault("IsActive")?.BOOL ?? false,
                UsedInAttempts = usedInAttempts,
                IsAnswered = item.GetValueOrDefault("IsAnswered")?.BOOL ?? false,
                AnsweredAt = item.ContainsKey("AnsweredAt") ? DateTime.Parse(item["AnsweredAt"].S) : null,
                TTL = item.ContainsKey("TTL") ? long.Parse(item["TTL"].N) : 0
            };
        }

        /// <summary>
        /// Migration helper: Get question by legacy AtomId_Level key for backward compatibility
        /// </summary>
        public async Task<UnifiedSessionQuestion> GetQuestionByLegacyKeyAsync(
            string sessionId,
            string atomId,
            int level,
            ILambdaContext context = null)
        {
            try
            {
                var atomIdLevel = $"{atomId}#{level}";

                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "SessionId = :sessionId AND AtomId_Level = :atomIdLevel",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":sessionId", new AttributeValue { S = sessionId } },
                        { ":atomIdLevel", new AttributeValue { S = atomIdLevel } }
                    },
                    Limit = 1
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);

                if (response.Items.Count > 0)
                {
                    return ParseUnifiedSessionQuestion(response.Items[0]);
                }

                return null;
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error getting question by legacy key: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Get question statistics for analytics and reporting
        /// </summary>
        public async Task<QuestionStorageStats> GetQuestionStatsAsync(
            string sessionId,
            string atomId,
            int level,
            ILambdaContext context = null)
        {
            try
            {
                var allQuestions = await GetAllQuestionsForAtomLevelAsync(sessionId, atomId, level, context);

                return new QuestionStorageStats
                {
                    TotalQuestions = allQuestions.Count,
                    ActiveQuestions = allQuestions.Count(q => q.IsActive),
                    AnsweredQuestions = allQuestions.Count(q => q.IsAnswered),
                    QuestionTypes = allQuestions.GroupBy(q => q.QuestionType).ToDictionary(g => g.Key, g => g.Count()),
                    GenerationReasons = allQuestions.GroupBy(q => q.GenerationReason).ToDictionary(g => g.Key, g => g.Count()),
                    TotalAttempts = allQuestions.Sum(q => q.UsedInAttempts.Count),
                    FirstGenerated = allQuestions.Any() ? allQuestions.Min(q => q.GeneratedAt) : DateTime.MinValue,
                    LastGenerated = allQuestions.Any() ? allQuestions.Max(q => q.GeneratedAt) : DateTime.MinValue
                };
            }
            catch (Exception ex)
            {
                context?.Logger.LogError($"[EnhancedQuestionStorage] Error getting question stats: {ex.Message}");
                return new QuestionStorageStats();
            }
        }

        #endregion
    }

    /// <summary>
    /// Statistics about question storage for a specific atom/level
    /// </summary>
    public class QuestionStorageStats
    {
        public int TotalQuestions { get; set; }
        public int ActiveQuestions { get; set; }
        public int AnsweredQuestions { get; set; }
        public Dictionary<string, int> QuestionTypes { get; set; } = new Dictionary<string, int>();
        public Dictionary<string, int> GenerationReasons { get; set; } = new Dictionary<string, int>();
        public int TotalAttempts { get; set; }
        public DateTime FirstGenerated { get; set; }
        public DateTime LastGenerated { get; set; }
    }
}
