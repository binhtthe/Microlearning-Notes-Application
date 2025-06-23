using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Newtonsoft.Json;
using ReviewSystemFunction.Services.Level1;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level1
{
    /// <summary>
    /// Implementation of Level 1 (Basic Recognition) review session service
    /// Focused only on Level 1 functionality for simplicity and performance
    /// </summary>
    public class Level1ReviewSessionService : ILevel1ReviewSessionService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly ILevel1EvaluationService _level1EvaluationService;
        private readonly ILevel1QuestionGenerationService _level1QuestionGenerationService;
        private readonly IThreeLevelReviewService _threeLevelReviewService;
        private readonly string _atomsTableName;
        private readonly string _reviewSessionsTableName;
        private readonly string _level1ResponsesTableName;

        public Level1ReviewSessionService(
            IAmazonDynamoDB dynamoDbClient,
            ILevel1EvaluationService level1EvaluationService,
            ILevel1QuestionGenerationService level1QuestionGenerationService,
            IThreeLevelReviewService threeLevelReviewService)
        {
            _dynamoDbClient = dynamoDbClient;
            _level1EvaluationService = level1EvaluationService;
            _level1QuestionGenerationService = level1QuestionGenerationService;
            _threeLevelReviewService = threeLevelReviewService;
            
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _reviewSessionsTableName = Environment.GetEnvironmentVariable("REVIEW_SESSIONS_TABLE_NAME") ?? "ReviewSessions";
            _level1ResponsesTableName = Environment.GetEnvironmentVariable("LEVEL1_RESPONSES_TABLE_NAME") ?? "Level1Responses";
        }

        public async Task<StartLevel1ReviewSessionResponse> StartLevel1SessionAsync(
            StartLevel1ReviewSessionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Starting Level 1 session for user: {request.UserId}");

            // Check if there's already an active session for today
            var existingSession = await GetTodaysLevel1SessionAsync(request.UserId, context);
            if (existingSession != null)
            {
                context.Logger.LogInformation($"[Level1] Found existing session for today: {existingSession.SessionId}");

                // Return existing session with current progress
                var existingAtoms = await GetAtomsForLevel1ReviewAsync(request.UserId, request.MaxAtoms, context);

                return new StartLevel1ReviewSessionResponse
                {
                    SessionId = existingSession.SessionId,
                    AtomsToReview = existingAtoms.Select(a => new AtomForLevelReview
                    {
                        AtomId = a.AtomId,
                        Title = a.Title,
                        Content = a.Content,
                        CurrentLevel = 1,
                        Level1Status = ParseLevel1Status(a.Level1Status),
                        Level2Status = Common.Enums.AtomLevelStatus.Locked,
                        Level3Status = Common.Enums.AtomLevelStatus.Locked
                    }).ToList(),
                    TotalAtoms = existingAtoms.Length,
                    EstimatedTimeMinutes = existingAtoms.Length * 2,
                    CurrentAtomId = existingAtoms.FirstOrDefault()?.AtomId,
                    CurrentQuestion = null, // Will be generated when needed
                    Message = $"Continuing today's Level 1 review session with {existingAtoms.Length} atoms",
                    Progress = await CalculateLevel1SessionProgressAsync(existingSession.SessionId, context),
                    Settings = existingSession.Settings
                };
            }

            // Get atoms that need Level 1 review
            var atomsForReview = await GetAtomsForLevel1ReviewAsync(request.UserId, request.MaxAtoms, context);

            if (!atomsForReview.Any())
            {
                context.Logger.LogInformation($"[Level1] No atoms found for Level 1 review");
                return new StartLevel1ReviewSessionResponse
                {
                    SessionId = "",
                    Message = "No atoms available for Level 1 review at this time.",
                    TotalAtoms = 0
                };
            }

            // Create new session for today
            var sessionId = Guid.NewGuid().ToString();
            var session = new Level1ReviewSession
            {
                SessionId = sessionId,
                UserId = request.UserId,
                SessionType = "level1_review",
                Status = "active",
                CreatedAt = DateTime.UtcNow,
                AtomsToReview = atomsForReview.Select(a => a.AtomId).ToList(),
                TotalAtoms = atomsForReview.Length,
                CurrentAtomIndex = 0,
                CompletedAtoms = 0,
                Settings = new Level1SessionSettings
                {
                    ShowHints = request.ShowHints,
                    PreferredQuestionTypes = request.PreferredQuestionTypes ?? new List<string>(),
                    DisabledQuestionTypes = request.DisabledQuestionTypes ?? new List<string>(),
                    MaxAttemptsPerAtom = 3,
                    AutoProgressOnCorrect = true
                }
            };

            // Save session to DynamoDB
            await SaveLevel1SessionAsync(session, context);

            // Generate first question if we have atoms
            LevelQuestionData currentQuestion = null;
            if (atomsForReview.Any())
            {
                var firstAtom = atomsForReview[0];
                var preferences = new Level1QuestionPreferences
                {
                    PreferredQuestionTypes = request.PreferredQuestionTypes ?? new List<string>(),
                    DisabledQuestionTypes = request.DisabledQuestionTypes ?? new List<string>(),
                    ShowHints = request.ShowHints,
                    LastQuestionType = firstAtom.LastLevel1QuestionType
                };

                currentQuestion = await _level1QuestionGenerationService.GenerateLevel1QuestionAsync(
                    firstAtom.AtomId, firstAtom.Content, preferences, context);
            }

            context.Logger.LogInformation($"[Level1] Created Level 1 session {sessionId} with {atomsForReview.Length} atoms");

            return new StartLevel1ReviewSessionResponse
            {
                SessionId = sessionId,
                AtomsToReview = atomsForReview.Select(a => new AtomForLevelReview
                {
                    AtomId = a.AtomId,
                    Title = a.Title,
                    Content = a.Content,
                    CurrentLevel = 1,
                    Level1Status = ParseLevel1Status(a.Level1Status),
                    Level2Status = Common.Enums.AtomLevelStatus.Locked,
                    Level3Status = Common.Enums.AtomLevelStatus.Locked
                }).ToList(),
                TotalAtoms = atomsForReview.Length,
                EstimatedTimeMinutes = atomsForReview.Length * 2, // 2 minutes per atom for Level 1
                CurrentAtomId = atomsForReview.FirstOrDefault()?.AtomId,
                CurrentQuestion = currentQuestion,
                Message = $"Level 1 review session started with {atomsForReview.Length} atoms",
                Progress = new Level1SessionProgress
                {
                    CurrentAtomIndex = 0,
                    TotalAtoms = atomsForReview.Length,
                    CompletedAtoms = 0,
                    CorrectAnswers = 0,
                    TotalAnswers = 0,
                    Status = "in_progress"
                },
                Settings = session.Settings
            };
        }

        public async Task<SubmitLevel1ResponseResponse> SubmitLevel1ResponseAsync(
            string sessionId,
            SubmitLevel1ResponseRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Submitting Level 1 response for session: {sessionId}");

            // Get session
            var session = await GetLevel1SessionFromDbAsync(sessionId, context);
            if (session == null)
            {
                throw new ArgumentException($"Level 1 session not found: {sessionId}");
            }

            // Get current atom
            var currentAtom = await GetAtomForLevel1ReviewAsync(request.AtomId, context);
            if (currentAtom == null)
            {
                throw new ArgumentException($"Atom not found: {request.AtomId}");
            }

            // Generate question for evaluation (we need the correct answer)
            var preferences = new Level1QuestionPreferences
            {
                ShowHints = session.Settings.ShowHints,
                LastQuestionType = currentAtom.LastLevel1QuestionType
            };

            var question = await _level1QuestionGenerationService.GenerateLevel1QuestionAsync(
                currentAtom.AtomId, currentAtom.Content, preferences, context);

            // Use the generated question data for evaluation

            // Evaluate response
            var evaluation = await _level1EvaluationService.EvaluateLevel1ResponseAsync(
                question, request.UserAnswer, context);

            // Update atom Level 1 status
            var reviewResult = new Level1ReviewResult
            {
                IsCorrect = evaluation.IsCorrect,
                Score = evaluation.Score,
                Feedback = evaluation.Feedback,
                NextAction = evaluation.NextAction,
                NextReviewDate = CalculateNextReviewDate(evaluation.IsCorrect, currentAtom.Level1CorrectCount),
                NewInterval = CalculateNewInterval(evaluation.IsCorrect, currentAtom.Level1CorrectCount)
            };

            await UpdateAtomLevel1StatusAsync(currentAtom.AtomId, reviewResult, context);

            // Store response
            await StoreLevel1ResponseAsync(sessionId, request, evaluation, context);

            // Update session progress
            await UpdateLevel1SessionProgressAsync(sessionId, evaluation.IsCorrect, context);

            // Determine next action
            var hasNextQuestion = session.CurrentAtomIndex < session.TotalAtoms - 1;
            var nextAtomId = hasNextQuestion ?
                session.AtomsToReview[session.CurrentAtomIndex + 1] : null;

            context.Logger.LogInformation($"[Level1] Level 1 response processed. IsCorrect: {evaluation.IsCorrect}");

            return new SubmitLevel1ResponseResponse
            {
                IsCorrect = evaluation.IsCorrect,
                Score = evaluation.Score,
                Feedback = evaluation.Feedback,
                Explanation = evaluation.Explanation,
                CorrectAnswer = question.CorrectAnswer,
                NextAction = evaluation.NextAction,
                HasNextQuestion = hasNextQuestion,
                NextAtomId = nextAtomId,
                Progress = await CalculateLevel1SessionProgressAsync(sessionId, context),
                Performance = await CalculateLevel1PerformanceAsync(sessionId, context)
            };
        }

        public async Task<GetLevel1SessionResponse> GetLevel1SessionAsync(string sessionId, ILambdaContext context)
        {
            var session = await GetLevel1SessionFromDbAsync(sessionId, context);
            if (session == null)
            {
                return null;
            }

            return new GetLevel1SessionResponse
            {
                SessionId = session.SessionId,
                Status = session.Status,
                Progress = await CalculateLevel1SessionProgressAsync(sessionId, context),
                Settings = session.Settings,
                CurrentAtomId = session.CurrentAtomIndex < session.AtomsToReview.Count ?
                    session.AtomsToReview[session.CurrentAtomIndex] : null
            };
        }

        public async Task<EndLevel1SessionResponse> EndLevel1SessionAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Ending Level 1 session: {sessionId}");

            var session = await GetLevel1SessionFromDbAsync(sessionId, context);
            if (session == null)
            {
                throw new ArgumentException($"Level 1 session not found: {sessionId}");
            }

            // Update session status
            session.Status = "completed";
            session.EndedAt = DateTime.UtcNow;
            await SaveLevel1SessionAsync(session, context);

            var finalProgress = await CalculateLevel1SessionProgressAsync(sessionId, context);
            var finalPerformance = await CalculateLevel1PerformanceAsync(sessionId, context);

            return new EndLevel1SessionResponse
            {
                SessionId = sessionId,
                FinalProgress = finalProgress,
                FinalMetrics = finalPerformance,
                SessionSummary = GenerateSessionSummary(finalProgress, finalPerformance),
                NextRecommendedSession = DateTime.UtcNow.AddDays(1)
            };
        }

        public async Task<AtomForLevel1Review[]> GetAtomsForLevel1ReviewAsync(
            string userId, int maxAtoms, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Getting atoms for Level 1 review for user: {userId}, maxAtoms: {maxAtoms}");

            // Get atoms directly from database that are ready for Level 1 review
            var level1ReadyAtoms = await GetLevel1ReadyAtomsFromDatabaseAsync(userId, maxAtoms * 2, context);
            context.Logger.LogInformation($"[Level1] Retrieved {level1ReadyAtoms.Count} atoms from database");

            // Filter and map to Level 1 review format
            var filteredAtoms = level1ReadyAtoms.Where(atom => IsAtomReadyForLevel1Review(atom)).ToList();
            context.Logger.LogInformation($"[Level1] After filtering, {filteredAtoms.Count} atoms are ready for Level 1 review");

            var level1Atoms = filteredAtoms
                .Take(maxAtoms)
                .Select(atom => new AtomForLevel1Review
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    Level1Status = GetLevel1Status(atom).ToString().ToLower(),
                    Level1AttemptCount = GetLevel1AttemptCount(atom),
                    Level1CorrectCount = GetLevel1CorrectCount(atom),
                    LastLevel1QuestionType = GetLastLevel1QuestionType(atom),
                    NextLevel1ReviewDate = GetNextLevel1ReviewDate(atom),
                    LastLevel1Date = GetLastLevel1Date(atom)
                })
                .ToArray();

            context.Logger.LogInformation($"[Level1] Final result: {level1Atoms.Length} atoms for Level 1 review (requested: {maxAtoms})");

            // Log details about the filtering if we're getting fewer atoms than expected
            if (level1Atoms.Length < maxAtoms)
            {
                context.Logger.LogWarning($"[Level1] Expected {maxAtoms} atoms but only found {level1Atoms.Length}. Database returned {level1ReadyAtoms.Count}, filtered to {filteredAtoms.Count}");

                // Log details about filtered out atoms
                var filteredOutAtoms = level1ReadyAtoms.Where(atom => !IsAtomReadyForLevel1Review(atom)).ToList();
                context.Logger.LogInformation($"[Level1] {filteredOutAtoms.Count} atoms were filtered out:");
                foreach (var atom in filteredOutAtoms.Take(5)) // Log first 5 filtered out atoms
                {
                    var status = GetLevel1Status(atom);
                    var nextReviewDate = GetNextLevel1ReviewDate(atom);
                    context.Logger.LogInformation($"[Level1] Filtered out: {atom.AtomId}, Status: {status}, NextReviewDate: {nextReviewDate}");
                }
            }

            return level1Atoms;
        }

        private async Task<List<ReviewAtom>> GetLevel1ReadyAtomsFromDatabaseAsync(string userId, int limit, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Querying database for Level 1 ready atoms for user: {userId}");

            // Scan the Atoms table for this user and filter for Level 1 ready atoms
            var request = new ScanRequest
            {
                TableName = _atomsTableName,
                FilterExpression = "UserId = :userId AND (attribute_not_exists(Level1Status) OR Level1Status = :activeStatus OR (Level1Status = :failedStatus AND NextLevel1ReviewDate <= :currentTime) OR (Level1Status = :completedStatus AND NextLevel1ReviewDate <= :currentTime))",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    [":userId"] = new AttributeValue { S = userId },
                    [":activeStatus"] = new AttributeValue { S = "Active" },
                    [":failedStatus"] = new AttributeValue { S = "Failed" },
                    [":completedStatus"] = new AttributeValue { S = "Completed" },
                    [":currentTime"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                },
                Limit = limit
            };

            var response = await _dynamoDbClient.ScanAsync(request);
            context.Logger.LogInformation($"[Level1] Database scan returned {response.Items.Count} items");

            var atoms = new List<ReviewAtom>();
            foreach (var item in response.Items)
            {
                try
                {
                    var atom = MapDynamoDbItemToReviewAtom(item);
                    atoms.Add(atom);
                    context.Logger.LogInformation($"[Level1] Mapped atom: {atom.AtomId}, Level1Status: {atom.Level1Status}, Priority: {atom.Priority}, Level: {atom.Level}");
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[Level1] Error mapping atom: {ex.Message}");
                }
            }

            return atoms;
        }

        public bool IsAtomReadyForLevel1Review(ReviewAtom atom)
        {
            // Check if atom needs Level 1 review
            var level1Status = GetLevel1Status(atom);
            var nextReviewDate = GetNextLevel1ReviewDate(atom);

            // Atom is ready if:
            // 1. Never attempted Level 1 (Active), OR
            // 2. Failed Level 1 and review date has passed, OR
            // 3. Completed Level 1 but needs periodic review

            // Use TryParse to safely handle date parsing - if parsing fails, assume the atom is ready for review
            var isDateDue = !DateTime.TryParse(nextReviewDate, out var reviewDate) || reviewDate <= DateTime.UtcNow;

            return level1Status == Common.Enums.AtomLevelStatus.Active ||
                   (level1Status == Common.Enums.AtomLevelStatus.Failed && isDateDue) ||
                   (level1Status == Common.Enums.AtomLevelStatus.Completed && isDateDue);
        }

        public async Task UpdateAtomLevel1StatusAsync(string atomId, Level1ReviewResult result, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Method4Fix] Updating Level 1 status for atom: {atomId} with hybrid NextReviewDate approach");

            // Get current atom to calculate earliest review date (Method 4: Hybrid approach)
            var currentAtom = await GetAtomForLevel1ReviewAsync(atomId, context);
            var earliestReviewDate = CalculateEarliestReviewDateForLevel1(currentAtom, result.NextReviewDate, context);

            // Priority-based update: Update Level1Status and priority-based fields
            var updateExpression = "SET Level1Status = :status, LastLevel1Date = :lastDate, LastReviewDate = :lastReviewDate, Priority = :priority, #level = :level, UpdatedAt = :updatedAt ADD Level1CorrectCount :correctInc, Level1AttemptCount :attemptInc";

            var correctIncrement = result.IsCorrect ? 1 : 0;

            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":status"] = new AttributeValue { S = result.IsCorrect ? "completed" : "failed" },
                [":lastDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                [":lastReviewDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                [":priority"] = new AttributeValue { N = "0.5" }, // Default priority
                [":level"] = new AttributeValue { N = "1" }, // Level 1
                [":correctInc"] = new AttributeValue { N = correctIncrement.ToString() },
                [":attemptInc"] = new AttributeValue { N = "1" },
                [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
            };

            var updateRequest = new UpdateItemRequest
            {
                TableName = _atomsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId }
                },
                UpdateExpression = updateExpression,
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    ["#level"] = "Level" // Level is a reserved keyword in DynamoDB
                },
                ExpressionAttributeValues = expressionAttributeValues
            };

            await _dynamoDbClient.UpdateItemAsync(updateRequest);
            context.Logger.LogInformation($"[Level1Method4Fix] Updated atom {atomId}: NextReviewDate = {earliestReviewDate}, NextLevel1ReviewDate = {result.NextReviewDate}");
        }

        /// <summary>
        /// Method 4: Calculate earliest review date among all levels for Level 1 service
        /// </summary>
        private string CalculateEarliestReviewDateForLevel1(AtomForLevel1Review atom, string newLevel1ReviewDate, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Method4Fix] Calculating earliest review date for Level 1 completion");

                var reviewDates = new List<string>();

                // Add the new Level 1 review date
                if (!string.IsNullOrEmpty(newLevel1ReviewDate))
                {
                    reviewDates.Add(newLevel1ReviewDate);
                }

                // Note: Level1ReviewSessionService typically only handles Level 1,
                // so we primarily use the Level 1 date, but this maintains compatibility
                // with the hybrid approach if other level dates exist in the atom

                // Filter valid dates and find the earliest
                var validDates = reviewDates
                    .Where(d => !string.IsNullOrEmpty(d) && DateTime.TryParse(d, out _))
                    .Select(d => DateTime.Parse(d))
                    .OrderBy(d => d)
                    .ToList();

                if (validDates.Any())
                {
                    var earliestDate = validDates.First().ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
                    context.Logger.LogInformation($"[Level1Method4Fix] Earliest review date: {earliestDate}");
                    return earliestDate;
                }

                // Fallback: use the new level review date or current date + 1 day
                var fallbackDate = !string.IsNullOrEmpty(newLevel1ReviewDate)
                    ? newLevel1ReviewDate
                    : DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");

                context.Logger.LogInformation($"[Level1Method4Fix] Using fallback date: {fallbackDate}");
                return fallbackDate;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Method4Fix] Error calculating earliest review date: {ex.Message}");
                // Fallback to new level review date or tomorrow
                return !string.IsNullOrEmpty(newLevel1ReviewDate)
                    ? newLevel1ReviewDate
                    : DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            }
        }

        // Helper methods
        private Common.Enums.AtomLevelStatus GetLevel1Status(ReviewAtom atom)
        {
            return atom.Level1Status;
        }

        private int GetLevel1AttemptCount(ReviewAtom atom)
        {
            return atom.Level1AttemptCount;
        }

        private int GetLevel1CorrectCount(ReviewAtom atom)
        {
            return atom.Level1CorrectCount;
        }

        private string GetLastLevel1QuestionType(ReviewAtom atom)
        {
            // This would need to be added to ReviewAtom model or stored separately
            return "";
        }

        private string GetNextLevel1ReviewDate(ReviewAtom atom)
        {
            // Priority-based calculation: Use last review date + interval based on priority
            var lastReview = DateTime.TryParse(atom.LastReviewDate, out var lastReviewDate)
                ? lastReviewDate
                : DateTime.UtcNow;

            var intervalDays = CalculateIntervalFromPriority(atom.Priority, 1);
            return lastReview.AddDays(intervalDays).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        }

        private string GetLastLevel1Date(ReviewAtom atom)
        {
            return atom.LastLevel1Date ?? "";
        }

        private string CalculateNextReviewDate(bool isCorrect, int correctCount)
        {
            var baseInterval = isCorrect ? Math.Pow(2, correctCount) : 0.5; // Exponential backoff for correct, quick retry for incorrect
            return DateTime.UtcNow.AddDays(baseInterval).ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
        }

        private int CalculateNewInterval(bool isCorrect, int correctCount)
        {
            return isCorrect ? (int)Math.Pow(2, correctCount) : 1;
        }

        private string GenerateSessionSummary(Level1SessionProgress progress, Level1PerformanceMetrics performance)
        {
            var accuracy = progress.TotalAnswers > 0 ? (progress.CorrectAnswers * 100 / progress.TotalAnswers) : 0;
            return $"Level 1 session completed. Accuracy: {accuracy}%, Atoms completed: {progress.CompletedAtoms}/{progress.TotalAtoms}";
        }

        private Common.Enums.AtomLevelStatus ParseLevel1Status(string status)
        {
            return status?.ToLower() switch
            {
                "not_started" => Common.Enums.AtomLevelStatus.Active,
                "in_progress" => Common.Enums.AtomLevelStatus.Active,
                "completed" => Common.Enums.AtomLevelStatus.Completed,
                "failed" => Common.Enums.AtomLevelStatus.Failed,
                _ => Common.Enums.AtomLevelStatus.Active
            };
        }

        // Placeholder methods - to be implemented
        private async Task<Level1ReviewSession> GetLevel1SessionFromDbAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Retrieving Level 1 session from database: {sessionId}");

            var request = new GetItemRequest
            {
                TableName = _reviewSessionsTableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["SessionId"] = new AttributeValue { S = sessionId }
                }
            };

            var response = await _dynamoDbClient.GetItemAsync(request);
            if (!response.IsItemSet)
            {
                context.Logger.LogWarning($"[Level1] Session not found in database: {sessionId}");
                return null;
            }

            return MapDynamoDbItemToLevel1Session(response.Item, context);
        }

        private Level1ReviewSession MapDynamoDbItemToLevel1Session(Dictionary<string, AttributeValue> item, ILambdaContext context)
        {
            try
            {
                // Handle AtomsToReview - could be stored as SS (string set) or S (JSON string)
                var atomsToReview = new List<string>();
                var atomsAttribute = item.GetValueOrDefault("AtomsToReview");
                if (atomsAttribute != null)
                {
                    if (atomsAttribute.SS != null && atomsAttribute.SS.Any())
                    {
                        // Legacy format: string set
                        atomsToReview = atomsAttribute.SS.ToList();
                    }
                    else if (!string.IsNullOrEmpty(atomsAttribute.S))
                    {
                        // New format: JSON string
                        try
                        {
                            atomsToReview = JsonConvert.DeserializeObject<List<string>>(atomsAttribute.S) ?? new List<string>();
                        }
                        catch
                        {
                            atomsToReview = new List<string>();
                        }
                    }
                }

                var session = new Level1ReviewSession
                {
                    SessionId = item.GetValueOrDefault("SessionId")?.S ?? "",
                    UserId = item.GetValueOrDefault("UserId")?.S ?? "",
                    SessionType = item.GetValueOrDefault("SessionType")?.S ?? "level1_review",
                    Status = item.GetValueOrDefault("Status")?.S ?? "active",
                    CreatedAt = DateTime.TryParse(item.GetValueOrDefault("CreatedAt")?.S, out var createdAt) ? createdAt : DateTime.UtcNow,
                    TotalAtoms = int.TryParse(item.GetValueOrDefault("TotalAtoms")?.N, out var totalAtoms) ? totalAtoms : 0,
                    CompletedAtoms = int.TryParse(item.GetValueOrDefault("CompletedAtoms")?.N, out var completedAtoms) ? completedAtoms : 0,
                    CurrentAtomIndex = int.TryParse(item.GetValueOrDefault("CurrentAtomIndex")?.N, out var currentIndex) ? currentIndex : 0,
                    AtomsToReview = atomsToReview
                };

                // Parse optional fields
                if (item.ContainsKey("EndedAt") && !string.IsNullOrEmpty(item.GetValueOrDefault("EndedAt")?.S))
                {
                    session.EndedAt = DateTime.TryParse(item["EndedAt"].S, out var endedAt) ? endedAt : null;
                }

                if (item.ContainsKey("SessionSettings") && !string.IsNullOrEmpty(item.GetValueOrDefault("SessionSettings")?.S))
                {
                    try
                    {
                        session.Settings = JsonConvert.DeserializeObject<Level1SessionSettings>(item["SessionSettings"].S);
                    }
                    catch
                    {
                        // Default settings if deserialization fails
                        session.Settings = new Level1SessionSettings
                        {
                            ShowHints = true,
                            PreferredQuestionTypes = new List<string>(),
                            DisabledQuestionTypes = new List<string>(),
                            MaxAttemptsPerAtom = 3,
                            AutoProgressOnCorrect = true
                        };
                    }
                }
                else
                {
                    // Default settings
                    session.Settings = new Level1SessionSettings
                    {
                        ShowHints = true,
                        PreferredQuestionTypes = new List<string>(),
                        DisabledQuestionTypes = new List<string>(),
                        MaxAttemptsPerAtom = 3,
                        AutoProgressOnCorrect = true
                    };
                }

                return session;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error mapping DynamoDB item to Level1ReviewSession: {ex.Message}");
                throw;
            }
        }

        private async Task SaveLevel1SessionAsync(Level1ReviewSession session, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Saving Level 1 session: {session.SessionId}");

            var item = new Dictionary<string, AttributeValue>
            {
                ["SessionId"] = new AttributeValue { S = session.SessionId },
                ["UserId"] = new AttributeValue { S = session.UserId },
                ["SessionType"] = new AttributeValue { S = session.SessionType },
                ["Status"] = new AttributeValue { S = session.Status },
                ["StartTime"] = new AttributeValue { N = ((DateTimeOffset)session.CreatedAt).ToUnixTimeSeconds().ToString() },
                ["TotalAtoms"] = new AttributeValue { N = session.TotalAtoms.ToString() },
                ["CompletedAtoms"] = new AttributeValue { N = session.CompletedAtoms.ToString() },
                ["CurrentAtomIndex"] = new AttributeValue { N = session.CurrentAtomIndex.ToString() },
                ["AtomsToReview"] = new AttributeValue { S = JsonConvert.SerializeObject(session.AtomsToReview) }, // Store as JSON string
                ["SessionSettings"] = new AttributeValue { S = JsonConvert.SerializeObject(session.Settings) },
                ["CreatedAt"] = new AttributeValue { S = session.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
            };

            // Add optional fields if they exist
            if (session.EndedAt.HasValue)
            {
                item["EndTime"] = new AttributeValue { N = ((DateTimeOffset)session.EndedAt.Value).ToUnixTimeSeconds().ToString() };
                item["EndedAt"] = new AttributeValue { S = session.EndedAt.Value.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
            }

            await _dynamoDbClient.PutItemAsync(new PutItemRequest
            {
                TableName = _reviewSessionsTableName,
                Item = item
            });

            context.Logger.LogInformation($"[Level1] Successfully saved Level 1 session: {session.SessionId}");
        }

        private async Task<AtomForLevel1Review> GetAtomForLevel1ReviewAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Method4Fix] Getting atom {atomId} for Level 1 review date calculation");

                var request = new GetItemRequest
                {
                    TableName = _atomsTableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(request);
                if (!response.IsItemSet)
                {
                    context.Logger.LogWarning($"[Level1Method4Fix] Atom {atomId} not found, returning basic atom");
                    return new AtomForLevel1Review { AtomId = atomId };
                }

                // Map the essential fields needed for date calculation
                var atom = new AtomForLevel1Review
                {
                    AtomId = atomId,
                    Title = response.Item.GetValueOrDefault("Title")?.S,
                    Content = response.Item.GetValueOrDefault("Content")?.S,
                    // Note: AtomForLevel1Review may not have all level date fields,
                    // but this ensures we can access them if needed for Method 4
                };

                context.Logger.LogInformation($"[Level1Method4Fix] Retrieved atom {atomId} for Level 1 review");
                return atom;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Method4Fix] Error getting atom {atomId}: {ex.Message}");
                return new AtomForLevel1Review { AtomId = atomId };
            }
        }

        private async Task StoreLevel1ResponseAsync(string sessionId, SubmitLevel1ResponseRequest request, Level1EvaluationResult evaluation, ILambdaContext context)
        {
            // TODO: Implement response storage
            await Task.CompletedTask;
        }

        private async Task UpdateLevel1SessionProgressAsync(string sessionId, bool isCorrect, ILambdaContext context)
        {
            // TODO: Implement progress update
            await Task.CompletedTask;
        }

        private async Task<Level1SessionProgress> CalculateLevel1SessionProgressAsync(string sessionId, ILambdaContext context)
        {
            // TODO: Implement progress calculation
            return new Level1SessionProgress();
        }

        /// <summary>
        /// Get today's Level 1 session for a user (one session per day)
        /// </summary>
        private async Task<Level1ReviewSession> GetTodaysLevel1SessionAsync(string userId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1SessionCheck] Checking for today's session for user: {userId}");

                // Get today's date range
                var today = DateTime.UtcNow.Date;
                var todayStart = today.ToString("yyyy-MM-dd") + "T00:00:00.000Z";
                var todayEnd = today.AddDays(1).ToString("yyyy-MM-dd") + "T00:00:00.000Z";

                context.Logger.LogInformation($"[Level1SessionCheck] Searching for sessions between {todayStart} and {todayEnd}");
                context.Logger.LogInformation($"[Level1SessionCheck] Using table: {_reviewSessionsTableName}");

                // Query sessions for this user created today
                var scanRequest = new ScanRequest
                {
                    TableName = _reviewSessionsTableName,
                    FilterExpression = "UserId = :userId AND SessionType = :sessionType AND CreatedAt BETWEEN :startDate AND :endDate AND #status = :status",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#status"] = "Status" // Status might be a reserved keyword
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":userId"] = new AttributeValue { S = userId },
                        [":sessionType"] = new AttributeValue { S = "level1_review" },
                        [":startDate"] = new AttributeValue { S = todayStart },
                        [":endDate"] = new AttributeValue { S = todayEnd },
                        [":status"] = new AttributeValue { S = "active" }
                    },
                    Limit = 1
                };

                context.Logger.LogInformation($"[Level1SessionCheck] Executing scan with filter: {scanRequest.FilterExpression}");
                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                context.Logger.LogInformation($"[Level1SessionCheck] Scan returned {response.Items.Count} items");

                if (response.Items.Any())
                {
                    var item = response.Items.First();
                    context.Logger.LogInformation($"[Level1SessionCheck] Found session item with SessionId: {item.GetValueOrDefault("SessionId")?.S}");

                    var session = MapDynamoDbItemToLevel1Session(item);
                    context.Logger.LogInformation($"[Level1SessionCheck] Mapped to session: {session.SessionId}, Status: {session.Status}, CreatedAt: {session.CreatedAt}");
                    return session;
                }

                context.Logger.LogInformation($"[Level1SessionCheck] No existing session found for today");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1SessionCheck] Error checking for today's session: {ex.Message}");
                context.Logger.LogError($"[Level1SessionCheck] Stack trace: {ex.StackTrace}");
                return null;
            }
        }

        /// <summary>
        /// Map DynamoDB item to Level1ReviewSession
        /// </summary>
        private Level1ReviewSession MapDynamoDbItemToLevel1Session(Dictionary<string, AttributeValue> item)
        {
            // Handle AtomsToReview - could be stored as SS (string set) or S (JSON string)
            var atomsToReview = new List<string>();
            var atomsAttribute = item.GetValueOrDefault("AtomsToReview");
            if (atomsAttribute != null)
            {
                if (atomsAttribute.SS != null && atomsAttribute.SS.Any())
                {
                    // Legacy format: string set
                    atomsToReview = atomsAttribute.SS.ToList();
                }
                else if (!string.IsNullOrEmpty(atomsAttribute.S))
                {
                    // New format: JSON string
                    try
                    {
                        atomsToReview = JsonConvert.DeserializeObject<List<string>>(atomsAttribute.S) ?? new List<string>();
                    }
                    catch
                    {
                        atomsToReview = new List<string>();
                    }
                }
            }

            return new Level1ReviewSession
            {
                SessionId = item.GetValueOrDefault("SessionId")?.S ?? "",
                UserId = item.GetValueOrDefault("UserId")?.S ?? "",
                SessionType = item.GetValueOrDefault("SessionType")?.S ?? "level1_review",
                Status = item.GetValueOrDefault("Status")?.S ?? "active",
                CreatedAt = DateTime.TryParse(item.GetValueOrDefault("CreatedAt")?.S, out var createdAt) ? createdAt : DateTime.UtcNow,
                EndedAt = DateTime.TryParse(item.GetValueOrDefault("EndedAt")?.S, out var endedAt) ? endedAt : null,
                AtomsToReview = atomsToReview,
                TotalAtoms = int.TryParse(item.GetValueOrDefault("TotalAtoms")?.N, out var totalAtoms) ? totalAtoms : 0,
                CurrentAtomIndex = int.TryParse(item.GetValueOrDefault("CurrentAtomIndex")?.N, out var currentIndex) ? currentIndex : 0,
                CompletedAtoms = int.TryParse(item.GetValueOrDefault("CompletedAtoms")?.N, out var completedAtoms) ? completedAtoms : 0,
                Settings = JsonConvert.DeserializeObject<Level1SessionSettings>(item.GetValueOrDefault("SessionSettings")?.S ?? "{}") ?? new Level1SessionSettings()
            };
        }

        private async Task<Level1PerformanceMetrics> CalculateLevel1PerformanceAsync(string sessionId, ILambdaContext context)
        {
            // TODO: Implement performance calculation
            return new Level1PerformanceMetrics();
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
                // New priority-based fields
                Level1AttemptsUsed = ParseNullableInt(item.TryGetValue("Level1AttemptsUsed", out var level1AttemptsUsed) ? level1AttemptsUsed : null),
                Level2Mastery = ParseNullableDouble(item.TryGetValue("Level2Mastery", out var level2Mastery) ? level2Mastery : null),
                Level3Mastery = ParseNullableDouble(item.TryGetValue("Level3Mastery", out var level3Mastery) ? level3Mastery : null),
                Priority = ParseDouble(item.TryGetValue("Priority", out var priority) ? priority : null),
                Level = ParseInt(item.TryGetValue("Level", out var level) ? level : null) > 0 ? ParseInt(item.TryGetValue("Level", out var levelCheck) ? levelCheck : null) : 1,
                MasteryStatus = ParseEnum<Common.Enums.AtomMasteryStatus>(item.TryGetValue("MasteryStatus", out var masteryStatus) ? masteryStatus.S : null),

                // Initialize default objects
                ReviewSchedule = new Common.Models.ReviewSchedule(),
                ReviewData = new Common.Models.ReviewData(),
                LevelContent = new Common.Models.AtomLevelContent(),

                // Default review level (will be determined by the calling service)
                ReviewLevel = 1
            };
        }

        private T ParseEnum<T>(string value) where T : struct, Enum
        {
            if (string.IsNullOrEmpty(value))
                return default(T);

            if (Enum.TryParse<T>(value, out var result))
                return result;

            return default(T);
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

        // Helper methods for parsing new priority-based fields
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

        private double CalculateIntervalFromPriority(double priority, int level)
        {
            // Calculate review interval based on priority and level
            // Higher priority = shorter intervals (more frequent reviews)
            // Higher level = longer intervals (less frequent reviews)

            var baseDays = level switch
            {
                1 => 1.0,  // Level 1: 1 day base
                2 => 3.0,  // Level 2: 3 days base
                3 => 7.0,  // Level 3: 7 days base
                _ => 1.0
            };

            // Priority factor: 0.0 = immediate review, 1.0 = maximum interval
            var priorityMultiplier = Math.Max(0.1, 1.0 - priority); // Invert priority so higher priority = shorter interval

            return baseDays * priorityMultiplier;
        }
    }

    // Supporting classes
    public class Level1ReviewSession
    {
        public string SessionId { get; set; }
        public string UserId { get; set; }
        public string SessionType { get; set; }
        public string Status { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public List<string> AtomsToReview { get; set; } = new List<string>();
        public int TotalAtoms { get; set; }
        public int CurrentAtomIndex { get; set; }
        public int CompletedAtoms { get; set; }
        public Level1SessionSettings Settings { get; set; }
    }
}
