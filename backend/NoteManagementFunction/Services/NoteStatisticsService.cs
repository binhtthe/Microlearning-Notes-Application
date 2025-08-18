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
using Newtonsoft.Json;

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

                // Calculate statistics (use all attempts for total count, but exclude skipped ones from success count)
                var totalAttempts = attempts.Count;
                var successfulAttempts = validAttempts.Count(a => a.IsCorrect);
                var lastAttempt = attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault();

                // Determine review status based on unified review data (include ALL attempts for status calculation)
                var reviewStatus = DetermineReviewStatusFromUnifiedData(attempts, sessions, atom.AtomId);
                var currentLevel = DetermineCurrentLevelFromUnifiedData(attempts, sessions);
                var nextReviewLevel = DetermineNextReviewLevel(attempts, reviewStatus);

                Console.WriteLine($"[DEBUG] GetAtomStatisticsAsync: Atom {atom.AtomId} - Status: {reviewStatus}, Level: {currentLevel}");

                // Get failure details if applicable (use all attempts including skipped ones for failure analysis)
                AtomFailureDetailsResponse failureDetails = null;
                if (reviewStatus == "failed")
                {
                    var lastFailedAttempt = attempts.Where(a => !a.IsCorrect).OrderByDescending(a => a.Timestamp).FirstOrDefault();
                    if (lastFailedAttempt != null)
                    {
                        // Determine failure reason based on attempt type
                        string failureReason = IsSkippedAttempt(lastFailedAttempt)
                            ? "Atom was skipped by user"
                            : "Failed to meet minimum score requirements";

                        failureDetails = new AtomFailureDetailsResponse
                        {
                            Level = lastFailedAttempt.Level,
                            Reason = failureReason,
                            Timestamp = lastFailedAttempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ")
                        };
                    }
                }

                // Process session data for enhanced statistics
                var recentSessions = ProcessSessionsForStatistics(sessions);
                var detailedAttempts = await GetDetailedAttemptsForAtomAsync(atom.AtomId, validAttempts);
                var performanceMetrics = CalculatePerformanceMetrics(attempts);
                var questionHistory = await GetQuestionHistoryForAtomAsync(atom.AtomId, sessionQuestions, validAttempts);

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
                    Performance = performanceMetrics,
                    QuestionHistory = questionHistory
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

                // Parse EvaluationResult for Level 2 and Level 3 questions to extract feedback
                UnifiedEvaluationResult evaluationResult = null;
                string evaluationResultJson = null;

                if ((level == 2 || level == 3) && item.ContainsKey("EvaluationResult") && !string.IsNullOrEmpty(item["EvaluationResult"].S))
                {
                    try
                    {
                        evaluationResultJson = item["EvaluationResult"].S; // Store the raw JSON for Level 3 processing
                        evaluationResult = JsonConvert.DeserializeObject<UnifiedEvaluationResult>(item["EvaluationResult"].S);
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"[WARNING] Failed to parse EvaluationResult for Level {level} attempt {attemptId}: {ex.Message}");
                    }
                }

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
                    EvaluationResult = evaluationResult, // Include evaluation result for Level 2 and 3
                    EvaluationResultJson = evaluationResultJson // Store raw JSON for Level 3 processing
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
                // Use a broader scan since AtomProgresses is a complex JSON structure
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    FilterExpression = "contains(AtomProgresses, :atomId) OR contains(AtomProgresses, :atomIdQuoted)",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        { ":atomId", new AttributeValue { S = atomId } },
                        { ":atomIdQuoted", new AttributeValue { S = $"\"{atomId}\"" } } // Try with quotes in case JSON is formatted
                    },
                    Limit = 100 // Increase limit to catch more sessions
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
                            // Check if this session actually contains the atom in its AtomProgresses
                            bool containsAtom = session.AtomProgresses?.Any(ap => ap.AtomId == atomId) ?? false;

                            if (containsAtom)
                            {
                                sessions.Add(session);
                                Console.WriteLine($"[DEBUG] GetOptimizedReviewSessionsForAtomAsync: Session {session.SessionId} contains atom {atomId}");
                            }
                            else
                            {
                                Console.WriteLine($"[DEBUG] GetOptimizedReviewSessionsForAtomAsync: Session {session.SessionId} does not contain atom {atomId}");
                            }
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
        /// Get optimized session questions for an atom using GSI for better performance
        /// </summary>
        private async Task<List<UnifiedSessionQuestion>> GetOptimizedSessionQuestionsForAtomAsync(string atomId)
        {
            Console.WriteLine($"[DEBUG] GetOptimizedSessionQuestionsForAtomAsync: Looking for questions for atomId: {atomId}");
            var questions = new List<UnifiedSessionQuestion>();

            try
            {
                // Query each level separately using the AtomId_Level-QuestionSequence-index GSI
                var levels = new[] { 1, 2, 3 };

                foreach (var level in levels)
                {
                    var atomLevelKey = $"{atomId}#{level}";

                    var queryRequest = new QueryRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName,
                        IndexName = "AtomId_Level-QuestionSequence-index",
                        KeyConditionExpression = "AtomId_Level = :atomLevel",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomLevel", new AttributeValue { S = atomLevelKey } }
                        },
                        ScanIndexForward = true // Order by QuestionSequence ascending
                    };

                    var response = await _dynamoDbClient.QueryAsync(queryRequest);
                    Console.WriteLine($"[DEBUG] GetOptimizedSessionQuestionsForAtomAsync: Found {response.Items.Count} questions for atom {atomId} level {level}");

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
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetOptimizedSessionQuestionsForAtomAsync for atom {atomId}: {ex.Message}");
            }

            Console.WriteLine($"[DEBUG] GetOptimizedSessionQuestionsForAtomAsync: Total {questions.Count} questions retrieved for atom {atomId}");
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
                if (item.ContainsKey("AtomProgresses"))
                {
                    try
                    {
                        // Check if AtomProgresses is stored as a JSON string (new format)
                        if (item["AtomProgresses"].S != null)
                        {
                            var atomProgressesJson = item["AtomProgresses"].S;
                            var atomProgressList = System.Text.Json.JsonSerializer.Deserialize<List<Dictionary<string, object>>>(atomProgressesJson);

                            for (int i = 0; i < atomProgressList.Count; i++)
                            {
                                var atomProgressItem = atomProgressList[i];
                                if (atomProgressItem.ContainsKey("AtomId"))
                                {
                                    var atomId = atomProgressItem["AtomId"].ToString();
                                    var completionStatus = atomProgressItem.ContainsKey("CompletionStatus")
                                        ? atomProgressItem["CompletionStatus"].ToString()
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
                        }
                        // Check if AtomProgresses is stored as a DynamoDB List (old format)
                        else if (item["AtomProgresses"].L != null)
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
                var questionSequence = item.ContainsKey("QuestionSequence") ? int.Parse(item["QuestionSequence"].N) : 0;
                var generationReason = item.ContainsKey("GenerationReason") ? item["GenerationReason"].S : "";
                var isActive = item.ContainsKey("IsActive") ? (item["IsActive"].BOOL ?? false) : false;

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
                    IsAnswered = isAnswered,
                    QuestionSequence = questionSequence,
                    GenerationReason = generationReason,
                    IsActive = isActive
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

        // Helper methods for parsing dynamic JSON objects
        private string GetJsonProperty(dynamic jsonObj, string propertyName)
        {
            try
            {
                if (jsonObj is System.Text.Json.JsonElement element)
                {
                    if (element.TryGetProperty(propertyName, out var property))
                    {
                        return property.GetString();
                    }
                }
                return null;
            }
            catch
            {
                return null;
            }
        }

        private string[] GetJsonArrayProperty(dynamic jsonObj, string propertyName)
        {
            try
            {
                if (jsonObj is System.Text.Json.JsonElement element)
                {
                    if (element.TryGetProperty(propertyName, out var property) && property.ValueKind == System.Text.Json.JsonValueKind.Array)
                    {
                        var list = new List<string>();
                        foreach (var item in property.EnumerateArray())
                        {
                            if (item.ValueKind == System.Text.Json.JsonValueKind.String)
                            {
                                list.Add(item.GetString());
                            }
                        }
                        return list.ToArray();
                    }
                }
                return new string[0];
            }
            catch
            {
                return new string[0];
            }
        }

        private int? GetJsonNumberProperty(dynamic jsonObj, string propertyName)
        {
            try
            {
                if (jsonObj is System.Text.Json.JsonElement element)
                {
                    if (element.TryGetProperty(propertyName, out var property))
                    {
                        if (property.ValueKind == System.Text.Json.JsonValueKind.Number)
                        {
                            return property.GetInt32();
                        }
                    }
                }
                return null;
            }
            catch
            {
                return null;
            }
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

            // Check if this atom is in progress (user paused at this atom and it hasn't failed)
            if (IsAtomInProgress(atomId, sessions, attempts))
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Atom is in progress (paused at this atom) - in_progress");
                return "in_progress";
            }

            // If there are attempts but no failures and no completion, it's in progress
            if (validAttempts.Any())
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Has {validAttempts.Count} attempts but no completion/failure - in_progress");
                return "in_progress";
            }

            // Check if there are any questions generated for this atom (including unanswered ones)
            // This covers the case where a user generated a question but didn't answer it before pausing
            if (HasGeneratedQuestionsForAtom(atomId))
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: No attempts but has generated questions - in_progress");
                return "in_progress";
            }

            // If no attempts, no sessions, and no generated questions, then it's truly not started
            if (!attempts.Any() && !sessions.Any())
            {
                Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: No attempts, sessions, or generated questions - not_started");
                return "not_started";
            }

            Console.WriteLine($"[DEBUG] DetermineReviewStatusFromUnifiedData: Default case - not_started");
            return "not_started";
        }

        /// <summary>
        /// Check if an atom is currently in progress based on session pause state
        /// An atom is in progress if:
        /// 1. User paused at this atom's index in an active/paused session, AND
        /// 2. The atom hasn't failed at any level, AND
        /// 3. The user has actually started reviewing this atom (has attempts OR has generated questions)
        /// </summary>
        private bool IsAtomInProgress(string atomId, List<UnifiedReviewSession> sessions, List<UnifiedAttempt> attempts)
        {
            // First check if the atom has failed - if so, it's not in progress
            if (HasActualFailure(ValidateAttempts(attempts)))
            {
                Console.WriteLine($"[DEBUG] IsAtomInProgress: Atom {atomId} has failed - not in progress");
                return false;
            }

            // Check if user paused at this atom in any active/paused session
            foreach (var session in sessions)
            {
                // Only check active or paused sessions
                if (session.Status != "active" && session.Status != "paused")
                    continue;

                // Check if this atom is at the current pause position in the session
                if (session.AtomProgresses != null && session.CurrentAtomIndex < session.AtomProgresses.Count)
                {
                    var currentAtom = session.AtomProgresses[session.CurrentAtomIndex];
                    if (currentAtom.AtomId == atomId)
                    {
                        // Check if the user has actually started this atom:
                        // 1. Has attempts (answered questions), OR
                        // 2. Has generated questions (even if unanswered)
                        var validAttempts = ValidateAttempts(attempts);
                        bool hasAttempts = validAttempts.Any();

                        // Check if there are any questions generated for this atom (including unanswered ones)
                        bool hasGeneratedQuestions = HasGeneratedQuestionsForAtom(atomId);

                        if (hasAttempts || hasGeneratedQuestions)
                        {
                            Console.WriteLine($"[DEBUG] IsAtomInProgress: User paused at atom {atomId} (index {session.CurrentAtomIndex}) - has {validAttempts.Count} attempts and {(hasGeneratedQuestions ? "has" : "no")} generated questions - in progress");
                            return true;
                        }
                        else
                        {
                            Console.WriteLine($"[DEBUG] IsAtomInProgress: User paused at atom {atomId} (index {session.CurrentAtomIndex}) but has no attempts or generated questions - not started yet");
                            return false;
                        }
                    }
                }
            }

            Console.WriteLine($"[DEBUG] IsAtomInProgress: Atom {atomId} is not at current pause position in any session");
            return false;
        }

        /// <summary>
        /// Check if there are any questions generated for this atom (including unanswered ones)
        /// This helps determine if the user has started working on an atom even if they haven't submitted answers yet
        /// </summary>
        private bool HasGeneratedQuestionsForAtom(string atomId)
        {
            try
            {
                Console.WriteLine($"[DEBUG] HasGeneratedQuestionsForAtom: Checking for generated questions for atom {atomId}");

                // Query each level separately using the AtomId_Level-QuestionSequence-index GSI
                var levels = new[] { 1, 2, 3 };

                foreach (var level in levels)
                {
                    var atomLevelKey = $"{atomId}#{level}";

                    var queryRequest = new QueryRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName,
                        IndexName = "AtomId_Level-QuestionSequence-index",
                        KeyConditionExpression = "AtomId_Level = :atomLevel",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomLevel", new AttributeValue { S = atomLevelKey } }
                        },
                        Limit = 1 // We only need to know if any questions exist
                    };

                    var response = _dynamoDbClient.QueryAsync(queryRequest).Result;
                    if (response.Items.Count > 0)
                    {
                        Console.WriteLine($"[DEBUG] HasGeneratedQuestionsForAtom: Found {response.Items.Count} questions for atom {atomId} level {level}");
                        return true;
                    }
                }

                Console.WriteLine($"[DEBUG] HasGeneratedQuestionsForAtom: No questions found for atom {atomId}");
                return false;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] HasGeneratedQuestionsForAtom: Error checking questions for atom {atomId}: {ex.Message}");
                // If we can't check, assume no questions to avoid false positives
                return false;
            }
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

        /// <summary>
        /// Helper method to determine if an attempt represents a skipped question
        /// </summary>
        private bool IsSkippedAttempt(UnifiedAttempt attempt)
        {
            if (string.IsNullOrEmpty(attempt.UserAnswer))
                return false;

            // Check for known skip patterns
            var skipPatterns = new[]
            {
                "SKIP_WRONG_ANSWER",
                "This atom was skipped by the user."
            };

            return skipPatterns.Any(pattern =>
                string.Equals(attempt.UserAnswer, pattern, StringComparison.OrdinalIgnoreCase));
        }

        private async Task<List<AttemptDetail>> GetDetailedAttemptsForAtomAsync(string atomId, List<UnifiedAttempt> attempts)
        {
            try
            {
                var detailedAttempts = new List<AttemptDetail>();

                // Filter out skipped attempts before processing
                var validAttempts = attempts.Where(a => !IsSkippedAttempt(a)).ToList();
                Console.WriteLine($"[DEBUG] GetDetailedAttemptsForAtomAsync: Filtered {attempts.Count - validAttempts.Count} skipped attempts out of {attempts.Count} total attempts");

                foreach (var attempt in validAttempts.Take(20)) // Get recent 20 non-skipped attempts
                {
                    // Get question details from UnifiedSessionQuestions table
                    var questionContent = await GetQuestionContentAsync(attempt.AttemptId, atomId, attempt.Level, attempt.QuestionId);

                    // For Level 2 and Level 3 questions, include evaluation feedback in CorrectAnswer field
                    string correctAnswerOrFeedback = questionContent.Item2;
                    string evaluationResultJson = null;

                    if (attempt.Level == 2 && attempt.EvaluationResult != null)
                    {
                        // Use the detailed feedback from evaluation result for Level 2
                        correctAnswerOrFeedback = attempt.EvaluationResult.DetailedFeedback ?? attempt.EvaluationResult.Feedback ?? questionContent.Item2;
                    }
                    else if (attempt.Level == 3 && !string.IsNullOrEmpty(attempt.EvaluationResultJson))
                    {
                        // For Level 3, parse the evaluation result JSON and extract rich feedback data
                        try
                        {
                            // Parse the evaluation result JSON string
                            var evaluationResult = System.Text.Json.JsonSerializer.Deserialize<dynamic>(attempt.EvaluationResultJson);

                            // Create a simplified object with the key feedback data for frontend consumption
                            var feedbackData = new
                            {
                                DetailedFeedback = GetJsonProperty(evaluationResult, "DetailedFeedback"),
                                CorrectAspects = GetJsonArrayProperty(evaluationResult, "CorrectAspects"),
                                Improvements = GetJsonArrayProperty(evaluationResult, "AreasForImprovement"), // Map AreasForImprovement to Improvements for frontend
                                ConceptualUnderstanding = GetJsonNumberProperty(evaluationResult, "ConceptualUnderstanding"),
                                AppliedThinking = GetJsonNumberProperty(evaluationResult, "AppliedThinking"),
                                DepthAndQuality = GetJsonNumberProperty(evaluationResult, "DepthAndQuality"),
                                Communication = GetJsonNumberProperty(evaluationResult, "Communication"),
                                Score = GetJsonNumberProperty(evaluationResult, "Score"),
                                EvaluationLevel = GetJsonProperty(evaluationResult, "EvaluationLevel")
                            };

                            evaluationResultJson = System.Text.Json.JsonSerializer.Serialize(feedbackData);
                            Console.WriteLine($"[DEBUG] Level 3 evaluation result serialized: {evaluationResultJson?.Length ?? 0} chars");
                            // Also use the detailed feedback as the basic feedback
                            correctAnswerOrFeedback = GetJsonProperty(evaluationResult, "DetailedFeedback") ?? GetJsonProperty(evaluationResult, "Feedback") ?? questionContent.Item2;
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine($"[ERROR] Failed to parse Level 3 evaluation result: {ex.Message}");
                            // Fallback: try to extract basic feedback from the JSON string
                            try
                            {
                                var basicResult = System.Text.Json.JsonSerializer.Deserialize<dynamic>(attempt.EvaluationResultJson);
                                correctAnswerOrFeedback = GetJsonProperty(basicResult, "Feedback") ?? questionContent.Item2;
                            }
                            catch
                            {
                                correctAnswerOrFeedback = questionContent.Item2;
                            }
                        }
                    }

                    Console.WriteLine($"[DEBUG] Attempt {attempt.AttemptId} Level {attempt.Level}: evaluationResultJson is {(string.IsNullOrEmpty(evaluationResultJson) ? "null/empty" : "set")} ({evaluationResultJson?.Length ?? 0} chars)");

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
                        CorrectAnswer = correctAnswerOrFeedback, // Use feedback for Level 2/3, correct answer for Level 1
                        QuestionData = !string.IsNullOrEmpty(evaluationResultJson) ? evaluationResultJson : questionContent.Item3 // Use evaluation result JSON for Level 3, question data for others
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
                // NEW OPTIMIZED APPROACH: Use the new table schema with SessionId + QuestionId as primary key
                // This allows multiple questions per session-atom-level combination

                // Method 1: Direct Query using QuestionId (most efficient and accurate)
                if (!string.IsNullOrEmpty(questionId))
                {
                    // First, get the session for this attempt
                    var sessionId = await GetSessionIdForAttemptAsync(attemptId);
                    if (!string.IsNullOrEmpty(sessionId))
                    {
                        Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Found sessionId {sessionId}, querying by QuestionId {questionId}");

                        var getRequest = new GetItemRequest
                        {
                            TableName = _unifiedSessionQuestionsTableName, // Use the configured table name
                            Key = new Dictionary<string, AttributeValue>
                            {
                                { "SessionId", new AttributeValue { S = sessionId } },
                                { "QuestionId", new AttributeValue { S = questionId } }
                            }
                        };

                        var getResponse = await _dynamoDbClient.GetItemAsync(getRequest);
                        Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Direct QuestionId lookup returned {(getResponse.Item.Count > 0 ? "1" : "0")} questions");

                        if (getResponse.Item.Count > 0)
                        {
                            Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Successfully found question using new schema - Type: {getResponse.Item.GetValueOrDefault("QuestionType")?.S}");
                            return ExtractQuestionData(getResponse.Item, atomId, level);
                        }
                        else
                        {
                            Console.WriteLine($"[DEBUG] GetQuestionContentAsync: QuestionId {questionId} not found in new table, trying fallback methods");
                        }
                    }
                }

                // Method 2: Fallback to GSI query by AtomId_Level (for cases where QuestionId lookup fails)
                var sessionIdFallback = await GetSessionIdForAttemptAsync(attemptId);
                if (!string.IsNullOrEmpty(sessionIdFallback))
                {
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Trying GSI fallback for atom {atomId}, level {level}");

                    string atomIdLevel = $"{atomId}#{level}";
                    var gsiQueryRequest = new QueryRequest
                    {
                        TableName = _unifiedSessionQuestionsTableName, // Use the configured table name
                        IndexName = "AtomId_Level-QuestionSequence-index",
                        KeyConditionExpression = "AtomId_Level = :atomIdLevel",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":atomIdLevel", new AttributeValue { S = atomIdLevel } }
                        },
                        ScanIndexForward = true, // Order by QuestionSequence ascending
                        Limit = 10 // Get multiple questions for this atom/level
                    };

                    var gsiResponse = await _dynamoDbClient.QueryAsync(gsiQueryRequest);
                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: GSI query returned {gsiResponse.Items.Count} questions");

                    if (gsiResponse.Items.Count > 0)
                    {
                        // If we have a specific QuestionId, try to find it in the results
                        if (!string.IsNullOrEmpty(questionId))
                        {
                            var matchingItem = gsiResponse.Items.FirstOrDefault(item =>
                                item.ContainsKey("QuestionId") && item["QuestionId"].S == questionId);

                            if (matchingItem != null)
                            {
                                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Found matching QuestionId in GSI results");
                                return ExtractQuestionData(matchingItem, atomId, level);
                            }
                        }

                        // If no specific QuestionId or not found, return the first question
                        Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Using first question from GSI results - Type: {gsiResponse.Items[0].GetValueOrDefault("QuestionType")?.S}");
                        return ExtractQuestionData(gsiResponse.Items[0], atomId, level);
                    }
                }

                // Method 3: Final fallback - Generate question content based on attempt data
                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: No question found in new table, generating from attempt data");
                return await GenerateQuestionContentFromAttemptData(attemptId, atomId, level);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetQuestionContentAsync for attempt {attemptId}: {ex.Message}");
                Console.WriteLine($"[ERROR] GetQuestionContentAsync stack trace: {ex.StackTrace}");
            }

            return ("Question not available", "Answer not available", null);
        }

        private async Task<string> GetSessionIdForAttemptAsync(string attemptId)
        {
            try
            {
                // UnifiedAttempts table uses AttemptId as primary key, so we can use GetItem
                var getRequest = new GetItemRequest
                {
                    TableName = "UnifiedAttempts",
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "AttemptId", new AttributeValue { S = attemptId } }
                    },
                    ProjectionExpression = "SessionId"
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item.Count > 0 && response.Item.ContainsKey("SessionId"))
                {
                    return response.Item["SessionId"].S;
                }

                Console.WriteLine($"[DEBUG] GetSessionIdForAttemptAsync: No session found for attempt {attemptId}");
                return null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetSessionIdForAttemptAsync for {attemptId}: {ex.Message}");
                return null;
            }
        }

        private async Task<(string, string, string)> GenerateQuestionContentFromAttemptData(string attemptId, string atomId, int level)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GenerateQuestionContentFromAttemptData: Getting attempt data for {attemptId}");

                // Get the attempt data to find the question type using efficient GetItem
                var getRequest = new GetItemRequest
                {
                    TableName = "UnifiedAttempts",
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "AttemptId", new AttributeValue { S = attemptId } }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item.Count > 0)
                {
                    var attemptItem = response.Item;
                    var questionType = attemptItem.ContainsKey("QuestionType") ? attemptItem["QuestionType"].S : "unknown";

                    Console.WriteLine($"[DEBUG] GenerateQuestionContentFromAttemptData: Found question type: {questionType}");

                    // Get atom content for context
                    var atomContent = await GetAtomContentForQuestionGeneration(atomId);

                    string questionContent = GenerateQuestionTextByType(questionType, atomContent);
                    string correctAnswer = "Answer not available";

                    Console.WriteLine($"[DEBUG] GenerateQuestionContentFromAttemptData: Generated question: {questionContent.Substring(0, Math.Min(50, questionContent.Length))}...");

                    return (questionContent, correctAnswer, null);
                }

                Console.WriteLine($"[DEBUG] GenerateQuestionContentFromAttemptData: No attempt found for {attemptId}");
                return ("Question not available", "Answer not available", null);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GenerateQuestionContentFromAttemptData: {ex.Message}");
                return ("Question not available", "Answer not available", null);
            }
        }

        private string GenerateQuestionTextByType(string questionType, string atomContent)
        {
            switch (questionType?.ToLower())
            {
                case "multiple_choice":
                    return $"What is the main concept in: {atomContent}?";
                case "fill_in_blank":
                    return $"Complete the following statement based on: {atomContent}";
                case "matching":
                    return "Match the following terms with their descriptions";
                case "expression":
                    return $"In your own words, explain what you understand about: {atomContent}";
                case "application":
                    return $"Apply your knowledge in a practical scenario based on: {atomContent}";
                case "true_false":
                    return $"True or False: Based on the concept: {atomContent}";
                default:
                    return $"Question about: {atomContent}";
            }
        }

        private async Task<string> GetAtomContentForQuestionGeneration(string atomId)
        {
            try
            {
                var getRequest = new GetItemRequest
                {
                    TableName = "Atoms",
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "AtomId", new AttributeValue { S = atomId } }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item.ContainsKey("Content") && response.Item["Content"].S != null)
                {
                    var content = response.Item["Content"].S;
                    // Truncate content if too long for question generation
                    return content.Length > 100 ? content.Substring(0, 100) + "..." : content;
                }

                return "this concept";
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetAtomContentForQuestionGeneration for {atomId}: {ex.Message}");
                return "this concept";
            }
        }

        private (string, string, string) ExtractQuestionDataFromJson(string questionDataJson, string atomId, int level)
        {
            try
            {
                Console.WriteLine($"[DEBUG] ExtractQuestionDataFromJson: Parsing JSON for atom {atomId}, level {level}");

                // Parse the JSON to extract the actual question data
                var questionObj = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, object>>(questionDataJson);

                string questionContent = "Question not available";
                string correctAnswer = "Answer not available";

                // Extract question text
                if (questionObj.ContainsKey("Question"))
                {
                    questionContent = questionObj["Question"].ToString();
                }

                // Extract correct answer
                if (questionObj.ContainsKey("CorrectAnswer"))
                {
                    correctAnswer = questionObj["CorrectAnswer"].ToString();
                }

                Console.WriteLine($"[DEBUG] ExtractQuestionDataFromJson: Successfully extracted - Question: {questionContent.Substring(0, Math.Min(50, questionContent.Length))}...");
                return (questionContent, correctAnswer, questionDataJson);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] ExtractQuestionDataFromJson: Failed to parse JSON: {ex.Message}");
                return ("Question not available", "Answer not available", questionDataJson);
            }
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

        /// <summary>
        /// Get comprehensive question history for an atom, including both answered and unanswered (swapped) questions
        /// </summary>
        private async Task<List<SessionQuestionHistoryItem>> GetQuestionHistoryForAtomAsync(
            string atomId,
            List<UnifiedSessionQuestion> sessionQuestions,
            List<UnifiedAttempt> attempts)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetQuestionHistoryForAtomAsync: Processing {sessionQuestions.Count} questions and {attempts.Count} attempts for atom {atomId}");

                var questionHistory = new List<SessionQuestionHistoryItem>();

                // Create a lookup dictionary for attempts by QuestionId for faster matching
                // Filter out skipped attempts from the lookup
                var attemptsByQuestionId = attempts
                    .Where(a => !string.IsNullOrEmpty(a.QuestionId) && !IsSkippedAttempt(a))
                    .GroupBy(a => a.QuestionId)
                    .ToDictionary(g => g.Key, g => g.OrderByDescending(a => a.Timestamp).First()); // Get the latest non-skipped attempt for each question

                Console.WriteLine($"[DEBUG] GetQuestionHistoryForAtomAsync: Filtered out skipped attempts, {attemptsByQuestionId.Count} valid attempts remain");

                // Process all questions for this atom
                foreach (var question in sessionQuestions.OrderByDescending(q => q.GeneratedAt))
                {
                    // Check if this question has any valid (non-skipped) attempts
                    var hasValidAttempt = attemptsByQuestionId.ContainsKey(question.QuestionId);

                    // Check if this question was only answered with skip patterns
                    var allAttemptsForQuestion = attempts.Where(a => a.QuestionId == question.QuestionId).ToList();
                    var hasOnlySkippedAttempts = allAttemptsForQuestion.Any() && allAttemptsForQuestion.All(IsSkippedAttempt);

                    // Skip questions that were only answered with skip patterns
                    if (hasOnlySkippedAttempts)
                    {
                        Console.WriteLine($"[DEBUG] GetQuestionHistoryForAtomAsync: Skipping question {question.QuestionId} as it only has skipped attempts");
                        continue;
                    }

                    var historyItem = new SessionQuestionHistoryItem
                    {
                        QuestionId = question.QuestionId,
                        SessionId = question.SessionId,
                        Level = question.Level,
                        QuestionType = question.QuestionType,
                        QuestionContent = question.QuestionContent,
                        CorrectAnswer = question.CorrectAnswer,
                        QuestionData = question.QuestionData,
                        GeneratedAt = question.GeneratedAt.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                        IsActive = question.IsActive,
                        QuestionSequence = question.QuestionSequence
                    };

                    // Check if this question was answered with a valid (non-skipped) attempt
                    if (hasValidAttempt && attemptsByQuestionId.TryGetValue(question.QuestionId, out var attempt))
                    {
                        historyItem.IsAnswered = true;
                        historyItem.AttemptId = attempt.AttemptId;
                        historyItem.UserAnswer = attempt.UserAnswer;
                        historyItem.IsCorrect = attempt.IsCorrect;
                        historyItem.Score = attempt.Score;
                        historyItem.ResponseTimeMs = attempt.ResponseTimeMs;
                        historyItem.AnsweredAt = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ssZ");
                    }
                    else
                    {
                        historyItem.IsAnswered = false;
                    }

                    questionHistory.Add(historyItem);
                }

                Console.WriteLine($"[DEBUG] GetQuestionHistoryForAtomAsync: Created {questionHistory.Count} question history items for atom {atomId}");
                Console.WriteLine($"[DEBUG] Answered questions: {questionHistory.Count(q => q.IsAnswered)}, Unanswered: {questionHistory.Count(q => !q.IsAnswered)}");

                return questionHistory;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetQuestionHistoryForAtomAsync for atom {atomId}: {ex.Message}");
                return new List<SessionQuestionHistoryItem>();
            }
        }
    }


}
