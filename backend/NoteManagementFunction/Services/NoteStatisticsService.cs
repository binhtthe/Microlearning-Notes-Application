using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;
using Common.Repositories;
using NoteManagementFunction.Handlers;
using Common.Services;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Text.Json;

namespace NoteManagementFunction.Services
{
    public class NoteStatisticsService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IAtomRepository _atomRepository;
        private readonly string _unifiedAttemptsTableName;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _unifiedSessionQuestionsTableName;
        private readonly string _notesTableName;
        private readonly EnhancedQuestionStorageService _enhancedQuestionStorage;

        public NoteStatisticsService(IAmazonDynamoDB dynamoDbClient, IAtomRepository atomRepository = null)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomRepository = atomRepository ?? new AtomRepository(dynamoDbClient);
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _unifiedSessionQuestionsTableName = Environment.GetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE_NAME") ?? "UnifiedSessionQuestions";
            _notesTableName = Environment.GetEnvironmentVariable("NOTES_TABLE_NAME") ?? "Notes";

            // Initialize enhanced question storage service
            _enhancedQuestionStorage = new EnhancedQuestionStorageService(_dynamoDbClient, _unifiedSessionQuestionsTableName);
        }

        public async Task<NoteStatisticsResponse> GetNoteStatisticsAsync(string noteId)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Starting statistics retrieval for noteId: {noteId}");

                // Get note information
                var note = await GetNoteAsync(noteId);
                if (note == null)
                {
                    Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Note not found for noteId: {noteId}");
                    return null;
                }

                Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Found note: {note.Title}");

                // Get all atoms for this note using AtomRepository
                var atoms = await _atomRepository.GetByNoteIdAsync(noteId, includeDeleted: false);
                Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Found {atoms.Count} atoms for note using AtomRepository");

                // Log atom details for debugging
                foreach (var atom in atoms)
                {
                    Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Atom {atom.AtomId} - {atom.Title} (NoteId: {atom.NoteId})");
                }

                if (!atoms.Any())
                {
                    Console.WriteLine($"[WARNING] GetNoteStatisticsAsync: No atoms found for noteId: {noteId}");
                    Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: This might indicate:");
                    Console.WriteLine($"[DEBUG] - Atoms don't exist for this note");
                    Console.WriteLine($"[DEBUG] - Atoms are soft-deleted (IsDeleted = true)");
                    Console.WriteLine($"[DEBUG] - NoteId field mismatch in atoms table");
                    Console.WriteLine($"[DEBUG] - Database connectivity issues");

                    return new NoteStatisticsResponse
                    {
                        NoteId = noteId,
                        NoteTitle = note.Title,
                        TotalAtoms = 0,
                        ReviewedAtoms = 0,
                        NotReviewedAtoms = 0,
                        CompletedAtoms = 0,
                        FailedAtoms = 0,
                        InProgressAtoms = 0,
                        AverageScore = 0,
                        Atoms = new List<AtomStatisticsResponse>()
                    };
                }

                // Get review statistics for each atom
                var atomStatistics = new List<AtomStatisticsResponse>();
                var totalScores = new List<double>();

                foreach (var atom in atoms)
                {
                    Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Processing atom {atom.AtomId} - {atom.Title}");
                    var atomStats = await GetAtomStatisticsAsync(atom);
                    atomStatistics.Add(atomStats);

                    Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Atom {atom.AtomId} stats - Status: {atomStats.ReviewStatus}, Attempts: {atomStats.TotalAttempts}");

                    // Collect scores for average calculation
                    var allScores = atomStats.Scores.Level1.Concat(atomStats.Scores.Level2).Concat(atomStats.Scores.Level3);
                    totalScores.AddRange(allScores.Select(s => (double)s));
                }

                // Calculate overall statistics
                var reviewedAtoms = atomStatistics.Count(a => a.ReviewStatus != "not_started");
                var completedAtoms = atomStatistics.Count(a => a.ReviewStatus == "completed");
                var failedAtoms = atomStatistics.Count(a => a.ReviewStatus == "failed");
                var inProgressAtoms = atomStatistics.Count(a => a.ReviewStatus == "in_progress");
                var averageScore = totalScores.Any() ? totalScores.Average() : 0;

                Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Statistics calculated - Total: {atoms.Count}, Reviewed: {reviewedAtoms}, Completed: {completedAtoms}, Failed: {failedAtoms}, InProgress: {inProgressAtoms}");

                return new NoteStatisticsResponse
                {
                    NoteId = noteId,
                    NoteTitle = note.Title,
                    TotalAtoms = atoms.Count,
                    ReviewedAtoms = reviewedAtoms,
                    NotReviewedAtoms = atoms.Count - reviewedAtoms,
                    CompletedAtoms = completedAtoms,
                    FailedAtoms = failedAtoms,
                    InProgressAtoms = inProgressAtoms,
                    AverageScore = Math.Round(averageScore, 1),
                    Atoms = atomStatistics
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetNoteStatisticsAsync: {ex.Message}");
                throw;
            }
        }

        private async Task<Common.Models.Note> GetNoteAsync(string noteId)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetNoteAsync: Looking for noteId: {noteId}");
                Console.WriteLine($"[DEBUG] GetNoteAsync: Using table name: {_notesTableName}");

                // Use the same approach as NoteRepository - Query with NoteId as partition key
                var queryRequest = new QueryRequest
                {
                    TableName = _notesTableName,
                    KeyConditionExpression = "NoteId = :noteId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":noteId", new AttributeValue { S = noteId } }
                    },
                    Limit = 1
                };

                Console.WriteLine($"[DEBUG] GetNoteAsync: Executing query on table: {_notesTableName}");
                var response = await _dynamoDbClient.QueryAsync(queryRequest);
                Console.WriteLine($"[DEBUG] GetNoteAsync: Scan returned {response.Items.Count} items");

                // Debug: Log all items found (for troubleshooting)
                for (int i = 0; i < response.Items.Count; i++)
                {
                    var debugItem = response.Items[i];
                    Console.WriteLine($"[DEBUG] GetNoteAsync: Item {i}: NoteId={debugItem.GetValueOrDefault("NoteId")?.S}, Title={debugItem.GetValueOrDefault("Title")?.S}");
                }

                if (response.Items.Count == 0)
                {
                    Console.WriteLine($"[DEBUG] GetNoteAsync: No note found with noteId: {noteId}");
                    return null;
                }

                var item = response.Items[0];
                Console.WriteLine($"[DEBUG] GetNoteAsync: Found note with title: {(item.ContainsKey("Title") ? item["Title"].S : "Untitled")}");

                return new Common.Models.Note
                {
                    NoteId = item["NoteId"].S,
                    Title = item.ContainsKey("Title") ? item["Title"].S : "Untitled",
                    UserId = item["UserId"].S,
                    CreatedAt = item.ContainsKey("CreatedAt") ? DateTime.Parse(item["CreatedAt"].S) : DateTime.UtcNow,
                    IsDeleted = item.ContainsKey("IsDeleted") ? (item["IsDeleted"].BOOL ?? false) : false
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetNoteAsync: {ex.Message}");
                Console.WriteLine($"[ERROR] GetNoteAsync: Stack trace: {ex.StackTrace}");
                return null;
            }
        }



        private async Task<AtomStatisticsResponse> GetAtomStatisticsAsync(Common.Models.Atom atom)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetAtomStatisticsAsync: Processing atom {atom.AtomId} - {atom.Title}");

                // Get comprehensive review data from unified tables
                var (attempts, sessions, sessionQuestions) = await GetUnifiedReviewDataForAtomAsync(atom.AtomId);

                Console.WriteLine($"[DEBUG] GetAtomStatisticsAsync: Found {attempts.Count} attempts, {sessions.Count} sessions for atom {atom.AtomId}");

                // Filter out invalid attempts based on level constraints
                var validAttempts = ValidateAttempts(attempts);

                // Analyze attempts to determine current status and statistics
                var level1Scores = validAttempts.Where(a => a.Level == 1).Select(a => a.Score).ToList();
                var level2Scores = validAttempts.Where(a => a.Level == 2).Select(a => a.Score).ToList();
                var level3Scores = validAttempts.Where(a => a.Level == 3).Select(a => a.Score).ToList();

                var totalAttempts = validAttempts.Count;
                var successfulAttempts = validAttempts.Count(a => a.IsCorrect);
                var lastAttempt = validAttempts.OrderByDescending(a => a.Timestamp).FirstOrDefault();

                // Determine review status based on unified review data
                var reviewStatus = DetermineReviewStatusFromUnifiedData(validAttempts, sessions, atom.AtomId);
                var currentLevel = DetermineCurrentLevelFromUnifiedData(validAttempts, sessions);
                var nextReviewLevel = DetermineNextReviewLevel(validAttempts, reviewStatus);

                Console.WriteLine($"[DEBUG] GetAtomStatisticsAsync: Atom {atom.AtomId} - Status: {reviewStatus}, Level: {currentLevel}");

                // Get failure details if applicable
                AtomFailureDetailsResponse failureDetails = null;
                if (reviewStatus == "failed")
                {
                    var lastFailedAttempt = validAttempts.Where(a => !a.IsCorrect).OrderByDescending(a => a.Timestamp).FirstOrDefault();
                    if (lastFailedAttempt != null)
                    {
                        failureDetails = new AtomFailureDetailsResponse
                        {
                            Level = lastFailedAttempt.Level,
                            Reason = "Failed to meet minimum score requirements",
                            Timestamp = lastFailedAttempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ")
                        };
                    }
                }

                // Process session data for enhanced statistics
                var recentSessions = ProcessSessionsForStatistics(sessions);
                var detailedAttempts = await GetDetailedAttemptsForAtomAsync(atom.AtomId, validAttempts);
                var performanceMetrics = CalculatePerformanceMetrics(validAttempts);

                return new AtomStatisticsResponse
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    CurrentLevel = currentLevel,
                    ReviewStatus = reviewStatus,
                    TotalAttempts = totalAttempts,
                    SuccessfulAttempts = successfulAttempts,
                    LastReviewDate = lastAttempt?.Timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                    NextReviewLevel = nextReviewLevel,
                    Scores = new AtomScoresResponse
                    {
                        Level1 = level1Scores,
                        Level2 = level2Scores,
                        Level3 = level3Scores
                    },
                    FailureDetails = failureDetails,
                    RecentSessions = recentSessions,
                    DetailedAttempts = detailedAttempts,
                    Performance = performanceMetrics
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetAtomStatisticsAsync for atom {atom.AtomId}: {ex.Message}");
                return new AtomStatisticsResponse
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    CurrentLevel = 1,
                    ReviewStatus = "not_started",
                    TotalAttempts = 0,
                    SuccessfulAttempts = 0,
                    NextReviewLevel = 1,
                    Scores = new AtomScoresResponse()
                };
            }
        }

        private async Task<List<UnifiedAttempt>> GetAtomAttemptsAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetAtomAttemptsAsync: Looking for attempts with atomId: {atomId}");
            var attempts = new List<UnifiedAttempt>();

            // Skip GSI query and go straight to scan since we know the GSI doesn't exist
            try
            {
                Console.WriteLine($"[DEBUG] GetAtomAttemptsAsync: Using scan operation on table: {_unifiedAttemptsTableName}");

                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedAttemptsTableName,
                    FilterExpression = "AtomId = :atomId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomId", new AttributeValue { S = atomId } }
                    }
                };

                var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                Console.WriteLine($"[DEBUG] GetAtomAttemptsAsync: Scan returned {scanResponse.Items.Count} attempts");

                // Process each item
                foreach (var item in scanResponse.Items)
                {
                    try
                    {
                        // Extract basic fields with null checks
                        string attemptId = "";
                        int attemptNumber = 1;
                        int level = 1;
                        DateTime timestamp = DateTime.UtcNow;
                        bool isCorrect = false;
                        int score = 0;
                        int responseTimeMs = 0;
                        string questionType = "";
                        string userAnswer = "";

                        // Safely extract each field
                        if (item.ContainsKey("AttemptId") && item["AttemptId"].S != null)
                            attemptId = item["AttemptId"].S;

                        if (item.ContainsKey("AttemptNumber") && item["AttemptNumber"].N != null)
                            attemptNumber = int.Parse(item["AttemptNumber"].N);

                        if (item.ContainsKey("Level") && item["Level"].N != null)
                            level = int.Parse(item["Level"].N);

                        if (item.ContainsKey("Timestamp") && item["Timestamp"].S != null)
                            timestamp = DateTime.Parse(item["Timestamp"].S);

                        if (item.ContainsKey("IsCorrect") && item["IsCorrect"].BOOL.HasValue)
                            isCorrect = item["IsCorrect"].BOOL.Value;

                        if (item.ContainsKey("Score") && item["Score"].N != null)
                            score = int.Parse(item["Score"].N);

                        if (item.ContainsKey("ResponseTimeMs") && item["ResponseTimeMs"].N != null)
                            responseTimeMs = int.Parse(item["ResponseTimeMs"].N);

                        if (item.ContainsKey("QuestionType") && item["QuestionType"].S != null)
                            questionType = item["QuestionType"].S;

                        if (item.ContainsKey("UserAnswer") && item["UserAnswer"].S != null)
                            userAnswer = item["UserAnswer"].S;

                        // Create the attempt object
                        var attempt = new UnifiedAttempt
                        {
                            AttemptId = attemptId,
                            AttemptNumber = attemptNumber,
                            Level = level,
                            Timestamp = timestamp,
                            IsCorrect = isCorrect,
                            Score = score,
                            ResponseTimeMs = responseTimeMs,
                            QuestionType = questionType,
                            UserAnswer = userAnswer
                        };

                        attempts.Add(attempt);
                        Console.WriteLine($"[DEBUG] GetAtomAttemptsAsync: Added attempt {attemptId} for atom {atomId}, Level: {level}, Score: {score}");
                    }
                    catch (Exception parseEx)
                    {
                        Console.WriteLine($"[ERROR] GetAtomAttemptsAsync: Failed to parse attempt item: {parseEx.Message}");
                        // Continue with next item
                    }
                }

                Console.WriteLine($"[DEBUG] GetAtomAttemptsAsync: Successfully processed {attempts.Count} attempts for atom {atomId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetAtomAttemptsAsync: Scan operation failed for atom {atomId}: {ex.Message}");
                // Return empty list on error
            }

            return attempts.OrderBy(a => a.Timestamp).ToList();
        }

        /// <summary>
        /// Get comprehensive review data from all unified tables for a specific atom
        /// This method optimizes database queries by batching related data retrieval
        /// </summary>
        private async Task<(List<UnifiedAttempt> attempts, List<UnifiedReviewSession> sessions, List<UnifiedSessionQuestion> questions)>
            GetUnifiedReviewDataForAtomAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetUnifiedReviewDataForAtomAsync: Retrieving unified data for atom {atomId}");

            // Execute all queries concurrently for better performance
            var attemptsTask = GetOptimizedAtomAttemptsAsync(atomId);
            var sessionsTask = GetOptimizedReviewSessionsForAtomAsync(atomId);
            var questionsTask = GetOptimizedSessionQuestionsForAtomAsync(atomId);

            await Task.WhenAll(attemptsTask, sessionsTask, questionsTask);

            var attempts = await attemptsTask;
            var sessions = await sessionsTask;
            var questions = await questionsTask;

            Console.WriteLine($"[DEBUG] GetUnifiedReviewDataForAtomAsync: Retrieved {attempts.Count} attempts, {sessions.Count} sessions, {questions.Count} questions for atom {atomId}");

            return (attempts, sessions, questions);
        }

        /// <summary>
        /// Optimized method to get atom attempts with better query strategy
        /// </summary>
        private async Task<List<UnifiedAttempt>> GetOptimizedAtomAttemptsAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetOptimizedAtomAttemptsAsync: Looking for attempts with atomId: {atomId}");
            var attempts = new List<UnifiedAttempt>();

            try
            {
                // Try to use GSI first, fall back to scan if needed
                QueryResponse response = null;
                try
                {
                    // Attempt to use AtomId GSI if it exists
                    var queryRequest = new QueryRequest
                    {
                        TableName = _unifiedAttemptsTableName,
                        IndexName = "AtomId-index",
                        KeyConditionExpression = "AtomId = :atomId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomId", new AttributeValue { S = atomId } }
                        }
                    };

                    Console.WriteLine($"[DEBUG] GetOptimizedAtomAttemptsAsync: Trying GSI query on AtomId-index");
                    response = await _dynamoDbClient.QueryAsync(queryRequest);
                    Console.WriteLine($"[DEBUG] GetOptimizedAtomAttemptsAsync: GSI query succeeded, found {response.Items.Count} attempts");
                }
                catch (Exception gsiEx)
                {
                    Console.WriteLine($"[DEBUG] GetOptimizedAtomAttemptsAsync: GSI query failed, falling back to scan: {gsiEx.Message}");

                    // Fall back to scan operation
                    var scanRequest = new ScanRequest
                    {
                        TableName = _unifiedAttemptsTableName,
                        FilterExpression = "AtomId = :atomId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomId", new AttributeValue { S = atomId } }
                        }
                    };

                    var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                    response = new QueryResponse
                    {
                        Items = scanResponse.Items,
                        Count = scanResponse.Count
                    };
                    Console.WriteLine($"[DEBUG] GetOptimizedAtomAttemptsAsync: Scan operation found {response.Items.Count} attempts");
                }

                // Process the results (same logic as original method)
                foreach (var item in response.Items)
                {
                    try
                    {
                        var attempt = ParseUnifiedAttemptFromDynamoItem(item, atomId);
                        if (attempt != null)
                        {
                            attempts.Add(attempt);
                        }
                    }
                    catch (Exception parseEx)
                    {
                        Console.WriteLine($"[ERROR] GetOptimizedAtomAttemptsAsync: Failed to parse attempt item: {parseEx.Message}");
                    }
                }

                Console.WriteLine($"[DEBUG] GetOptimizedAtomAttemptsAsync: Successfully processed {attempts.Count} attempts for atom {atomId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetOptimizedAtomAttemptsAsync: Operation failed for atom {atomId}: {ex.Message}");
            }

            return attempts.OrderBy(a => a.Timestamp).ToList();
        }

        /// <summary>
        /// Parse UnifiedAttempt from DynamoDB item
        /// </summary>
        private UnifiedAttempt ParseUnifiedAttemptFromDynamoItem(Dictionary<string, AttributeValue> item, string atomId)
        {
            try
            {
                var attemptId = item.ContainsKey("AttemptId") ? item["AttemptId"].S : Guid.NewGuid().ToString();
                var questionId = item.ContainsKey("QuestionId") ? item["QuestionId"].S : null; // Parse QuestionId
                var attemptNumber = item.ContainsKey("AttemptNumber") ? int.Parse(item["AttemptNumber"].N) : 1;
                var level = item.ContainsKey("Level") ? int.Parse(item["Level"].N) : 1;
                var score = item.ContainsKey("Score") ? int.Parse(item["Score"].N) : 0; // Score is int in the model
                var isCorrect = item.ContainsKey("IsCorrect") ? (item["IsCorrect"].BOOL ?? false) : false;
                var timestamp = item.ContainsKey("Timestamp") ? DateTime.Parse(item["Timestamp"].S) : DateTime.UtcNow;
                var questionType = item.ContainsKey("QuestionType") ? item["QuestionType"].S : "unknown";
                var userAnswer = item.ContainsKey("UserAnswer") ? item["UserAnswer"].S : "";
                var responseTimeMs = item.ContainsKey("ResponseTimeMs") ? int.Parse(item["ResponseTimeMs"].N) : 0;

                return new UnifiedAttempt
                {
                    AttemptId = attemptId,
                    QuestionId = questionId, // Include QuestionId
                    AttemptNumber = attemptNumber,
                    Level = level,
                    Score = score,
                    IsCorrect = isCorrect,
                    Timestamp = timestamp,
                    QuestionType = questionType,
                    UserAnswer = userAnswer,
                    ResponseTimeMs = responseTimeMs,
                    EvaluationResult = null // We'll skip parsing the complex evaluation result for statistics
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] ParseUnifiedAttemptFromDynamoItem: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Get optimized review sessions for an atom
        /// </summary>
        private async Task<List<UnifiedReviewSession>> GetOptimizedReviewSessionsForAtomAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetOptimizedReviewSessionsForAtomAsync: Looking for sessions containing atomId: {atomId}");
            var sessions = new List<UnifiedReviewSession>();

            try
            {
                // Scan for sessions that contain this atom in their AtomProgresses
                // Note: AtomProgresses is a complex JSON structure, so we'll use a broader filter
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    FilterExpression = "contains(AtomProgresses, :atomId)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomId", new AttributeValue { S = atomId } }
                    },
                    Limit = 50 // Limit to recent sessions
                };

                Console.WriteLine($"[DEBUG] GetOptimizedReviewSessionsForAtomAsync: Scanning table: {_unifiedReviewSessionsTableName}");
                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                Console.WriteLine($"[DEBUG] GetOptimizedReviewSessionsForAtomAsync: Scan returned {response.Items.Count} sessions");

                foreach (var item in response.Items)
                {
                    try
                    {
                        var session = ParseUnifiedReviewSessionFromDynamoItem(item);
                        if (session != null)
                        {
                            // Check if this session contains the atom by examining AtomProgresses JSON
                            // For now, we'll add all sessions and let the caller filter if needed
                            // TODO: Implement proper AtomProgresses parsing to check for specific atomId
                            sessions.Add(session);
                        }
                    }
                    catch (Exception itemEx)
                    {
                        Console.WriteLine($"[ERROR] GetOptimizedReviewSessionsForAtomAsync: Error processing session item: {itemEx.Message}");
                    }
                }

                Console.WriteLine($"[DEBUG] GetOptimizedReviewSessionsForAtomAsync: Found {sessions.Count} sessions containing atom {atomId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetOptimizedReviewSessionsForAtomAsync for atom {atomId}: {ex.Message}");
            }

            return sessions.OrderByDescending(s => s.StartTime).Take(10).ToList();
        }

        /// <summary>
        /// Get optimized session questions for an atom
        /// </summary>
        private async Task<List<UnifiedSessionQuestion>> GetOptimizedSessionQuestionsForAtomAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetOptimizedSessionQuestionsForAtomAsync: Looking for questions for atomId: {atomId}");
            var questions = new List<UnifiedSessionQuestion>();

            try
            {
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "AtomId = :atomId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomId", new AttributeValue { S = atomId } }
                    },
                    Limit = 100 // Reasonable limit for questions
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                Console.WriteLine($"[DEBUG] GetOptimizedSessionQuestionsForAtomAsync: Found {response.Items.Count} questions for atom {atomId}");

                foreach (var item in response.Items)
                {
                    try
                    {
                        var question = ParseUnifiedSessionQuestionFromDynamoItem(item);
                        if (question != null)
                        {
                            questions.Add(question);
                        }
                    }
                    catch (Exception itemEx)
                    {
                        Console.WriteLine($"[ERROR] GetOptimizedSessionQuestionsForAtomAsync: Error processing question item: {itemEx.Message}");
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetOptimizedSessionQuestionsForAtomAsync for atom {atomId}: {ex.Message}");
            }

            return questions;
        }

        /// <summary>
        /// Parse UnifiedReviewSession from DynamoDB item with atom position information
        /// </summary>
        private UnifiedReviewSession ParseUnifiedReviewSessionFromDynamoItem(Dictionary<string, AttributeValue> item)
        {
            try
            {
                var sessionId = item.ContainsKey("SessionId") ? item["SessionId"].S : "";
                var userId = item.ContainsKey("UserId") ? item["UserId"].S : "";
                var sessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "daily";
                var status = item.ContainsKey("Status") ? item["Status"].S : "active";
                var startTime = item.ContainsKey("StartTime") ? DateTime.Parse(item["StartTime"].S) : DateTime.UtcNow;
                var endTime = item.ContainsKey("EndTime") && !string.IsNullOrEmpty(item["EndTime"].S)
                    ? DateTime.Parse(item["EndTime"].S) : (DateTime?)null;
                var currentAtomIndex = item.ContainsKey("CurrentAtomIndex") ? int.Parse(item["CurrentAtomIndex"].N) : 0;
                var noteId = item.ContainsKey("NoteId") ? item["NoteId"].S : null;

                // Parse AtomProgresses to extract atom IDs and their positions for statistics
                var atomProgresses = new List<UnifiedAtomProgress>();
                if (item.ContainsKey("AtomProgresses") && item["AtomProgresses"].L != null)
                {
                    try
                    {
                        for (int i = 0; i < item["AtomProgresses"].L.Count; i++)
                        {
                            var atomProgressItem = item["AtomProgresses"].L[i];
                            if (atomProgressItem.M != null && atomProgressItem.M.ContainsKey("AtomId"))
                            {
                                var atomId = atomProgressItem.M["AtomId"].S;
                                var completionStatus = atomProgressItem.M.ContainsKey("CompletionStatus")
                                    ? atomProgressItem.M["CompletionStatus"].S
                                    : "not_started";

                                // Create a minimal UnifiedAtomProgress with position information
                                atomProgresses.Add(new UnifiedAtomProgress
                                {
                                    AtomId = atomId,
                                    CompletionStatus = completionStatus,
                                    // Store the atom's position in the session for status determination
                                    Title = i.ToString() // Temporarily store position as title for easy access
                                });
                            }
                        }
                        Console.WriteLine($"[DEBUG] ParseUnifiedReviewSessionFromDynamoItem: Parsed {atomProgresses.Count} atom progresses for session {sessionId}");
                    }
                    catch (Exception parseEx)
                    {
                        Console.WriteLine($"[WARNING] ParseUnifiedReviewSessionFromDynamoItem: Failed to parse AtomProgresses for session {sessionId}: {parseEx.Message}");
                        atomProgresses = new List<UnifiedAtomProgress>(); // Fall back to empty list
                    }
                }

                return new UnifiedReviewSession
                {
                    SessionId = sessionId,
                    UserId = userId,
                    SessionType = sessionType,
                    Status = status,
                    StartTime = startTime,
                    EndTime = endTime,
                    CurrentAtomIndex = currentAtomIndex,
                    NoteId = noteId,
                    AtomProgresses = atomProgresses // Now contains position information
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] ParseUnifiedReviewSessionFromDynamoItem: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Parse UnifiedSessionQuestion from DynamoDB item
        /// </summary>
        private UnifiedSessionQuestion ParseUnifiedSessionQuestionFromDynamoItem(Dictionary<string, AttributeValue> item)
        {
            try
            {
                var questionKey = item.ContainsKey("QuestionKey") ? item["QuestionKey"].S : "";
                var questionId = item.ContainsKey("QuestionId") ? item["QuestionId"].S : "";
                var sessionId = item.ContainsKey("SessionId") ? item["SessionId"].S : "";
                var atomId = item.ContainsKey("AtomId") ? item["AtomId"].S : "";
                var questionType = item.ContainsKey("QuestionType") ? item["QuestionType"].S : "unknown";
                var level = item.ContainsKey("Level") ? int.Parse(item["Level"].N) : 1;
                var questionContent = item.ContainsKey("QuestionContent") ? item["QuestionContent"].S : "";
                var correctAnswer = item.ContainsKey("CorrectAnswer") ? item["CorrectAnswer"].S : "";
                var questionData = item.ContainsKey("QuestionData") ? item["QuestionData"].S : "";
                var generatedAt = item.ContainsKey("GeneratedAt") ? DateTime.Parse(item["GeneratedAt"].S) : DateTime.UtcNow;
                var userId = item.ContainsKey("UserId") ? item["UserId"].S : "";
                var generatedBy = item.ContainsKey("GeneratedBy") ? item["GeneratedBy"].S : "";
                var isAnswered = item.ContainsKey("IsAnswered") ? (item["IsAnswered"].BOOL ?? false) : false;

                return new UnifiedSessionQuestion
                {
                    QuestionKey = questionKey,
                    QuestionId = questionId,
                    SessionId = sessionId,
                    AtomId = atomId,
                    QuestionType = questionType,
                    Level = level,
                    QuestionContent = questionContent,
                    CorrectAnswer = correctAnswer,
                    QuestionData = questionData,
                    GeneratedAt = generatedAt,
                    UserId = userId,
                    GeneratedBy = generatedBy,
                    IsAnswered = isAnswered
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] ParseUnifiedSessionQuestionFromDynamoItem: {ex.Message}");
                return null;
            }
        }

        protected virtual string DetermineReviewStatus(List<UnifiedAttempt> attempts)
        {
            if (!attempts.Any())
                return "not_started";

            // Filter out invalid attempts based on level constraints
            var validAttempts = ValidateAttempts(attempts);

            // Check for completion: Level 3 success with score >= 50
            var level3Attempts = validAttempts.Where(a => a.Level == 3).ToList();
            if (level3Attempts.Any() && level3Attempts.Any(a => a.IsCorrect && a.Score >= 50))
                return "completed";

            // Check for actual failures at each level
            if (HasActualFailure(validAttempts))
                return "failed";

            // If there are attempts but no failures and no completion, it's in progress
            if (validAttempts.Any())
                return "in_progress";

            return "not_started";
        }

        /// <summary>
        /// Determines if an atom has actually failed at any level based on the review system rules:
        /// - Level 1: Failed if all 3 attempts are incorrect
        /// - Level 2: Failed if the single attempt is incorrect
        /// - Level 3: Failed if the single attempt is incorrect
        /// </summary>
        protected virtual bool HasActualFailure(List<UnifiedAttempt> validAttempts)
        {
            // Group attempts by level
            var attemptsByLevel = validAttempts.GroupBy(a => a.Level).ToDictionary(g => g.Key, g => g.ToList());

            // Check Level 1 failure: All 3 attempts must be incorrect
            if (attemptsByLevel.ContainsKey(1))
            {
                var level1Attempts = attemptsByLevel[1];
                if (level1Attempts.Count == 3 && level1Attempts.All(a => !a.IsCorrect))
                {
                    Console.WriteLine($"[DEBUG] HasActualFailure: Level 1 failed - all 3 attempts incorrect");
                    return true;
                }
            }

            // Check Level 2 failure: Single attempt is incorrect
            if (attemptsByLevel.ContainsKey(2))
            {
                var level2Attempts = attemptsByLevel[2];
                if (level2Attempts.Any(a => !a.IsCorrect))
                {
                    Console.WriteLine($"[DEBUG] HasActualFailure: Level 2 failed - attempt incorrect");
                    return true;
                }
            }

            // Check Level 3 failure: Single attempt is incorrect
            if (attemptsByLevel.ContainsKey(3))
            {
                var level3Attempts = attemptsByLevel[3];
                if (level3Attempts.Any(a => !a.IsCorrect))
                {
                    Console.WriteLine($"[DEBUG] HasActualFailure: Level 3 failed - attempt incorrect");
                    return true;
                }
            }

            Console.WriteLine($"[DEBUG] HasActualFailure: No actual failures detected");
            return false;
        }

        /// <summary>
        /// Validates attempts based on level constraints:
        /// - Level 1: AttemptNumber can be 1, 2, or 3
        /// - Level 2: AttemptNumber must be 1
        /// - Level 3: AttemptNumber must be 1
        /// </summary>
        protected virtual List<UnifiedAttempt> ValidateAttempts(List<UnifiedAttempt> attempts)
        {
            var validAttempts = new List<UnifiedAttempt>();

            foreach (var attempt in attempts)
            {
                bool isValid = attempt.Level switch
                {
                    1 => attempt.AttemptNumber >= 1 && attempt.AttemptNumber <= 3,
                    2 => attempt.AttemptNumber == 1,
                    3 => attempt.AttemptNumber == 1,
                    _ => false
                };

                if (isValid)
                {
                    validAttempts.Add(attempt);
                }
                else
                {
                    Console.WriteLine($"[WARNING] Invalid attempt found: Level {attempt.Level}, AttemptNumber {attempt.AttemptNumber} for AttemptId {attempt.AttemptId}");
                }
            }

            return validAttempts;
        }

        private int DetermineCurrentLevel(List<UnifiedAttempt> attempts)
        {
            if (!attempts.Any())
                return 1;

            // Filter out invalid attempts based on level constraints
            var validAttempts = ValidateAttempts(attempts);
            if (!validAttempts.Any())
                return 1;

            var maxLevel = validAttempts.Max(a => a.Level);
            var lastSuccessfulLevel = validAttempts.Where(a => a.IsCorrect).DefaultIfEmpty().Max(a => a?.Level ?? 0);

            return Math.Max(1, lastSuccessfulLevel);
        }

        private int DetermineNextReviewLevel(List<UnifiedAttempt> attempts, string reviewStatus)
        {
            if (reviewStatus == "completed")
                return 3;

            if (!attempts.Any())
                return 1;

            // Filter out invalid attempts based on level constraints
            var validAttempts = ValidateAttempts(attempts);
            if (!validAttempts.Any())
                return 1;

            var currentLevel = DetermineCurrentLevel(attempts);
            var lastAttempt = validAttempts.OrderByDescending(a => a.Timestamp).First();

            if (lastAttempt.IsCorrect && lastAttempt.Score >= 70)
                return Math.Min(3, currentLevel + 1);

            return currentLevel;
        }

        /// <summary>
        /// Determine review status based on unified review data (attempts + sessions)
        /// This provides more accurate status by considering session completion and paused states
        /// </summary>
        protected virtual string DetermineReviewStatusFromUnifiedData(List<UnifiedAttempt> attempts, List<UnifiedReviewSession> sessions, string atomId)
        {
            Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Analyzing {attempts.Count} attempts and {sessions.Count} sessions for atom {atomId}");

            if (!attempts.Any() && !sessions.Any())
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: No attempts or sessions found - not_started");
                return "not_started";
            }

            // Filter out invalid attempts based on level constraints
            var validAttempts = ValidateAttempts(attempts);

            // Check for completion: Level 3 success with score >= 50
            var level3Attempts = validAttempts.Where(a => a.Level == 3).ToList();
            if (level3Attempts.Any() && level3Attempts.Any(a => a.IsCorrect && a.Score >= 50))
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Found successful level 3 attempts - completed");
                return "completed";
            }

            // Check for actual failures at any level
            if (HasActualFailure(validAttempts))
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Actual failure detected - failed");
                return "failed";
            }

            // Check if this atom is currently active in any session
            if (IsAtomCurrentlyActiveInSession(atomId, sessions))
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Atom is currently active in session - in_progress");
                return "in_progress";
            }

            // If there are attempts but no failures and no completion, it's in progress
            if (validAttempts.Any())
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Has attempts but no completion/failure - in_progress");
                return "in_progress";
            }

            Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Default case - not_started");
            return "not_started";
        }

        /// <summary>
        /// Check if an atom is currently active (being reviewed) in any session
        /// An atom is active if the session's CurrentAtomIndex matches the atom's position in that session
        /// </summary>
        private bool IsAtomCurrentlyActiveInSession(string atomId, List<UnifiedReviewSession> sessions)
        {
            foreach (var session in sessions)
            {
                // Only check active or paused sessions
                if (session.Status != "active" && session.Status != "paused")
                    continue;

                // Check if this atom is at the current position in the session
                if (session.AtomProgresses != null && session.CurrentAtomIndex < session.AtomProgresses.Count)
                {
                    var currentAtom = session.AtomProgresses[session.CurrentAtomIndex];
                    if (currentAtom.AtomId == atomId)
                    {
                        Console.WriteLine($"[DEBUG] IsAtomCurrentlyActiveInSession: Atom {atomId} is active at index {session.CurrentAtomIndex} in session {session.SessionId}");
                        return true;
                    }
                }
            }

            Console.WriteLine($"[DEBUG] IsAtomCurrentlyActiveInSession: Atom {atomId} is not currently active in any session");
            return false;
        }

        /// <summary>
        /// Determine current level based on unified review data
        /// </summary>
        private int DetermineCurrentLevelFromUnifiedData(List<UnifiedAttempt> attempts, List<UnifiedReviewSession> sessions)
        {
            if (!attempts.Any())
                return 1;

            // Filter out invalid attempts based on level constraints
            var validAttempts = ValidateAttempts(attempts);
            if (!validAttempts.Any())
                return 1;

            // Find the highest level with successful attempts (using score >= 70 for progression)
            var successfulAttempts = validAttempts.Where(a => a.IsCorrect && a.Score >= 70).ToList();
            if (successfulAttempts.Any())
            {
                var highestSuccessfulLevel = successfulAttempts.Max(a => a.Level);
                Console.WriteLine($"[DEBUG] DetermineCurrentLevelFromUnifiedData: Highest successful level: {highestSuccessfulLevel}");
                return Math.Min(highestSuccessfulLevel + 1, 3); // Next level, capped at 3
            }

            // If no successful attempts, return the level of the most recent attempt
            var mostRecentAttempt = validAttempts.OrderByDescending(a => a.Timestamp).First();
            Console.WriteLine($"[DEBUG] DetermineCurrentLevelFromUnifiedData: Most recent attempt level: {mostRecentAttempt.Level}");
            return mostRecentAttempt.Level;
        }

        /// <summary>
        /// Process sessions for enhanced statistics
        /// </summary>
        private List<ReviewSessionSummary> ProcessSessionsForStatistics(List<UnifiedReviewSession> sessions)
        {
            return sessions.Take(5).Select(session => new ReviewSessionSummary
            {
                SessionId = session.SessionId,
                StartTime = session.StartTime.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                EndTime = session.EndTime?.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                Status = session.Status,
                TotalQuestions = 0, // Will be calculated from attempts if needed
                CorrectAnswers = 0, // Will be calculated from attempts if needed
                AverageScore = 0, // Will be calculated from attempts if needed
                TotalResponseTime = 0 // Will be calculated from attempts if needed
            }).ToList();
        }

        private async Task<List<ReviewSessionSummary>> GetRecentReviewSessionsForAtomAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetRecentReviewSessionsForAtomAsync: Looking for sessions containing atomId: {atomId}");
            var sessions = new List<ReviewSessionSummary>();

            try
            {
                // Use scan operation to get all sessions
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Limit = 50 // Get more sessions to filter through
                };

                Console.WriteLine($"[DEBUG] GetRecentReviewSessionsForAtomAsync: Scanning table: {_unifiedReviewSessionsTableName}");
                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                Console.WriteLine($"[DEBUG] GetRecentReviewSessionsForAtomAsync: Scan returned {response.Items.Count} total sessions");

                // Process each session
                foreach (var item in response.Items)
                {
                    try
                    {
                        // Check if this session contains the atom by examining AtomProgresses
                        bool containsAtom = false;

                        if (item.ContainsKey("AtomProgresses") && item["AtomProgresses"].L != null)
                        {
                            foreach (var atomProgress in item["AtomProgresses"].L)
                            {
                                if (atomProgress.M != null &&
                                    atomProgress.M.ContainsKey("AtomId") &&
                                    atomProgress.M["AtomId"].S == atomId)
                                {
                                    containsAtom = true;
                                    break;
                                }
                            }
                        }

                        if (containsAtom)
                        {
                            // Extract session details with safe checks
                            string sessionId = "";
                            string startTime = DateTime.UtcNow.ToString("o");
                            string endTime = null;
                            string status = "unknown";

                            if (item.ContainsKey("SessionId") && item["SessionId"].S != null)
                                sessionId = item["SessionId"].S;

                            if (item.ContainsKey("StartTime") && item["StartTime"].S != null)
                                startTime = item["StartTime"].S;

                            if (item.ContainsKey("EndTime") && item["EndTime"].S != null)
                                endTime = item["EndTime"].S;

                            if (item.ContainsKey("Status") && item["Status"].S != null)
                                status = item["Status"].S;

                            var session = new ReviewSessionSummary
                            {
                                SessionId = sessionId,
                                StartTime = startTime,
                                EndTime = endTime,
                                Status = status,
                                TotalQuestions = 0, // Will be calculated from attempts
                                CorrectAnswers = 0, // Will be calculated from attempts
                                AverageScore = 0, // Will be calculated from attempts
                                TotalResponseTime = 0 // Will be calculated from attempts
                            };

                            sessions.Add(session);
                            Console.WriteLine($"[DEBUG] GetRecentReviewSessionsForAtomAsync: Found session {sessionId} containing atom {atomId}");
                        }
                    }
                    catch (Exception itemEx)
                    {
                        Console.WriteLine($"[ERROR] GetRecentReviewSessionsForAtomAsync: Error processing session item: {itemEx.Message}");
                        // Continue with next item
                    }
                }

                Console.WriteLine($"[DEBUG] GetRecentReviewSessionsForAtomAsync: Found {sessions.Count} sessions containing atom {atomId}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetRecentReviewSessionsForAtomAsync for atom {atomId}: {ex.Message}");
                // Return empty list on error
            }

            // Sort by start time and take the 5 most recent
            return sessions
                .OrderByDescending(s => DateTime.Parse(s.StartTime))
                .Take(5)
                .ToList();
        }

        private async Task<List<AttemptDetail>> GetDetailedAttemptsForAtomAsync(string atomId, List<UnifiedAttempt> attempts)
        {
            try
            {
                var detailedAttempts = new List<AttemptDetail>();

                foreach (var attempt in attempts.Take(20)) // Get recent 20 attempts
                {
                    // Get question details from UnifiedSessionQuestions table
                    var questionContent = await GetQuestionContentAsync(attempt.AttemptId, atomId, attempt.Level, attempt.QuestionId);

                    var detail = new AttemptDetail
                    {
                        AttemptId = attempt.AttemptId,
                        QuestionId = attempt.QuestionId, // Include QuestionId for proper question linking
                        SessionId = "", // Would need to be stored in UnifiedAttempt or derived
                        AttemptNumber = attempt.AttemptNumber,
                        Level = attempt.Level,
                        Timestamp = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                        QuestionType = attempt.QuestionType ?? "unknown",
                        UserAnswer = attempt.UserAnswer ?? "",
                        IsCorrect = attempt.IsCorrect,
                        Score = attempt.Score,
                        ResponseTimeMs = attempt.ResponseTimeMs,
                        QuestionContent = questionContent.Item1,
                        CorrectAnswer = questionContent.Item2,
                        QuestionData = questionContent.Item3 // Include the rich question data JSON
                    };

                    detailedAttempts.Add(detail);
                }

                return detailedAttempts.OrderByDescending(a => DateTime.Parse(a.Timestamp)).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetDetailedAttemptsForAtomAsync for atom {atomId}: {ex.Message}");
                return new List<AttemptDetail>();
            }
        }

        private async Task<(string, string, string)> GetQuestionContentAsync(string attemptId, string atomId, int level, string questionId = null)
        {
            Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Looking for question with attemptId: {attemptId}, atomId: {atomId}, level: {level}, questionId: {questionId}");

            try
            {
                // Method 1: If we have a specific QuestionId, try to find by QuestionId first (most accurate)
                // This is the primary method for the enhanced multiple questions system
                if (!string.IsNullOrEmpty(questionId))
                {
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Using enhanced storage - finding by QuestionId: {questionId}");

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
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Enhanced Method 1 (QuestionId) returned {response.Items.Count} questions");

                    if (response.Items.Count > 0)
                    {
                        var questionData = ExtractQuestionData(response.Items[0], atomId, level);
                        Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Successfully found question using QuestionId - Type: {response.Items[0].GetValueOrDefault("QuestionType")?.S}, Sequence: {response.Items[0].GetValueOrDefault("QuestionSequence")?.N}");
                        return questionData;
                    }
                    else
                    {
                        Console.WriteLine($"[DEBUG] GetQuestionContentAsync: No question found with QuestionId {questionId}, falling back to legacy methods");
                    }
                }

                // Method 2: Try to find by AtomId_Level composite key (fallback)
                string atomIdLevel = $"{atomId}#{level}";
                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Trying to find by AtomId_Level: {atomIdLevel}");

                var scanRequest2 = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "AtomId_Level = :atomIdLevel",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomIdLevel", new AttributeValue { S = atomIdLevel } }
                    },
                    Limit = 1
                };

                var response2 = await _dynamoDbClient.ScanAsync(scanRequest2);
                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Method 2 (AtomId_Level) returned {response2.Items.Count} questions");

                // Method 3: If not found, try by AtomId and Level separately
                if (response2.Items.Count == 0)
                {
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Method 2 failed, trying Method 3 (AtomId + Level)");
                    var scanRequest3 = new ScanRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName,
                        FilterExpression = "AtomId = :atomId AND #level = :level",
                        ExpressionAttributeNames = new Dictionary<string, string>
                        {
                            { "#level", "Level" }
                        },
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomId", new AttributeValue { S = atomId } },
                            { ":level", new AttributeValue { N = level.ToString() } }
                        },
                        Limit = 1
                    };

                    response2 = await _dynamoDbClient.ScanAsync(scanRequest3);
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Method 3 (AtomId + Level) returned {response2.Items.Count} questions");
                }

                // Method 4: If still not found, try broader search by AtomId only and filter by level
                if (response2.Items.Count == 0)
                {
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Method 3 failed, trying Method 4 (AtomId only)");
                    var scanRequest4 = new ScanRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName,
                        FilterExpression = "AtomId = :atomId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomId", new AttributeValue { S = atomId } }
                        }
                    };

                    response2 = await _dynamoDbClient.ScanAsync(scanRequest4);
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Method 4 (AtomId only) returned {response2.Items.Count} questions");

                    // Filter by level manually if we found multiple items
                    if (response2.Items.Count > 0)
                    {
                        var filteredItems = response2.Items.Where(item =>
                            item.ContainsKey("Level") &&
                            item["Level"].N != null &&
                            int.Parse(item["Level"].N) == level).ToList();

                        Console.WriteLine($"[DEBUG] GetQuestionContentAsync: After level filtering: {filteredItems.Count} questions");

                        if (filteredItems.Count > 0)
                        {
                            response2.Items = filteredItems;
                        }
                        else
                        {
                            response2.Items.Clear();
                        }
                    }
                }

                if (response2.Items.Count > 0)
                {
                    return ExtractQuestionData(response2.Items[0], atomId, level);
                }

                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: No question found for atom {atomId}, level {level} after trying all methods");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetQuestionContentAsync for attempt {attemptId}: {ex.Message}");
                Console.WriteLine($"[ERROR] GetQuestionContentAsync stack trace: {ex.StackTrace}");
            }

            return ("Question not available", "Answer not available", null);
        }

        private (string, string, string) ExtractQuestionData(Dictionary<string, AttributeValue> item, string atomId, int level)
        {
            // Extract question content and correct answer with safe checks
            string questionContent = "Question not available";
            string correctAnswer = "Answer not available";
            string questionData = null;

            // Debug: Log all available keys in the item
            Console.WriteLine($"[DEBUG] ExtractQuestionData: Available keys in item: {string.Join(", ", item.Keys)}");

            if (item.ContainsKey("QuestionContent") && item["QuestionContent"].S != null)
            {
                questionContent = item["QuestionContent"].S;
                Console.WriteLine($"[DEBUG] ExtractQuestionData: Found QuestionContent: {questionContent.Substring(0, Math.Min(50, questionContent.Length))}...");
            }
            else if (item.ContainsKey("Content") && item["Content"].S != null)
            {
                questionContent = item["Content"].S;
                Console.WriteLine($"[DEBUG] ExtractQuestionData: Found Content: {questionContent.Substring(0, Math.Min(50, questionContent.Length))}...");
            }

            if (item.ContainsKey("CorrectAnswer") && item["CorrectAnswer"].S != null)
            {
                correctAnswer = item["CorrectAnswer"].S;
                Console.WriteLine($"[DEBUG] ExtractQuestionData: Found CorrectAnswer: {correctAnswer}");
            }
            else if (item.ContainsKey("Answer") && item["Answer"].S != null)
            {
                correctAnswer = item["Answer"].S;
                Console.WriteLine($"[DEBUG] ExtractQuestionData: Found Answer: {correctAnswer}");
            }

            // Extract additional question data (options, hints, etc.)
            if (item.ContainsKey("QuestionData") && item["QuestionData"].S != null)
            {
                questionData = item["QuestionData"].S;
                Console.WriteLine($"[DEBUG] ExtractQuestionData: Found QuestionData: {questionData.Substring(0, Math.Min(100, questionData.Length))}...");
            }

            Console.WriteLine($"[DEBUG] ExtractQuestionData: Successfully extracted question for atom {atomId}, level {level}");
            return (questionContent, correctAnswer, questionData);
        }

        private PerformanceMetrics CalculatePerformanceMetrics(List<UnifiedAttempt> attempts)
        {
            if (!attempts.Any())
            {
                return new PerformanceMetrics();
            }

            var correctAttempts = attempts.Where(a => a.IsCorrect).ToList();
            var totalResponseTime = attempts.Sum(a => a.ResponseTimeMs);
            var averageResponseTime = attempts.Count > 0 ? totalResponseTime / (double)attempts.Count : 0;
            var accuracyRate = attempts.Count > 0 ? (correctAttempts.Count / (double)attempts.Count) * 100 : 0;

            // Calculate consecutive correct answers and longest streak
            int currentStreak = 0;
            int longestStreak = 0;
            int consecutiveCorrect = 0;

            foreach (var attempt in attempts.OrderBy(a => a.Timestamp))
            {
                if (attempt.IsCorrect)
                {
                    currentStreak++;
                    consecutiveCorrect++;
                    longestStreak = Math.Max(longestStreak, currentStreak);
                }
                else
                {
                    currentStreak = 0;
                }
            }

            // Calculate level performance
            var levelPerformance = new Dictionary<int, double>();
            for (int level = 1; level <= 3; level++)
            {
                var levelAttempts = attempts.Where(a => a.Level == level).ToList();
                if (levelAttempts.Any())
                {
                    var levelCorrect = levelAttempts.Where(a => a.IsCorrect).Count();
                    levelPerformance[level] = (levelCorrect / (double)levelAttempts.Count) * 100;
                }
                else
                {
                    levelPerformance[level] = 0;
                }
            }

            return new PerformanceMetrics
            {
                AverageResponseTime = Math.Round(averageResponseTime, 2),
                AccuracyRate = Math.Round(accuracyRate, 2),
                TotalReviewSessions = attempts.Select(a => a.Timestamp.Date).Distinct().Count(),
                FirstReviewDate = attempts.Min(a => a.Timestamp).ToString("yyyy-MM-ddTHH:mm:ssZ"),
                LastReviewDate = attempts.Max(a => a.Timestamp).ToString("yyyy-MM-ddTHH:mm:ssZ"),
                ConsecutiveCorrectAnswers = consecutiveCorrect,
                LongestStreak = longestStreak,
                LevelPerformance = levelPerformance
            };
        }
    }


}
