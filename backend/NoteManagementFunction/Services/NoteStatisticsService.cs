using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;
using NoteManagementFunction.Handlers;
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
        private readonly string _atomsTableName;
        private readonly string _unifiedAttemptsTableName;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _unifiedSessionQuestionsTableName;
        private readonly string _notesTableName;

        public NoteStatisticsService(IAmazonDynamoDB dynamoDbClient)
        {
            _dynamoDbClient = dynamoDbClient;
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _unifiedSessionQuestionsTableName = Environment.GetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE_NAME") ?? "UnifiedSessionQuestions";
            _notesTableName = Environment.GetEnvironmentVariable("NOTES_TABLE_NAME") ?? "Notes";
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

                // Get all atoms for this note
                var atoms = await GetAtomsForNoteAsync(noteId);
                Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: Found {atoms.Count} atoms for note");

                if (!atoms.Any())
                {
                    Console.WriteLine($"[DEBUG] GetNoteStatisticsAsync: No atoms found, returning empty statistics");
                    return new NoteStatisticsResponse
                    {
                        NoteId = noteId,
                        NoteTitle = note.Title,
                        TotalAtoms = 0,
                        ReviewedAtoms = 0,
                        NotReviewedAtoms = 0,
                        CompletedAtoms = 0,
                        FailedAtoms = 0,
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
                var averageScore = totalScores.Any() ? totalScores.Average() : 0;

                return new NoteStatisticsResponse
                {
                    NoteId = noteId,
                    NoteTitle = note.Title,
                    TotalAtoms = atoms.Count,
                    ReviewedAtoms = reviewedAtoms,
                    NotReviewedAtoms = atoms.Count - reviewedAtoms,
                    CompletedAtoms = completedAtoms,
                    FailedAtoms = failedAtoms,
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

        private async Task<List<Common.Models.Atom>> GetAtomsForNoteAsync(string noteId)
        {
            try
            {
                Console.WriteLine($"[DEBUG] GetAtomsForNoteAsync: Looking for atoms with noteId: {noteId}");

                // Try to query using GSI first, fall back to scan if GSI doesn't exist
                QueryResponse response;
                try
                {
                    var queryRequest = new QueryRequest
                    {
                        TableName = _atomsTableName,
                        IndexName = "NoteId-index", // GSI on NoteId
                        KeyConditionExpression = "NoteId = :noteId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":noteId", new AttributeValue { S = noteId } }
                        }
                    };

                    Console.WriteLine($"[DEBUG] GetAtomsForNoteAsync: Querying table: {_atomsTableName} with index: NoteId-index");
                    response = await _dynamoDbClient.QueryAsync(queryRequest);
                }
                catch (Exception queryEx)
                {
                    Console.WriteLine($"[DEBUG] GetAtomsForNoteAsync: GSI query failed, falling back to scan: {queryEx.Message}");

                    // Fall back to scan if GSI doesn't exist
                    var scanRequest = new ScanRequest
                    {
                        TableName = _atomsTableName,
                        FilterExpression = "NoteId = :noteId",
                        ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                        {
                            { ":noteId", new AttributeValue { S = noteId } }
                        }
                    };

                    var scanResponse = await _dynamoDbClient.ScanAsync(scanRequest);
                    response = new QueryResponse
                    {
                        Items = scanResponse.Items,
                        Count = scanResponse.Count
                    };
                }
                Console.WriteLine($"[DEBUG] GetAtomsForNoteAsync: Query returned {response.Items.Count} atoms");

                var atoms = new List<Common.Models.Atom>();

                foreach (var item in response.Items)
                {
                    atoms.Add(new Common.Models.Atom
                    {
                        AtomId = item["AtomId"].S,
                        Title = item.ContainsKey("Title") ? item["Title"].S : "Untitled Atom",
                        Content = item.ContainsKey("Content") ? item["Content"].S : "",
                        NoteId = item["NoteId"].S,
                        UserId = item["UserId"].S
                    });
                }

                return atoms;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetAtomsForNoteAsync: {ex.Message}");
                return new List<Common.Models.Atom>();
            }
        }

        private async Task<AtomStatisticsResponse> GetAtomStatisticsAsync(Common.Models.Atom atom)
        {
            try
            {
                // Get all attempts for this atom
                var attempts = await GetAtomAttemptsAsync(atom.AtomId);
                
                // Analyze attempts to determine current status and statistics
                var level1Scores = attempts.Where(a => a.Level == 1).Select(a => a.Score).ToList();
                var level2Scores = attempts.Where(a => a.Level == 2).Select(a => a.Score).ToList();
                var level3Scores = attempts.Where(a => a.Level == 3).Select(a => a.Score).ToList();

                var totalAttempts = attempts.Count;
                var successfulAttempts = attempts.Count(a => a.IsCorrect);
                var lastAttempt = attempts.OrderByDescending(a => a.Timestamp).FirstOrDefault();

                // Determine review status
                var reviewStatus = DetermineReviewStatus(attempts);
                var currentLevel = DetermineCurrentLevel(attempts);
                var nextReviewLevel = DetermineNextReviewLevel(attempts, reviewStatus);

                // Get failure details if applicable
                AtomFailureDetailsResponse failureDetails = null;
                if (reviewStatus == "failed")
                {
                    var lastFailedAttempt = attempts.Where(a => !a.IsCorrect).OrderByDescending(a => a.Timestamp).FirstOrDefault();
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

                // Get enhanced review data
                var recentSessions = await GetRecentReviewSessionsForAtomAsync(atom.AtomId);
                var detailedAttempts = await GetDetailedAttemptsForAtomAsync(atom.AtomId, attempts);
                var performanceMetrics = CalculatePerformanceMetrics(attempts);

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

        private string DetermineReviewStatus(List<UnifiedAttempt> attempts)
        {
            if (!attempts.Any())
                return "not_started";

            var level3Attempts = attempts.Where(a => a.Level == 3).ToList();
            if (level3Attempts.Any() && level3Attempts.Any(a => a.IsCorrect && a.Score >= 80))
                return "completed";

            var recentFailures = attempts.Where(a => !a.IsCorrect).OrderByDescending(a => a.Timestamp).Take(3);
            if (recentFailures.Count() >= 3)
                return "failed";

            return "in_progress";
        }

        private int DetermineCurrentLevel(List<UnifiedAttempt> attempts)
        {
            if (!attempts.Any())
                return 1;

            var maxLevel = attempts.Max(a => a.Level);
            var lastSuccessfulLevel = attempts.Where(a => a.IsCorrect).DefaultIfEmpty().Max(a => a?.Level ?? 0);
            
            return Math.Max(1, lastSuccessfulLevel);
        }

        private int DetermineNextReviewLevel(List<UnifiedAttempt> attempts, string reviewStatus)
        {
            if (reviewStatus == "completed")
                return 3;

            if (!attempts.Any())
                return 1;

            var currentLevel = DetermineCurrentLevel(attempts);
            var lastAttempt = attempts.OrderByDescending(a => a.Timestamp).First();

            if (lastAttempt.IsCorrect && lastAttempt.Score >= 70)
                return Math.Min(3, currentLevel + 1);

            return currentLevel;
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
                    var questionContent = await GetQuestionContentAsync(attempt.AttemptId, atomId, attempt.Level);

                    var detail = new AttemptDetail
                    {
                        AttemptId = attempt.AttemptId,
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
                        CorrectAnswer = questionContent.Item2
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

        private async Task<(string, string)> GetQuestionContentAsync(string attemptId, string atomId, int level)
        {
            Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Looking for question with atomId: {atomId}, level: {level}");

            try
            {
                // Use scan operation with filter on AtomId and Level
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedSessionQuestionsTableName,
                    FilterExpression = "contains(QuestionKey, :atomId) AND #level = :level",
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

                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Scanning table: {_unifiedSessionQuestionsTableName}");
                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Scan returned {response.Items.Count} questions");

                if (response.Items.Count > 0)
                {
                    var item = response.Items[0];

                    // Extract question content and correct answer with safe checks
                    string questionContent = "Question not available";
                    string correctAnswer = "Answer not available";

                    if (item.ContainsKey("QuestionContent") && item["QuestionContent"].S != null)
                        questionContent = item["QuestionContent"].S;
                    else if (item.ContainsKey("Content") && item["Content"].S != null)
                        questionContent = item["Content"].S;

                    if (item.ContainsKey("CorrectAnswer") && item["CorrectAnswer"].S != null)
                        correctAnswer = item["CorrectAnswer"].S;
                    else if (item.ContainsKey("Answer") && item["Answer"].S != null)
                        correctAnswer = item["Answer"].S;

                    Console.WriteLine($"[DEBUG] GetQuestionContentAsync: Found question for atom {atomId}, level {level}");
                    return (questionContent, correctAnswer);
                }

                Console.WriteLine($"[DEBUG] GetQuestionContentAsync: No question found for atom {atomId}, level {level}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] GetQuestionContentAsync for attempt {attemptId}: {ex.Message}");
            }

            return ("Question not available", "Answer not available");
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
