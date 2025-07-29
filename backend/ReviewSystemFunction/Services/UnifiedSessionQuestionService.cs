using System;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using System.Text.Json;
using System.Collections.Generic;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for managing unified session questions in DynamoDB
    /// Handles storage, retrieval, and updates of generated questions
    /// </summary>
    public class UnifiedSessionQuestionService : IUnifiedSessionQuestionService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _tableName;

        public UnifiedSessionQuestionService(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _tableName = Environment.GetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE") ?? "UnifiedSessionQuestions";
        }

        /// <summary>
        /// Store a generated question in DynamoDB
        /// </summary>
        public async Task<bool> StoreQuestionAsync(UnifiedSessionQuestion question, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[QuestionService] Storing question for session {question.SessionId}, atom {question.AtomId}, level {question.Level}");

                // Set TTL and generate composite key for table schema
                question.SetTTL();
                var atomIdLevel = $"{question.AtomId}#{question.Level}";

                var item = new Dictionary<string, AttributeValue>
                {
                    ["SessionId"] = new AttributeValue { S = question.SessionId ?? "unknown" },
                    ["AtomId_Level"] = new AttributeValue { S = atomIdLevel },
                    ["AtomId"] = new AttributeValue { S = question.AtomId ?? "unknown" },
                    ["Level"] = new AttributeValue { N = question.Level.ToString() },
                    ["QuestionId"] = new AttributeValue { S = question.QuestionId ?? Guid.NewGuid().ToString() },
                    ["QuestionType"] = new AttributeValue { S = question.QuestionType ?? "unknown" },
                    ["QuestionContent"] = new AttributeValue { S = question.QuestionContent ?? "No content" },
                    ["CorrectAnswer"] = new AttributeValue { S = question.CorrectAnswer ?? "No specific answer" },
                    ["QuestionData"] = new AttributeValue { S = question.QuestionData ?? "{}" },
                    ["GeneratedAt"] = new AttributeValue { S = question.GeneratedAt.ToString("O") },
                    ["UserId"] = new AttributeValue { S = question.UserId ?? "unknown" },
                    ["GeneratedBy"] = new AttributeValue { S = question.GeneratedBy ?? "unknown" },
                    ["TTL"] = new AttributeValue { N = question.TTL.ToString() },
                    ["IsAnswered"] = new AttributeValue { BOOL = question.IsAnswered }
                };

                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(request);
                context.Logger.LogInformation($"[QuestionService] Successfully stored question {question.QuestionId}");
                return true;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionService] Error storing question: {ex.Message}");
                context.Logger.LogError($"[QuestionService] Stack trace: {ex.StackTrace}");
                return false;
            }
        }

        /// <summary>
        /// Retrieve a question by session, atom, and level
        /// </summary>
        public async Task<QuestionRetrievalResult> GetQuestionAsync(string sessionId, string atomId, int level, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[QuestionService] Retrieving question for session {sessionId}, atom {atomId}, level {level}");

                var atomIdLevel = $"{atomId}#{level}";

                var request = new GetItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId },
                        ["AtomId_Level"] = new AttributeValue { S = atomIdLevel }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(request);

                if (!response.IsItemSet || response.Item.Count == 0)
                {
                    context.Logger.LogInformation($"[QuestionService] No question found for session {sessionId}, atom {atomId}, level {level}");
                    return new QuestionRetrievalResult
                    {
                        Found = false,
                        ErrorMessage = "Question not found"
                    };
                }

                var question = new UnifiedSessionQuestion
                {
                    QuestionKey = atomIdLevel, // Use the composite key we generated
                    SessionId = response.Item["SessionId"].S,
                    AtomId = response.Item["AtomId"].S,
                    Level = int.Parse(response.Item["Level"].N),
                    QuestionId = response.Item["QuestionId"].S,
                    QuestionType = response.Item["QuestionType"].S,
                    QuestionContent = response.Item["QuestionContent"].S,
                    CorrectAnswer = response.Item["CorrectAnswer"].S,
                    QuestionData = response.Item["QuestionData"].S,
                    GeneratedAt = DateTime.Parse(response.Item["GeneratedAt"].S),
                    UserId = response.Item["UserId"].S,
                    GeneratedBy = response.Item["GeneratedBy"].S,
                    TTL = long.Parse(response.Item["TTL"].N),
                    IsAnswered = response.Item["IsAnswered"].BOOL ?? false
                };

                // Check for optional answered fields
                if (response.Item.ContainsKey("AnsweredAt") && !string.IsNullOrEmpty(response.Item["AnsweredAt"].S))
                {
                    question.AnsweredAt = DateTime.Parse(response.Item["AnsweredAt"].S);
                }

                if (response.Item.ContainsKey("UserAnswer"))
                {
                    question.UserAnswer = response.Item["UserAnswer"].S;
                }

                if (response.Item.ContainsKey("WasCorrect"))
                {
                    question.WasCorrect = response.Item["WasCorrect"].BOOL;
                }

                if (response.Item.ContainsKey("Score"))
                {
                    question.Score = int.Parse(response.Item["Score"].N);
                }

                if (response.Item.ContainsKey("ResponseTimeMs"))
                {
                    question.ResponseTimeMs = int.Parse(response.Item["ResponseTimeMs"].N);
                }

                context.Logger.LogInformation($"[QuestionService] Successfully retrieved question {question.QuestionId}");
                return new QuestionRetrievalResult
                {
                    Found = true,
                    Question = question
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionService] Error retrieving question: {ex.Message}");
                return new QuestionRetrievalResult
                {
                    Found = false,
                    ErrorMessage = ex.Message
                };
            }
        }

        /// <summary>
        /// Get the active question for a specific atom and level
        /// Uses GSI to query by AtomId_Level and filters for IsActive = true
        /// </summary>
        public async Task<UnifiedSessionQuestion> GetActiveQuestionAsync(string sessionId, string atomId, int level, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[QuestionService] Getting active question for session {sessionId}, atom {atomId}, level {level}");

                var atomIdLevel = $"{atomId}#{level}";

                // Use GSI to query by AtomId_Level and filter for active questions
                var queryRequest = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "AtomId_Level-QuestionSequence-index",
                    KeyConditionExpression = "AtomId_Level = :atomIdLevel",
                    FilterExpression = "IsActive = :isActive AND SessionId = :sessionId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomIdLevel", new AttributeValue { S = atomIdLevel } },
                        { ":isActive", new AttributeValue { BOOL = true } },
                        { ":sessionId", new AttributeValue { S = sessionId } }
                    },
                    ScanIndexForward = false, // Get most recent first
                    Limit = 1
                };

                var response = await _dynamoDbClient.QueryAsync(queryRequest);

                if (response.Items == null || response.Items.Count == 0)
                {
                    context.Logger.LogInformation($"[QuestionService] No active question found for session {sessionId}, atom {atomId}, level {level}");
                    return null;
                }

                var item = response.Items[0];
                var question = new UnifiedSessionQuestion
                {
                    QuestionKey = item.ContainsKey("QuestionKey") ? item["QuestionKey"].S : atomIdLevel,
                    SessionId = item["SessionId"].S,
                    AtomId = item["AtomId"].S,
                    Level = int.Parse(item["Level"].N),
                    QuestionId = item["QuestionId"].S,
                    QuestionType = item["QuestionType"].S,
                    QuestionContent = item["QuestionContent"].S,
                    CorrectAnswer = item["CorrectAnswer"].S,
                    QuestionData = item["QuestionData"].S,
                    GeneratedAt = DateTime.Parse(item["GeneratedAt"].S),
                    UserId = item.ContainsKey("UserId") ? item["UserId"].S : "unknown",
                    GeneratedBy = item.ContainsKey("GeneratedBy") ? item["GeneratedBy"].S : "unknown",
                    TTL = item.ContainsKey("TTL") ? long.Parse(item["TTL"].N) : 0,
                    IsAnswered = item.ContainsKey("IsAnswered") ? (item["IsAnswered"].BOOL ?? false) : false,
                    QuestionSequence = item.ContainsKey("QuestionSequence") ? int.Parse(item["QuestionSequence"].N) : 1
                };

                // Check for optional answered fields
                if (item.ContainsKey("AnsweredAt") && !string.IsNullOrEmpty(item["AnsweredAt"].S))
                {
                    question.AnsweredAt = DateTime.Parse(item["AnsweredAt"].S);
                }

                if (item.ContainsKey("UserAnswer"))
                {
                    question.UserAnswer = item["UserAnswer"].S;
                }

                if (item.ContainsKey("WasCorrect"))
                {
                    question.WasCorrect = item["WasCorrect"].BOOL;
                }

                if (item.ContainsKey("Score"))
                {
                    question.Score = int.Parse(item["Score"].N);
                }

                if (item.ContainsKey("ResponseTimeMs"))
                {
                    question.ResponseTimeMs = int.Parse(item["ResponseTimeMs"].N);
                }

                context.Logger.LogInformation($"[QuestionService] Found active question {question.QuestionId} for session {sessionId}, atom {atomId}, level {level}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionService] Error getting active question: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Update a question with the user's answer and evaluation result
        /// FIXED: Now uses correct primary key (SessionId + QuestionId) instead of (SessionId + AtomId_Level)
        /// </summary>
        public async Task<bool> StoreAnswerAsync(StoreQuestionAnswerRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[QuestionService] Storing answer for session {request.SessionId}, atom {request.AtomId}, level {request.Level}");

                // First, find the active question for this atom/level to get the QuestionId
                var activeQuestion = await GetActiveQuestionAsync(request.SessionId, request.AtomId, request.Level, context);
                if (activeQuestion == null)
                {
                    context.Logger.LogError($"[QuestionService] No active question found for session {request.SessionId}, atom {request.AtomId}, level {request.Level}");
                    return false;
                }

                // Use the correct primary key: SessionId + QuestionId
                var updateRequest = new UpdateItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = request.SessionId },
                        ["QuestionId"] = new AttributeValue { S = activeQuestion.QuestionId }
                    },
                    UpdateExpression = "SET IsAnswered = :answered, AnsweredAt = :answeredAt, UserAnswer = :userAnswer, WasCorrect = :wasCorrect, Score = :score, ResponseTimeMs = :responseTime",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":answered"] = new AttributeValue { BOOL = true },
                        [":answeredAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("O") },
                        [":userAnswer"] = new AttributeValue { S = request.UserAnswer },
                        [":wasCorrect"] = new AttributeValue { BOOL = request.WasCorrect },
                        [":score"] = new AttributeValue { N = request.Score.ToString() },
                        [":responseTime"] = new AttributeValue { N = request.ResponseTimeMs.ToString() }
                    }
                };

                await _dynamoDbClient.UpdateItemAsync(updateRequest);
                context.Logger.LogInformation($"[QuestionService] Successfully stored answer for question {activeQuestion.QuestionId} in session {request.SessionId}");
                return true;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionService] Error storing answer: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Delete a question (used when regenerating)
        /// </summary>
        public async Task<bool> DeleteQuestionAsync(string sessionId, string atomId, int level, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[QuestionService] Deleting question for session {sessionId}, atom {atomId}, level {level}");

                var questionKey = UnifiedSessionQuestion.GenerateQuestionKey(sessionId, atomId, level);

                var request = new DeleteItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["QuestionKey"] = new AttributeValue { S = questionKey }
                    }
                };

                await _dynamoDbClient.DeleteItemAsync(request);
                context.Logger.LogInformation($"[QuestionService] Successfully deleted question for key {questionKey}");
                return true;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionService] Error deleting question: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Check if a question exists for the given session, atom, and level
        /// </summary>
        public async Task<bool> QuestionExistsAsync(string sessionId, string atomId, int level, ILambdaContext context)
        {
            try
            {
                var result = await GetQuestionAsync(sessionId, atomId, level, context);
                return result.Found;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[QuestionService] Error checking question existence: {ex.Message}");
                return false;
            }
        }
    }
}
