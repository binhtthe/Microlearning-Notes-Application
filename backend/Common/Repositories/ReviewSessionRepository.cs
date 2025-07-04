using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Common.Repositories
{
    /// <summary>
    /// Repository implementation for managing review session data and question history
    /// </summary>
    public class ReviewSessionRepository : IReviewSessionRepository
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly string _questionHistoryTableName;
        private readonly string _sessionProgressTableName;
        private readonly string _level1ResponsesTableName;
        private readonly string _atomAttemptsTableName;
        private readonly string _unifiedReviewSessionsTableName;

        public ReviewSessionRepository(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient ?? throw new ArgumentNullException(nameof(dynamoDbClient));
            _questionHistoryTableName = Environment.GetEnvironmentVariable("QUESTION_HISTORY_TABLE_NAME") ?? "QuestionHistory";
            _sessionProgressTableName = Environment.GetEnvironmentVariable("SESSION_PROGRESS_TABLE_NAME") ?? "SessionProgress";
            _level1ResponsesTableName = Environment.GetEnvironmentVariable("LEVEL1_RESPONSES_TABLE_NAME") ?? "Level1Responses";
            _atomAttemptsTableName = Environment.GetEnvironmentVariable("ATOM_ATTEMPTS_TABLE_NAME") ?? "AtomAttempts";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
        }

        public async Task SaveQuestionHistoryAsync(QuestionHistory questionHistory, ILambdaContext context)
        {
            try
            {
                var item = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = questionHistory.AtomId },
                    ["HistoryId"] = new AttributeValue { S = questionHistory.HistoryId },
                    ["Level"] = new AttributeValue { N = questionHistory.Level.ToString() },
                    ["QuestionType"] = new AttributeValue { S = questionHistory.QuestionType },
                    ["QuestionText"] = new AttributeValue { S = questionHistory.QuestionText },
                    ["Timestamp"] = new AttributeValue { S = questionHistory.Timestamp },
                    ["SessionDate"] = new AttributeValue { S = questionHistory.SessionDate },
                    ["TTL"] = new AttributeValue { N = questionHistory.TTL.ToString() }
                };

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = _questionHistoryTableName,
                    Item = item
                });

                context.Logger.LogInformation($"Saved question history for atom {questionHistory.AtomId}, type: {questionHistory.QuestionType}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error saving question history: {ex.Message}");
                throw;
            }
        }

        public async Task<List<string>> GetRecentQuestionTypesAsync(string atomId, int level, int limit, ILambdaContext context)
        {
            try
            {
                var queryRequest = new QueryRequest
                {
                    TableName = _questionHistoryTableName,
                    KeyConditionExpression = "AtomId = :atomId",
                    FilterExpression = "#level = :level",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#level"] = "Level"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = atomId },
                        [":level"] = new AttributeValue { N = level.ToString() }
                    },
                    ScanIndexForward = false, // Get most recent first
                    Limit = limit
                };

                var response = await _dynamoDbClient.QueryAsync(queryRequest);
                
                return response.Items?
                    .Select(item => item.GetValueOrDefault("QuestionType")?.S)
                    .Where(qt => !string.IsNullOrEmpty(qt))
                    .ToList() ?? new List<string>();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting recent question types: {ex.Message}");
                return new List<string>();
            }
        }

        public async Task<string> GetLastQuestionTypeAsync(string atomId, int level, ILambdaContext context)
        {
            var recentTypes = await GetRecentQuestionTypesAsync(atomId, level, 1, context);
            return recentTypes.FirstOrDefault();
        }

        public async Task<GetQuestionHistoryResponse> GetQuestionHistoryAsync(GetQuestionHistoryRequest request, ILambdaContext context)
        {
            try
            {
                var queryRequest = new QueryRequest
                {
                    TableName = _questionHistoryTableName,
                    KeyConditionExpression = "AtomId = :atomId",
                    FilterExpression = "#level = :level",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#level"] = "Level"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":atomId"] = new AttributeValue { S = request.AtomId },
                        [":level"] = new AttributeValue { N = request.Level.ToString() }
                    },
                    ScanIndexForward = false,
                    Limit = request.Limit
                };

                var response = await _dynamoDbClient.QueryAsync(queryRequest);
                
                var history = response.Items?.Select(item => new QuestionHistoryItem
                {
                    QuestionType = item.GetValueOrDefault("QuestionType")?.S ?? "",
                    QuestionText = item.GetValueOrDefault("QuestionText")?.S ?? "",
                    Timestamp = item.GetValueOrDefault("Timestamp")?.S ?? "",
                    SessionDate = item.GetValueOrDefault("SessionDate")?.S ?? ""
                }).ToList() ?? new List<QuestionHistoryItem>();

                return new GetQuestionHistoryResponse
                {
                    AtomId = request.AtomId,
                    Level = request.Level,
                    History = history
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting question history: {ex.Message}");
                return new GetQuestionHistoryResponse
                {
                    AtomId = request.AtomId,
                    Level = request.Level,
                    History = new List<QuestionHistoryItem>()
                };
            }
        }

        public async Task CleanupOldQuestionHistoryAsync(int daysToKeep, ILambdaContext context)
        {
            // This would be implemented as a scheduled cleanup job
            // For now, we rely on TTL for automatic cleanup
            context.Logger.LogInformation($"Question history cleanup relies on TTL (30 days)");
            await Task.CompletedTask;
        }

        public async Task UpdateLevel1SessionProgressAsync(string sessionId, Level1SessionProgress progress, ILambdaContext context)
        {
            try
            {
                // Use a separate table for Level 1 session progress to avoid conflicts
                var level1ProgressTableName = Environment.GetEnvironmentVariable("LEVEL1_PROGRESS_TABLE_NAME") ?? "Level1SessionProgress";

                // Create the item for PutItem (simpler approach)
                var item = new Dictionary<string, AttributeValue>
                {
                    ["SessionId"] = new AttributeValue { S = sessionId },
                    ["CurrentAtomIndex"] = new AttributeValue { N = progress.CurrentAtomIndex.ToString() },
                    ["TotalAtoms"] = new AttributeValue { N = progress.TotalAtoms.ToString() },
                    ["CompletedAtoms"] = new AttributeValue { N = progress.CompletedAtoms.ToString() },
                    ["CorrectAnswers"] = new AttributeValue { N = progress.CorrectAnswers.ToString() },
                    ["TotalAnswers"] = new AttributeValue { N = progress.TotalAnswers.ToString() },
                    ["UpdatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ") },
                    ["TTL"] = new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddDays(7)).ToUnixTimeSeconds().ToString() }
                };

                // Try to create the table if it doesn't exist
                await EnsureLevel1ProgressTableExistsAsync(level1ProgressTableName, context);

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = level1ProgressTableName,
                    Item = item
                });

                context.Logger.LogInformation($"Updated Level 1 session progress for session {sessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error updating Level 1 session progress: {ex.Message}");
                context.Logger.LogError($"Stack trace: {ex.StackTrace}");

                // Fallback: Try to use the original SessionProgress table with a different approach
                try
                {
                    context.Logger.LogInformation($"Attempting fallback to SessionProgress table for session {sessionId}");
                    await UpdateLevel1SessionProgressFallbackAsync(sessionId, progress, context);
                }
                catch (Exception fallbackEx)
                {
                    context.Logger.LogError($"Fallback also failed: {fallbackEx.Message}");
                    // Don't throw - session progress update is not critical for the main flow
                }
            }
        }

        public async Task<Level1SessionProgress> GetLevel1SessionProgressAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var level1ProgressTableName = Environment.GetEnvironmentVariable("LEVEL1_PROGRESS_TABLE_NAME") ?? "Level1SessionProgress";

                var response = await _dynamoDbClient.GetItemAsync(new GetItemRequest
                {
                    TableName = level1ProgressTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["SessionId"] = new AttributeValue { S = sessionId }
                    }
                });

                if (!response.IsItemSet)
                {
                    return new Level1SessionProgress();
                }

                return new Level1SessionProgress
                {
                    CurrentAtomIndex = int.Parse(response.Item.GetValueOrDefault("CurrentAtomIndex")?.N ?? "0"),
                    TotalAtoms = int.Parse(response.Item.GetValueOrDefault("TotalAtoms")?.N ?? "0"),
                    CompletedAtoms = int.Parse(response.Item.GetValueOrDefault("CompletedAtoms")?.N ?? "0"),
                    CorrectAnswers = int.Parse(response.Item.GetValueOrDefault("CorrectAnswers")?.N ?? "0"),
                    TotalAnswers = int.Parse(response.Item.GetValueOrDefault("TotalAnswers")?.N ?? "0")
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 1 session progress: {ex.Message}");
                context.Logger.LogError($"Stack trace: {ex.StackTrace}");
                return new Level1SessionProgress();
            }
        }

        public async Task SaveLevel1ResponseAsync(string sessionId, string atomId, SubmitLevel1ResponseRequest response, ILambdaContext context)
        {
            try
            {
                var responseId = Guid.NewGuid().ToString();
                var timestamp = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ");

                var item = new Dictionary<string, AttributeValue>
                {
                    ["ResponseId"] = new AttributeValue { S = responseId },
                    ["SessionId"] = new AttributeValue { S = sessionId },
                    ["AtomId"] = new AttributeValue { S = atomId },
                    ["UserAnswer"] = new AttributeValue { S = response.UserAnswer ?? "" },
                    ["SelectedOption"] = new AttributeValue { S = response.SelectedOption ?? "" },
                    ["ResponseTimeMs"] = new AttributeValue { N = response.ResponseTimeMs.ToString() },
                    ["RequestedHint"] = new AttributeValue { BOOL = response.RequestedHint },
                    ["Notes"] = new AttributeValue { S = response.Notes ?? "" },
                    ["Timestamp"] = new AttributeValue { S = timestamp },
                    ["TTL"] = new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddDays(90)).ToUnixTimeSeconds().ToString() }
                };

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = _level1ResponsesTableName,
                    Item = item
                });

                context.Logger.LogInformation($"Saved Level 1 response for session {sessionId}, atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error saving Level 1 response: {ex.Message}");
                throw;
            }
        }

        public async Task<Level1SessionAnalyticsResponse> GetLevel1SessionAnalyticsAsync(string sessionId, ILambdaContext context)
        {
            // This would implement comprehensive analytics
            // For now, return basic analytics
            context.Logger.LogInformation($"Getting Level 1 analytics for session {sessionId}");

            return new Level1SessionAnalyticsResponse
            {
                SessionId = sessionId,
                Progress = await GetLevel1SessionProgressAsync(sessionId, context),
                Performance = new Level1PerformanceMetrics(),
                AtomResults = new List<Level1AtomResult>(),
                TimingAnalysis = new Dictionary<string, object>(),
                AccuracyTrends = new Dictionary<string, object>(),
                Insights = new List<string> { "Session analytics available" },
                Recommendations = new List<string> { "Continue practicing" },
                OverallAssessment = "Good progress in Level 1 review"
            };
        }

        // Strategy 3 Implementation Methods

        public async Task<int> GetAtomAttemptCountAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Strategy3] Getting attempt count for session: {sessionId}, atom: {atomId}");

                // First, check if the table exists and has the right structure
                await EnsureAtomAttemptsTableExistsAsync(context);

                // Use a safer approach - scan with filter instead of query if table structure is uncertain
                var scanRequest = new ScanRequest
                {
                    TableName = _atomAttemptsTableName,
                    FilterExpression = "SessionId = :sessionId AND AtomId = :atomId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":sessionId"] = new AttributeValue { S = sessionId },
                        [":atomId"] = new AttributeValue { S = atomId }
                    },
                    Select = "COUNT"
                };

                context.Logger.LogInformation($"[Strategy3] Executing scan for attempt count - Session: {sessionId}, Atom: {atomId}");
                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                var count = response.Count ?? 0;

                context.Logger.LogInformation($"[Strategy3] Found {count} attempts for atom {atomId} in session {sessionId}");
                return count;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Strategy3] Error getting attempt count: {ex.Message}");
                context.Logger.LogError($"[Strategy3] Stack trace: {ex.StackTrace}");
                
                // Log table information for debugging
                try
                {
                    var tableInfo = await _dynamoDbClient.DescribeTableAsync(_atomAttemptsTableName);
                    context.Logger.LogInformation($"[Strategy3] Table {_atomAttemptsTableName} exists with status: {tableInfo.Table.TableStatus}");
                    context.Logger.LogInformation($"[Strategy3] Key schema: {string.Join(", ", tableInfo.Table.KeySchema.Select(k => $"{k.AttributeName}:{k.KeyType}"))}");
                }
                catch (Exception tableEx)
                {
                    context.Logger.LogError($"[Strategy3] Table does not exist or cannot be accessed: {tableEx.Message}");
                }
                
                return 0; // Default to 0 attempts on error
            }
        }

        public async Task SaveAtomAttemptAsync(AtomAttempt attempt, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Strategy3] Saving attempt for session: {attempt.SessionId}, atom: {attempt.AtomId}");

                // Ensure table exists first
                await EnsureAtomAttemptsTableExistsAsync(context);

                // Create a unique ID for this specific attempt
                var attemptId = $"{attempt.SessionId}#{attempt.AtomId}#{attempt.AttemptNumber}#{DateTime.UtcNow:yyyyMMddHHmmssffff}";
                
                var item = new Dictionary<string, AttributeValue>
                {
                    ["AttemptId"] = new AttributeValue { S = attemptId }, // Primary key
                    ["SessionId"] = new AttributeValue { S = attempt.SessionId },
                    ["AtomId"] = new AttributeValue { S = attempt.AtomId },
                    ["AttemptNumber"] = new AttributeValue { N = attempt.AttemptNumber.ToString() },
                    ["UserAnswer"] = new AttributeValue { S = attempt.UserAnswer ?? "" },
                    ["QuestionType"] = new AttributeValue { S = attempt.QuestionType ?? "" },
                    ["IsCorrect"] = new AttributeValue { BOOL = attempt.IsCorrect },
                    ["ResponseTimeMs"] = new AttributeValue { N = attempt.ResponseTimeMs.ToString() },
                    ["RequestedHint"] = new AttributeValue { BOOL = attempt.RequestedHint },
                    ["Timestamp"] = new AttributeValue { S = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["Notes"] = new AttributeValue { S = attempt.Notes ?? "" },
                    ["TTL"] = new AttributeValue { N = attempt.TTL.ToString() }
                };

                context.Logger.LogInformation($"[Strategy3] Putting item to table {_atomAttemptsTableName} with AttemptId: {attemptId}");
                
                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = _atomAttemptsTableName,
                    Item = item
                });

                context.Logger.LogInformation($"[Strategy3] Successfully saved attempt for atom {attempt.AtomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Strategy3] Error saving attempt: {ex.Message}");
                context.Logger.LogError($"[Strategy3] Stack trace: {ex.StackTrace}");
                
                // Try to create the table if it doesn't exist
                try
                {
                    await CreateAtomAttemptsTableAsync(context);
                    context.Logger.LogInformation($"[Strategy3] Created table {_atomAttemptsTableName}, retrying save operation");
                    
                    // Retry the save operation once
                    var attemptId = $"{attempt.SessionId}#{attempt.AtomId}#{attempt.AttemptNumber}#{DateTime.UtcNow:yyyyMMddHHmmssffff}";
                    var item = new Dictionary<string, AttributeValue>
                    {
                        ["AttemptId"] = new AttributeValue { S = attemptId },
                        ["SessionId"] = new AttributeValue { S = attempt.SessionId },
                        ["AtomId"] = new AttributeValue { S = attempt.AtomId },
                        ["AttemptNumber"] = new AttributeValue { N = attempt.AttemptNumber.ToString() },
                        ["UserAnswer"] = new AttributeValue { S = attempt.UserAnswer ?? "" },
                        ["QuestionType"] = new AttributeValue { S = attempt.QuestionType ?? "" },
                        ["IsCorrect"] = new AttributeValue { BOOL = attempt.IsCorrect },
                        ["ResponseTimeMs"] = new AttributeValue { N = attempt.ResponseTimeMs.ToString() },
                        ["RequestedHint"] = new AttributeValue { BOOL = attempt.RequestedHint },
                        ["Timestamp"] = new AttributeValue { S = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                        ["Notes"] = new AttributeValue { S = attempt.Notes ?? "" },
                        ["TTL"] = new AttributeValue { N = attempt.TTL.ToString() }
                    };
                    
                    await _dynamoDbClient.PutItemAsync(new PutItemRequest
                    {
                        TableName = _atomAttemptsTableName,
                        Item = item
                    });
                    
                    context.Logger.LogInformation($"[Strategy3] Successfully saved attempt after table creation");
                }
                catch (Exception retryEx)
                {
                    context.Logger.LogError($"[Strategy3] Failed to create table or retry save: {retryEx.Message}");
                    throw new InvalidOperationException($"Could not save attempt after table creation attempt: {retryEx.Message}", ex);
                }
            }
        }

        // Helper method to ensure table exists
        private async Task EnsureAtomAttemptsTableExistsAsync(ILambdaContext context)
        {
            try
            {
                await _dynamoDbClient.DescribeTableAsync(_atomAttemptsTableName);
                context.Logger.LogInformation($"[Strategy3] Table {_atomAttemptsTableName} exists");
            }
            catch (Amazon.DynamoDBv2.Model.ResourceNotFoundException)
            {
                context.Logger.LogWarning($"[Strategy3] Table {_atomAttemptsTableName} does not exist, will be created on first write");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Strategy3] Error checking table existence: {ex.Message}");
            }
        }
        
        // Helper method to create table if needed
        private async Task CreateAtomAttemptsTableAsync(ILambdaContext context)
        {
            try
            {
                var createRequest = new CreateTableRequest
                {
                    TableName = _atomAttemptsTableName,
                    AttributeDefinitions = new List<AttributeDefinition>
                    {
                        new AttributeDefinition
                        {
                            AttributeName = "AttemptId",
                            AttributeType = ScalarAttributeType.S
                        }
                    },
                    KeySchema = new List<KeySchemaElement>
                    {
                        new KeySchemaElement
                        {
                            AttributeName = "AttemptId",
                            KeyType = KeyType.HASH
                        }
                    },
                    BillingMode = BillingMode.PAY_PER_REQUEST
                };
                
                await _dynamoDbClient.CreateTableAsync(createRequest);
                
                // Wait for table to be active
                var maxWaitTime = TimeSpan.FromMinutes(2);
                var startTime = DateTime.UtcNow;
                
                while (DateTime.UtcNow - startTime < maxWaitTime)
                {
                    try
                    {
                        var tableStatus = await _dynamoDbClient.DescribeTableAsync(_atomAttemptsTableName);
                        if (tableStatus.Table.TableStatus == TableStatus.ACTIVE)
                        {
                            context.Logger.LogInformation($"[Strategy3] Table {_atomAttemptsTableName} is now active");
                            break;
                        }
                        await Task.Delay(5000); // Wait 5 seconds before checking again
                    }
                    catch
                    {
                        await Task.Delay(5000);
                    }
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Strategy3] Error creating table: {ex.Message}");
                throw;
            }
        }
        
        public async Task<List<AtomAttempt>> GetAtomAttemptsAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Strategy3] Getting all attempts for session: {sessionId}, atom: {atomId}");

                var queryRequest = new QueryRequest
                {
                    TableName = _atomAttemptsTableName,
                    KeyConditionExpression = "SessionId = :sessionId AND AtomId = :atomId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":sessionId"] = new AttributeValue { S = sessionId },
                        [":atomId"] = new AttributeValue { S = atomId }
                    },
                    ScanIndexForward = true // Get attempts in chronological order
                };

                var response = await _dynamoDbClient.QueryAsync(queryRequest);
                var attempts = new List<AtomAttempt>();

                foreach (var item in response.Items)
                {
                    attempts.Add(new AtomAttempt
                    {
                        SessionId = item.GetValueOrDefault("SessionId")?.S ?? "",
                        AtomId = item.GetValueOrDefault("AtomId")?.S ?? "",
                        AttemptNumber = int.TryParse(item.GetValueOrDefault("AttemptNumber")?.N, out var attemptNum) ? attemptNum : 0,
                        UserAnswer = item.GetValueOrDefault("UserAnswer")?.S ?? "",
                        QuestionType = item.GetValueOrDefault("QuestionType")?.S ?? "",
                        IsCorrect = item.GetValueOrDefault("IsCorrect")?.BOOL ?? false,
                        ResponseTimeMs = int.TryParse(item.GetValueOrDefault("ResponseTimeMs")?.N, out var responseTime) ? responseTime : 0,
                        RequestedHint = item.GetValueOrDefault("RequestedHint")?.BOOL ?? false,
                        Timestamp = DateTime.TryParse(item.GetValueOrDefault("Timestamp")?.S, out var timestamp) ? timestamp : DateTime.UtcNow,
                        Notes = item.GetValueOrDefault("Notes")?.S ?? "",
                        TTL = long.TryParse(item.GetValueOrDefault("TTL")?.N, out var ttl) ? ttl : 0
                    });
                }

                context.Logger.LogInformation($"[Strategy3] Retrieved {attempts.Count} attempts for atom {atomId}");
                return attempts;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Strategy3] Error getting attempts: {ex.Message}");
                return new List<AtomAttempt>();
            }
        }

        // Helper methods for Level 1 session progress
        private async Task EnsureLevel1ProgressTableExistsAsync(string tableName, ILambdaContext context)
        {
            try
            {
                await _dynamoDbClient.DescribeTableAsync(tableName);
                context.Logger.LogInformation($"Table {tableName} exists");
            }
            catch (Amazon.DynamoDBv2.Model.ResourceNotFoundException)
            {
                context.Logger.LogInformation($"Table {tableName} does not exist, creating it...");
                await CreateLevel1ProgressTableAsync(tableName, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error checking table existence: {ex.Message}");
            }
        }

        private async Task CreateLevel1ProgressTableAsync(string tableName, ILambdaContext context)
        {
            try
            {
                var createRequest = new CreateTableRequest
                {
                    TableName = tableName,
                    AttributeDefinitions = new List<AttributeDefinition>
                    {
                        new AttributeDefinition
                        {
                            AttributeName = "SessionId",
                            AttributeType = ScalarAttributeType.S
                        }
                    },
                    KeySchema = new List<KeySchemaElement>
                    {
                        new KeySchemaElement
                        {
                            AttributeName = "SessionId",
                            KeyType = KeyType.HASH
                        }
                    },
                    BillingMode = BillingMode.PAY_PER_REQUEST
                };

                await _dynamoDbClient.CreateTableAsync(createRequest);

                // Wait for table to be active
                var maxWaitTime = TimeSpan.FromMinutes(2);
                var startTime = DateTime.UtcNow;

                while (DateTime.UtcNow - startTime < maxWaitTime)
                {
                    try
                    {
                        var tableStatus = await _dynamoDbClient.DescribeTableAsync(tableName);
                        if (tableStatus.Table.TableStatus == TableStatus.ACTIVE)
                        {
                            context.Logger.LogInformation($"Table {tableName} is now active");
                            break;
                        }
                        await Task.Delay(5000);
                    }
                    catch
                    {
                        await Task.Delay(5000);
                    }
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error creating table: {ex.Message}");
                throw;
            }
        }

        private async Task UpdateLevel1SessionProgressFallbackAsync(string sessionId, Level1SessionProgress progress, ILambdaContext context)
        {
            // Fallback: Store progress data as JSON in a single attribute to avoid schema conflicts
            var progressData = new Dictionary<string, object>
            {
                ["CurrentAtomIndex"] = progress.CurrentAtomIndex,
                ["TotalAtoms"] = progress.TotalAtoms,
                ["CompletedAtoms"] = progress.CompletedAtoms,
                ["CorrectAnswers"] = progress.CorrectAnswers,
                ["TotalAnswers"] = progress.TotalAnswers,
                ["UpdatedAt"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ")
            };

            var item = new Dictionary<string, AttributeValue>
            {
                ["SessionId"] = new AttributeValue { S = $"LEVEL1_PROGRESS#{sessionId}" },
                ["ProgressData"] = new AttributeValue { S = JsonConvert.SerializeObject(progressData) },
                ["UpdatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ") },
                ["TTL"] = new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddDays(7)).ToUnixTimeSeconds().ToString() }
            };

            await _dynamoDbClient.PutItemAsync(new PutItemRequest
            {
                TableName = _sessionProgressTableName,
                Item = item
            });

            context.Logger.LogInformation($"Updated Level 1 session progress using fallback method for session {sessionId}");
        }

        // Level 2 Session Management Implementation

        public async Task CreateLevel2SessionAsync(object sessionObj, ILambdaContext context)
        {
            try
            {
                // Cast the session object to the proper type
                var session = sessionObj as dynamic;
                if (session == null)
                {
                    throw new ArgumentException("Invalid session object type");
                }

                var putItemRequest = new PutItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Item = new Dictionary<string, AttributeValue>
                    {
                        { "SessionId", new AttributeValue { S = session.SessionId } },
                        { "UserId", new AttributeValue { S = session.UserId } },
                        { "SessionType", new AttributeValue { S = session.SessionType } },
                        { "Status", new AttributeValue { S = session.Status } },
                        { "CreatedAt", new AttributeValue { S = session.CreatedAt.ToString("O") } },
                        { "AtomsToReview", new AttributeValue { SS = session.AtomsToReview } },
                        { "TotalAtoms", new AttributeValue { N = session.TotalAtoms.ToString() } },
                        { "CurrentAtomIndex", new AttributeValue { N = session.CurrentAtomIndex.ToString() } },
                        { "CompletedAtoms", new AttributeValue { N = session.CompletedAtoms.ToString() } },
                        { "ShowHints", new AttributeValue { BOOL = session.Settings.ShowHints } }
                    }
                };

                await _dynamoDbClient.PutItemAsync(putItemRequest);
                context.Logger.LogInformation($"[Level2] Created Level 2 session: {session.SessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error creating Level 2 session: {ex.Message}");
                throw;
            }
        }

        public async Task UpdateLevel2SessionProgressAsync(string sessionId, Level2SessionProgress progress, ILambdaContext context)
        {
            try
            {
                // Placeholder implementation
                context.Logger.LogInformation($"Updating Level 2 session progress for session {sessionId}");
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error updating Level 2 session progress: {ex.Message}");
                throw;
            }
        }

        public async Task<Level2SessionProgress> GetLevel2SessionProgressAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                // Placeholder implementation
                context.Logger.LogInformation($"Getting Level 2 session progress for session {sessionId}");
                return new Level2SessionProgress();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 2 session progress: {ex.Message}");
                return new Level2SessionProgress();
            }
        }

        public async Task SaveLevel2ResponseAsync(string sessionId, string atomId, SubmitLevel2ResponseRequest response, ILambdaContext context)
        {
            try
            {
                // Placeholder implementation
                context.Logger.LogInformation($"Saving Level 2 response for session {sessionId}, atom {atomId}");
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error saving Level 2 response: {ex.Message}");
                throw;
            }
        }

        public async Task<Level2SessionAnalyticsResponse> GetLevel2SessionAnalyticsAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                // Placeholder implementation
                context.Logger.LogInformation($"Getting Level 2 analytics for session {sessionId}");
                return new Level2SessionAnalyticsResponse
                {
                    SessionId = sessionId,
                    OverallAssessment = "Level 2 session analytics (placeholder)"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error getting Level 2 session analytics: {ex.Message}");
                return new Level2SessionAnalyticsResponse
                {
                    SessionId = sessionId,
                    OverallAssessment = "Error retrieving analytics"
                };
            }
        }
    }
}
