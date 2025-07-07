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
        private readonly IThreeLevelReviewService _reviewService;
        private readonly string _atomsTableName;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _level1ResponsesTableName;

        public Level1ReviewSessionService(
            IAmazonDynamoDB dynamoDbClient,
            ILevel1EvaluationService level1EvaluationService,
            ILevel1QuestionGenerationService level1QuestionGenerationService,
            IThreeLevelReviewService reviewService)
        {
            _dynamoDbClient = dynamoDbClient;
            _level1EvaluationService = level1EvaluationService;
            _level1QuestionGenerationService = level1QuestionGenerationService;
            _reviewService = reviewService;
            
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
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
                        CurrentLevel = a.CurrentLevel, // Use actual atom level instead of hardcoded 1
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
                    Settings = ConvertToResponseSettings(existingSession.Settings)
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

            // Create new Level 1 only session for today
            var sessionId = Guid.NewGuid().ToString();
            var session = new Level1ReviewSession
            {
                SessionId = sessionId,
                UserId = request.UserId,
                SessionType = "level1_focused", // Level 1 only session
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
                    CurrentLevel = a.CurrentLevel, // Use actual atom level instead of hardcoded 1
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
                Settings = ConvertToResponseSettings(session.Settings)
            };
        }

        public async Task<SubmitLevel1ResponseResponse> SubmitLevel1ResponseAsync(
            string sessionId,
            SubmitLevel1ResponseRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Submitting Level 1 response for session: {sessionId}");

            // Try to get Level 1 session first, then check for unified session
            var session = await GetLevel1SessionFromDbAsync(sessionId, context);
            if (session == null)
            {
                // Check if this is a unified session
                var unifiedSession = await GetUnifiedSessionFromDbAsync(sessionId, context);
                if (unifiedSession != null)
                {
                    context.Logger.LogInformation($"[Level1] Found unified session, converting to Level 1 session format: {sessionId}");
                    session = ConvertUnifiedToLevel1Session(unifiedSession);
                }
                else
                {
                    throw new ArgumentException($"Level 1 session not found: {sessionId}");
                }
            }

            // Get current atom
            var currentAtom = await GetAtomForLevel1ReviewAsync(request.AtomId, context);
            if (currentAtom == null)
            {
                throw new ArgumentException($"Atom not found: {request.AtomId}");
            }

            // Get session-specific question history to avoid repetition
            var sessionQuestionHistory = await GetSessionQuestionHistoryAsync(sessionId, request.AtomId, context);

            // Get user's preferred question type for this atom (if any)
            var userPreferredQuestionType = await GetUserPreferredQuestionTypeAsync(sessionId, request.AtomId, context);
            context.Logger.LogInformation($"[Level1] User preferred question type for atom {request.AtomId}: {userPreferredQuestionType ?? "none"}");

            // CRITICAL FIX: Retrieve the original question instead of generating a new one
            // This prevents question/answer mismatch when Python Lambda fails during evaluation
            var question = await GetCurrentQuestionForAtomAsync(sessionId, request.AtomId, context);

            if (question == null)
            {
                context.Logger.LogError($"[Level1] CRITICAL: No stored question found for atom {request.AtomId} in session {sessionId}");
                context.Logger.LogError($"[Level1] This indicates the question was not properly stored during generation");
                context.Logger.LogError($"[Level1] Falling back to regeneration - this may cause question/answer mismatch!");

                // Fallback: Generate question for evaluation (we need the correct answer)
                var preferences = new Level1QuestionPreferences
                {
                    PreferredQuestionTypes = !string.IsNullOrEmpty(userPreferredQuestionType)
                        ? new List<string> { userPreferredQuestionType }
                        : new List<string>(),
                    ShowHints = session.Settings.ShowHints,
                    LastQuestionType = GetLastQuestionTypeFromHistory(sessionQuestionHistory),
                    PreviousQuestionTypes = sessionQuestionHistory
                };

                context.Logger.LogInformation($"[Level1] Regenerating question with preferences: [{string.Join(", ", preferences.PreferredQuestionTypes)}]");

                question = await _level1QuestionGenerationService.GenerateLevel1QuestionAsync(
                    currentAtom.AtomId, currentAtom.Content, preferences, context);

                // Save question to history to prevent repetition in future attempts
                await SaveQuestionHistoryAsync(request.AtomId, 1, question.QuestionType, question.Question, context);
            }
            else
            {
                context.Logger.LogInformation($"[Level1] Retrieved stored question for evaluation: {question.QuestionType} - {question.Question?.Substring(0, Math.Min(50, question.Question?.Length ?? 0))}...");
            }

            // Evaluate response
            var evaluation = await _level1EvaluationService.EvaluateLevel1ResponseAsync(
                question, request.UserAnswer, context);

            // Save the attempt with correct evaluation results
            await SaveAttemptWithEvaluationAsync(sessionId, request.AtomId, session.UserId,
                evaluation.IsCorrect, question.QuestionType, request.ResponseTimeMs,
                request.UserAnswer, context);

            // Check 3-attempt logic and determine if atom is complete
            var atomResult = await CheckLevel1AtomCompletionAsync(sessionId, request.AtomId, evaluation.IsCorrect, context);

            // Update atom Level 1 status only if atom is complete (passed or failed after 3 attempts)
            if (atomResult.IsAtomComplete)
            {
                await UpdateAtomLevel1StatusAsync(request.AtomId, atomResult, context);

                // Update session progress only when atom is complete
                await UpdateLevel1SessionProgressAsync(sessionId, atomResult.PassedLevel1, context);
            }

            // Store response
            await StoreLevel1ResponseAsync(sessionId, request, evaluation, context);

            // Determine next action based on atom completion status
            string nextAction;
            bool hasNextQuestion = false;
            string nextAtomId = null;

            if (atomResult.IsAtomComplete)
            {
                if (atomResult.PassedLevel1)
                {
                    // Atom passed Level 1 - now moves to Level 2
                    nextAction = "level_1_completed_move_to_level_2";
                    context.Logger.LogInformation($"[Level1] Atom {request.AtomId} passed Level 1 in {atomResult.AttemptsUsed} attempts - moving to Level 2");
                }
                else
                {
                    // Atom failed Level 1 - give user choice to continue or go back
                    nextAction = "level_1_failed_user_choice";
                    context.Logger.LogInformation($"[Level1] Atom {request.AtomId} failed Level 1 after 3 attempts - user choice required");
                }

                // For Level 1 completion, we don't automatically move to next atom
                // The frontend will handle the progression based on the action
                hasNextQuestion = false;
                nextAtomId = null;
            }
            else
            {
                // More attempts available for this atom
                nextAction = $"continue_atom_attempt_{atomResult.AttemptsUsed + 1}";
                hasNextQuestion = true;
                nextAtomId = request.AtomId; // Stay on same atom
                context.Logger.LogInformation($"[Level1] Atom {request.AtomId} attempt {atomResult.AttemptsUsed} - {(evaluation.IsCorrect ? "correct" : "incorrect")}. {3 - atomResult.AttemptsUsed} attempts remaining");
            }

            context.Logger.LogInformation($"[Level1] Level 1 response processed. IsCorrect: {evaluation.IsCorrect}, NextAction: {nextAction}");

            return new SubmitLevel1ResponseResponse
            {
                IsCorrect = evaluation.IsCorrect,
                Score = evaluation.Score,
                Feedback = evaluation.Feedback,
                Explanation = evaluation.Explanation,
                CorrectAnswer = question.CorrectAnswer,
                NextAction = nextAction,
                HasNextQuestion = hasNextQuestion,
                NextAtomId = nextAtomId,
                Progress = await CalculateLevel1SessionProgressAsync(sessionId, context),
                Performance = await CalculateLevel1PerformanceAsync(sessionId, context),
                // Add attempt information
                CurrentAttempt = atomResult.AttemptsUsed,
                MaxAttempts = 3,
                AtomComplete = atomResult.IsAtomComplete,
                PassedLevel1 = atomResult.PassedLevel1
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
                Settings = ConvertToResponseSettings(session.Settings),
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
            context.Logger.LogInformation($"[Level1] Getting atoms for Level 1 review session for user: {userId}, maxAtoms: {maxAtoms}");

            // Use the priority-based system to get atoms that need Level 1 review
            var reviewData = await _reviewService.GetDueReviewsDataAsync(userId, maxAtoms, context);
            context.Logger.LogInformation($"[Level1] Retrieved {reviewData.SortedAtoms.Count} atoms from priority-based system");

            // Filter to only include atoms that need Level 1 review
            var level1Atoms = reviewData.SortedAtoms
                .Where(atom => atom.Level == 1) // Only Level 1 atoms
                .Take(maxAtoms) // Take up to maxAtoms
                .Select(atom => new AtomForLevel1Review
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    Level1Status = GetLevel1Status(atom).ToString().ToLower(),
                    Level1AttemptCount = GetLevel1AttemptCount(atom),
                    Level1CorrectCount = GetLevel1CorrectCount(atom),
                    LastLevel1QuestionType = GetLastLevel1QuestionType(atom),
                    // NextLevel1ReviewDate removed - using priority-based system
                    LastLevel1Date = GetLastLevel1Date(atom),
                    // Add level information for tracking
                    CurrentLevel = atom.Level,
                    MaxLevel = 1 // Level 1 sessions only handle Level 1
                })
                .ToArray();

            context.Logger.LogInformation($"[Level1] Found {level1Atoms.Length} atoms for Level 1 review session");

            return level1Atoms;
        }

        // Old database query method removed - now using priority-based system via ReviewService
        // Old IsAtomReadyForLevel1Review method removed - now using priority-based filtering

        /// <summary>
        /// Check if Level 1 atom is complete based on 3-attempt logic
        /// User needs 1/3 correct attempts to pass Level 1
        /// </summary>
        private async Task<Level1AtomResult> CheckLevel1AtomCompletionAsync(string sessionId, string atomId, bool currentAttemptCorrect, ILambdaContext context)
        {
            try
            {
                // Get all attempts for this atom in this session (including the current attempt that was just saved)
                var attempts = await GetAtomAttemptsInSessionAsync(sessionId, atomId, context);
                var correctAttempts = attempts.Count(a => a.IsCorrect);
                var totalAttempts = attempts.Count;

                context.Logger.LogInformation($"[Level1] Atom {atomId} - Total attempts: {totalAttempts}, Correct: {correctAttempts}");

                // Level 1 completion logic: 1/3 correct = pass Level 1
                bool passedLevel1 = correctAttempts >= 1;

                // atomComplete should only be true when:
                // 1. User fails Level 1 (used all 3 attempts without getting 1 correct), OR
                // 2. User completes all 3 levels (handled elsewhere)
                // When user passes Level 1, they move to Level 2, so atomComplete = false
                bool isAtomComplete = !passedLevel1 && totalAttempts >= 3;

                var result = new Level1AtomResult
                {
                    IsAtomComplete = isAtomComplete,
                    PassedLevel1 = passedLevel1,
                    AttemptsUsed = totalAttempts,
                    CorrectAttempts = correctAttempts
                };

                context.Logger.LogInformation($"[Level1] Atom {atomId} result - Complete: {isAtomComplete}, Passed: {passedLevel1}, Attempts: {totalAttempts}/3, Correct: {correctAttempts}");
                return result;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error checking atom completion: {ex.Message}");
                // Default to allowing more attempts
                return new Level1AtomResult
                {
                    IsAtomComplete = false,
                    PassedLevel1 = false,
                    AttemptsUsed = 1,
                    CorrectAttempts = currentAttemptCorrect ? 1 : 0
                };
            }
        }

        /// <summary>
        /// Get session-specific question history for an atom to avoid repetition
        /// </summary>
        private async Task<List<string>> GetSessionQuestionHistoryAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                var attempts = await GetAtomAttemptsInSessionAsync(sessionId, atomId, context);
                return attempts.Select(a => a.QuestionType).Where(qt => !string.IsNullOrEmpty(qt)).ToList();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error getting session question history: {ex.Message}");
                return new List<string>();
            }
        }

        /// <summary>
        /// Get the last question type from session history
        /// </summary>
        private string GetLastQuestionTypeFromHistory(List<string> questionHistory)
        {
            return questionHistory.LastOrDefault();
        }

        /// <summary>
        /// Store the current question data for later evaluation (CRITICAL FIX for question/answer mismatch)
        /// </summary>
        public async Task StoreCurrentQuestionAsync(string sessionId, string atomId, LevelQuestionData question, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1] Storing current question for atom {atomId} in session {sessionId}");

                var questionKey = $"{sessionId}#{atomId}";
                var questionData = JsonConvert.SerializeObject(question);

                var item = new Dictionary<string, AttributeValue>
                {
                    ["QuestionKey"] = new AttributeValue { S = questionKey },
                    ["SessionId"] = new AttributeValue { S = sessionId },
                    ["AtomId"] = new AttributeValue { S = atomId },
                    ["QuestionData"] = new AttributeValue { S = questionData },
                    ["Timestamp"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["TTL"] = new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddHours(24)).ToUnixTimeSeconds().ToString() } // Expire after 24 hours
                };

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = "CurrentQuestions", // New table for storing current questions
                    Item = item
                });

                context.Logger.LogInformation($"[Level1] Successfully stored current question for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error storing current question for atom {atomId}: {ex.Message}");
                // Don't throw - this is not critical enough to fail the entire operation
            }
        }

        /// <summary>
        /// Retrieve the current question data for evaluation (CRITICAL FIX for question/answer mismatch)
        /// </summary>
        private async Task<LevelQuestionData> GetCurrentQuestionForAtomAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1] Retrieving current question for atom {atomId} in session {sessionId}");

                var questionKey = $"{sessionId}#{atomId}";

                var response = await _dynamoDbClient.GetItemAsync(new GetItemRequest
                {
                    TableName = "CurrentQuestions",
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["QuestionKey"] = new AttributeValue { S = questionKey }
                    }
                });

                if (response.Item == null || !response.Item.Any())
                {
                    context.Logger.LogWarning($"[Level1] No stored question found for atom {atomId} in session {sessionId}");
                    return null;
                }

                var questionDataJson = response.Item["QuestionData"].S;
                var question = JsonConvert.DeserializeObject<LevelQuestionData>(questionDataJson);

                context.Logger.LogInformation($"[Level1] Successfully retrieved stored question for atom {atomId}");
                return question;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error retrieving current question for atom {atomId}: {ex.Message}");
                return null; // Return null to trigger fallback generation
            }
        }

        /// <summary>
        /// Save question history for anti-repetition tracking
        /// </summary>
        private async Task SaveQuestionHistoryAsync(string atomId, int level, string questionType, string questionText, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1] Saving question history: {questionType} for atom {atomId}");

                var timestamp = DateTime.UtcNow;
                var historyId = $"{atomId}#{level}#{timestamp:yyyyMMddHHmmss}";

                var item = new Dictionary<string, AttributeValue>
                {
                    ["AtomId"] = new AttributeValue { S = atomId },
                    ["HistoryId"] = new AttributeValue { S = historyId },
                    ["Level"] = new AttributeValue { N = level.ToString() },
                    ["QuestionType"] = new AttributeValue { S = questionType },
                    ["QuestionText"] = new AttributeValue { S = questionText },
                    ["Timestamp"] = new AttributeValue { S = timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["SessionDate"] = new AttributeValue { S = timestamp.ToString("yyyy-MM-dd") },
                    ["TTL"] = new AttributeValue { S = timestamp.AddDays(30).ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }
                };

                await _dynamoDbClient.PutItemAsync(new PutItemRequest
                {
                    TableName = "QuestionHistory",
                    Item = item
                });

                context.Logger.LogInformation($"[Level1] Successfully saved question history for atom {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Failed to save question history: {ex.Message}");
                // Continue execution - history tracking is not critical for core functionality
            }
        }

        /// <summary>
        /// Advance session to next atom
        /// </summary>
        private async Task AdvanceSessionToNextAtomAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var session = await GetLevel1SessionFromDbAsync(sessionId, context);
                if (session != null)
                {
                    session.CurrentAtomIndex++;
                    await SaveLevel1SessionAsync(session, context);
                    context.Logger.LogInformation($"[Level1] Advanced session {sessionId} to atom index {session.CurrentAtomIndex}");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error advancing session: {ex.Message}");
            }
        }

        /// <summary>
        /// Handle user choice when atom fails at any level
        /// </summary>
        public async Task<HandleAtomFailureChoiceResponse> HandleAtomFailureChoiceAsync(
            string sessionId,
            HandleAtomFailureChoiceRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Handling atom failure choice for session: {sessionId}, choice: {request.Choice}");

            try
            {
                var session = await GetLevel1SessionFromDbAsync(sessionId, context);
                if (session == null)
                {
                    throw new ArgumentException($"Session not found: {sessionId}");
                }

                if (request.Choice == "back_to_home")
                {
                    // End the session and return to home
                    session.Status = "ended_by_user";
                    session.EndedAt = DateTime.UtcNow;
                    await SaveLevel1SessionAsync(session, context);

                    return new HandleAtomFailureChoiceResponse
                    {
                        Action = "redirect_to_home",
                        Message = "Session ended. You can start a new review session anytime.",
                        SessionEnded = true
                    };
                }
                else if (request.Choice == "continue_next_atom")
                {
                    // Move to next atom in session
                    bool hasNextAtom = session.CurrentAtomIndex < session.TotalAtoms - 1;

                    if (hasNextAtom)
                    {
                        await AdvanceSessionToNextAtomAsync(sessionId, context);
                        var nextAtomId = session.AtomsToReview[session.CurrentAtomIndex + 1];

                        return new HandleAtomFailureChoiceResponse
                        {
                            Action = "continue_to_next_atom",
                            NextAtomId = nextAtomId,
                            Message = "Moving to next atom in your review session.",
                            SessionEnded = false
                        };
                    }
                    else
                    {
                        // No more atoms - end session
                        session.Status = "completed";
                        session.EndedAt = DateTime.UtcNow;
                        await SaveLevel1SessionAsync(session, context);

                        return new HandleAtomFailureChoiceResponse
                        {
                            Action = "session_completed",
                            Message = "Review session completed! Great job working through all atoms.",
                            SessionEnded = true
                        };
                    }
                }
                else
                {
                    throw new ArgumentException($"Invalid choice: {request.Choice}");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error handling atom failure choice: {ex.Message}");
                throw;
            }
        }

        public async Task UpdateAtomLevel1StatusAsync(string atomId, Level1AtomResult result, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1Priority] Updating Level 1 status for atom: {atomId} - Passed: {result.PassedLevel1}, Attempts: {result.AttemptsUsed}");

            // Calculate new priority based on performance and attempts used
            var newPriority = CalculateNewPriorityAfterLevel1Review(result.PassedLevel1, result.AttemptsUsed, context);

            // Update atom with Level 1 completion status, attempts used, and new priority
            var updateExpression = "SET Level1Status = :status, LastLevel1Date = :lastDate, LastReviewDate = :lastReviewDate, Priority = :priority, Level1AttemptsUsed = :attemptsUsed, #level = :newLevel, UpdatedAt = :updatedAt, LastReviewedToday = :lastReviewedToday";

            // Add attempt tracking - use total attempts and correct attempts from result
            updateExpression += ", Level1CorrectCount = :correctCount, Level1AttemptCount = :attemptCount";

            var expressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":status"] = new AttributeValue { S = result.PassedLevel1 ? "Completed" : "Failed" },
                [":lastDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                [":lastReviewDate"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                [":priority"] = new AttributeValue { N = newPriority.ToString("F3") },
                [":attemptsUsed"] = new AttributeValue { N = result.AttemptsUsed.ToString() },
                [":newLevel"] = new AttributeValue { N = result.PassedLevel1 ? "2" : "1" }, // Move to Level 2 if passed
                [":correctCount"] = new AttributeValue { N = result.CorrectAttempts.ToString() },
                [":attemptCount"] = new AttributeValue { N = result.AttemptsUsed.ToString() },
                [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                [":lastReviewedToday"] = new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-dd") }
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

            string statusMessage = result.PassedLevel1 ?
                $"Completed Level 1 and moved to Level 2 in {result.AttemptsUsed} attempts" :
                $"Failed Level 1 after {result.AttemptsUsed} attempts";

            context.Logger.LogInformation($"[Level1Priority] Updated atom {atomId}: {statusMessage}, Priority = {newPriority:F3}");
        }

        /// <summary>
        /// Calculate new priority after Level 1 review completion
        /// Priority considers both success and number of attempts used
        /// </summary>
        private double CalculateNewPriorityAfterLevel1Review(bool passedLevel1, int attemptsUsed, ILambdaContext context)
        {
            double newPriority;

            if (passedLevel1)
            {
                // Passed Level 1 - priority based on efficiency (fewer attempts = lower priority)
                switch (attemptsUsed)
                {
                    case 1:
                        newPriority = 0.1; // Excellent - got it right first try
                        break;
                    case 2:
                        newPriority = 0.2; // Good - got it right second try
                        break;
                    case 3:
                        newPriority = 0.3; // Acceptable - got it right third try
                        break;
                    default:
                        newPriority = 0.2; // Default for passed
                        break;
                }
            }
            else
            {
                // Failed Level 1 after 3 attempts - high priority for review
                newPriority = 0.9;
            }

            context.Logger.LogInformation($"[Level1Priority] Calculated new priority: {newPriority:F3} (passed: {passedLevel1}, attempts: {attemptsUsed})");
            return newPriority;
        }

        // CalculateEarliestReviewDateForLevel1 method removed - no longer needed with priority-based system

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

        // GetNextLevel1ReviewDate method removed - no longer needed with priority-based system

        private string GetLastLevel1Date(ReviewAtom atom)
        {
            return atom.LastLevel1Date ?? "";
        }

        // CalculateNextReviewDate method removed - using priority-based system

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

        /// <summary>
        /// Convert service-level settings to response settings
        /// </summary>
        private Common.Responses.Level1SessionSettings ConvertToResponseSettings(Level1SessionSettings serviceSettings)
        {
            if (serviceSettings == null)
            {
                return new Common.Responses.Level1SessionSettings
                {
                    ShowHints = true,
                    MaxAttemptsPerAtom = 3,
                    AutoProgressOnCorrect = true
                };
            }

            return new Common.Responses.Level1SessionSettings
            {
                ShowHints = serviceSettings.ShowHints,
                AllowQuestionRegeneration = true,
                AvoidRepeatingQuestionTypes = true,
                PreferredQuestionTypes = serviceSettings.PreferredQuestionTypes ?? new List<string>(),
                DisabledQuestionTypes = serviceSettings.DisabledQuestionTypes ?? new List<string>(),
                MaxAttemptsPerAtom = serviceSettings.MaxAttemptsPerAtom,
                TimeoutPerQuestionMs = 120000,
                AutoProgressOnCorrect = serviceSettings.AutoProgressOnCorrect,
                ShowExplanations = true
            };
        }

        // Placeholder methods - to be implemented
        public async Task<Level1ReviewSession> GetLevel1SessionFromDbAsync(string sessionId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level1] Retrieving Level 1 session from database: {sessionId}");

            var request = new GetItemRequest
            {
                TableName = _unifiedReviewSessionsTableName,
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
                ["StartTime"] = new AttributeValue { S = session.CreatedAt.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }, // Fixed: Use ISO 8601 format instead of Unix timestamp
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
                item["EndTime"] = new AttributeValue { S = session.EndedAt.Value.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") }; // Fixed: Use ISO 8601 format instead of Unix timestamp
                item["EndedAt"] = new AttributeValue { S = session.EndedAt.Value.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") };
            }

            await _dynamoDbClient.PutItemAsync(new PutItemRequest
            {
                TableName = _unifiedReviewSessionsTableName,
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

        /// <summary>
        /// Save attempt with correct evaluation results
        /// </summary>
        private async Task SaveAttemptWithEvaluationAsync(string sessionId, string atomId, string userId,
            bool isCorrect, string questionType, int responseTimeMs, string userAnswer, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1Attempt] Saving attempt for atom {atomId}, correct: {isCorrect}, questionType: {questionType}");

                var attemptId = Guid.NewGuid().ToString();
                var timestamp = DateTime.UtcNow;

                var atomAttempt = new AtomAttempt
                {
                    AttemptId = attemptId,
                    SessionId = sessionId,
                    AtomId = atomId,
                    UserId = userId,
                    Level = 1,
                    QuestionType = questionType, // Use actual question type (multiple choice, flashcard, etc.)
                    IsCorrect = isCorrect, // Use actual evaluation result
                    ResponseTimeMs = responseTimeMs, // Use actual response time
                    AttemptNumber = await GetNextAttemptNumberAsync(sessionId, atomId, context),
                    Timestamp = timestamp,
                    SessionDate = timestamp.ToString("yyyy-MM-dd"),
                    UserAnswer = userAnswer,
                    TTL = ((DateTimeOffset)timestamp.AddDays(30)).ToUnixTimeSeconds() // Set TTL for 30 days
                };

                // Save attempt to DynamoDB
                await SaveAttemptToDatabaseAsync(atomAttempt, context);

                context.Logger.LogInformation($"[Level1Attempt] Successfully saved attempt {attemptId} for atom {atomId} with correct evaluation");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Failed to save atom attempt: {ex.Message}");
                throw; // This is critical for tracking progress
            }
        }

        /// <summary>
        /// Get the next attempt number for an atom in this session
        /// </summary>
        private async Task<int> GetNextAttemptNumberAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                // Query existing attempts for this atom in this session
                var existingAttempts = await GetAtomAttemptsInSessionAsync(sessionId, atomId, context);
                return existingAttempts.Count + 1;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Error getting attempt number: {ex.Message}");
                return 1; // Default to first attempt
            }
        }

        /// <summary>
        /// Get all attempts for an atom in a specific session
        /// </summary>
        private async Task<List<AtomAttempt>> GetAtomAttemptsInSessionAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                // Query the AtomAttempts table for this session and atom
                var scanRequest = new ScanRequest
                {
                    TableName = "AtomAttempts",
                    FilterExpression = "SessionId = :sessionId AND AtomId = :atomId",
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":sessionId"] = new AttributeValue { S = sessionId },
                        [":atomId"] = new AttributeValue { S = atomId }
                    }
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                var attempts = new List<AtomAttempt>();

                foreach (var item in response.Items)
                {
                    attempts.Add(new AtomAttempt
                    {
                        AttemptId = item.GetValueOrDefault("AttemptId")?.S ?? "",
                        SessionId = item.GetValueOrDefault("SessionId")?.S ?? "",
                        AtomId = item.GetValueOrDefault("AtomId")?.S ?? "",
                        AttemptNumber = int.TryParse(item.GetValueOrDefault("AttemptNumber")?.N, out var num) ? num : 0,
                        IsCorrect = item.GetValueOrDefault("IsCorrect")?.BOOL ?? false,
                        Timestamp = DateTime.TryParse(item.GetValueOrDefault("Timestamp")?.S, out var ts) ? ts : DateTime.UtcNow
                    });
                }

                return attempts.OrderBy(a => a.AttemptNumber).ToList();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Error getting atom attempts: {ex.Message}");
                return new List<AtomAttempt>();
            }
        }

        /// <summary>
        /// Save attempt to DynamoDB AtomAttempts table
        /// </summary>
        private async Task SaveAttemptToDatabaseAsync(AtomAttempt attempt, ILambdaContext context)
        {
            try
            {
                var item = new Dictionary<string, AttributeValue>
                {
                    ["AttemptId"] = new AttributeValue { S = attempt.AttemptId },
                    ["SessionId"] = new AttributeValue { S = attempt.SessionId },
                    ["AtomId"] = new AttributeValue { S = attempt.AtomId },
                    ["UserId"] = new AttributeValue { S = attempt.UserId },
                    ["Level"] = new AttributeValue { N = attempt.Level.ToString() },
                    ["QuestionType"] = new AttributeValue { S = attempt.QuestionType },
                    ["IsCorrect"] = new AttributeValue { BOOL = attempt.IsCorrect },
                    ["ResponseTimeMs"] = new AttributeValue { N = attempt.ResponseTimeMs.ToString() },
                    ["AttemptNumber"] = new AttributeValue { N = attempt.AttemptNumber.ToString() },
                    ["Timestamp"] = new AttributeValue { S = attempt.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") },
                    ["SessionDate"] = new AttributeValue { S = attempt.SessionDate },
                    ["TTL"] = new AttributeValue { S = attempt.Timestamp.AddDays(30).ToString("yyyy-MM-ddTHH:mm:ss.fffZ") } // Use ISO 8601 format for TTL
                };

                // Add optional fields if they exist
                if (!string.IsNullOrEmpty(attempt.UserAnswer))
                {
                    item["UserAnswer"] = new AttributeValue { S = attempt.UserAnswer };
                }

                item["RequestedHint"] = new AttributeValue { BOOL = attempt.RequestedHint };

                var putRequest = new PutItemRequest
                {
                    TableName = "AtomAttempts",
                    Item = item
                };

                await _dynamoDbClient.PutItemAsync(putRequest);
                context.Logger.LogInformation($"[Level1Attempt] Saved attempt {attempt.AttemptId} to database with IsCorrect={attempt.IsCorrect}, QuestionType={attempt.QuestionType}, ResponseTimeMs={attempt.ResponseTimeMs}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1Attempt] Error saving attempt to database: {ex.Message}");
                throw;
            }
        }

        private async Task StoreLevel1ResponseAsync(string sessionId, SubmitLevel1ResponseRequest request, Level1EvaluationResult evaluation, ILambdaContext context)
        {
            // TODO: Implement response storage
            await Task.CompletedTask;
        }

        private async Task UpdateLevel1SessionProgressAsync(string sessionId, bool atomPassed, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[Level1] Updating session progress for {sessionId}, atom passed: {atomPassed}");

                var session = await GetLevel1SessionFromDbAsync(sessionId, context);
                if (session == null)
                {
                    context.Logger.LogWarning($"[Level1] Session not found for progress update: {sessionId}");
                    return;
                }

                // Increment completed atoms count when an atom is finished (passed or failed)
                session.CompletedAtoms++;

                // Save updated session
                await SaveLevel1SessionAsync(session, context);

                context.Logger.LogInformation($"[Level1] Updated session progress: {session.CompletedAtoms}/{session.TotalAtoms} atoms completed");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error updating session progress: {ex.Message}");
                // Don't throw - progress update failure shouldn't break the flow
            }
        }

        private async Task<Level1SessionProgress> CalculateLevel1SessionProgressAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var session = await GetLevel1SessionFromDbAsync(sessionId, context);
                if (session == null)
                {
                    return new Level1SessionProgress();
                }

                // Get all attempts for this session to calculate detailed progress
                var allAttempts = new List<AtomAttempt>();
                foreach (var atomId in session.AtomsToReview)
                {
                    var atomAttempts = await GetAtomAttemptsInSessionAsync(sessionId, atomId, context);
                    allAttempts.AddRange(atomAttempts);
                }

                var correctAnswers = allAttempts.Count(a => a.IsCorrect);
                var totalAnswers = allAttempts.Count;

                // Calculate question type breakdown
                var questionTypeCount = new Dictionary<string, int>();
                var questionTypeCorrect = new Dictionary<string, int>();

                foreach (var attempt in allAttempts)
                {
                    var questionType = attempt.QuestionType ?? "unknown";
                    questionTypeCount[questionType] = questionTypeCount.GetValueOrDefault(questionType, 0) + 1;

                    if (attempt.IsCorrect)
                    {
                        questionTypeCorrect[questionType] = questionTypeCorrect.GetValueOrDefault(questionType, 0) + 1;
                    }
                }

                // Calculate timing metrics
                var averageResponseTime = allAttempts.Any() ?
                    allAttempts.Where(a => a.ResponseTimeMs > 0).Average(a => a.ResponseTimeMs) : 0;

                return new Level1SessionProgress
                {
                    CurrentAtomIndex = session.CurrentAtomIndex,
                    TotalAtoms = session.TotalAtoms,
                    CompletedAtoms = session.CompletedAtoms,
                    CorrectAnswers = correctAnswers,
                    TotalAnswers = totalAnswers,
                    QuestionTypeCount = questionTypeCount,
                    QuestionTypeCorrect = questionTypeCorrect,
                    AverageResponseTimeMs = averageResponseTime,
                    Status = session.Status,
                    StartedAt = session.CreatedAt,
                    CompletedAt = session.EndedAt
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error calculating session progress: {ex.Message}");
                return new Level1SessionProgress();
            }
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
                context.Logger.LogInformation($"[Level1SessionCheck] Using table: {_unifiedReviewSessionsTableName}");

                // Query sessions for this user created today
                var scanRequest = new ScanRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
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
            try
            {
                var session = await GetLevel1SessionFromDbAsync(sessionId, context);
                if (session == null)
                {
                    return new Level1PerformanceMetrics();
                }

                // Get all attempts for this session
                var allAttempts = new List<AtomAttempt>();
                foreach (var atomId in session.AtomsToReview)
                {
                    var atomAttempts = await GetAtomAttemptsInSessionAsync(sessionId, atomId, context);
                    allAttempts.AddRange(atomAttempts);
                }

                var totalQuestions = allAttempts.Count;
                var correctAnswers = allAttempts.Count(a => a.IsCorrect);
                var averageResponseTime = allAttempts.Any() ?
                    allAttempts.Where(a => a.ResponseTimeMs > 0).Average(a => a.ResponseTimeMs) : 0;

                // Calculate question type metrics
                var questionTypeMetrics = new Dictionary<string, Level1QuestionTypeMetrics>();
                var questionTypeGroups = allAttempts.GroupBy(a => a.QuestionType ?? "unknown");

                foreach (var group in questionTypeGroups)
                {
                    var questionType = group.Key;
                    var attempts = group.ToList();
                    var correct = attempts.Count(a => a.IsCorrect);
                    var avgTime = attempts.Where(a => a.ResponseTimeMs > 0).Any() ?
                        attempts.Where(a => a.ResponseTimeMs > 0).Average(a => a.ResponseTimeMs) : 0;

                    questionTypeMetrics[questionType] = new Level1QuestionTypeMetrics
                    {
                        QuestionType = questionType,
                        TotalQuestions = attempts.Count,
                        CorrectAnswers = correct,
                        AverageResponseTime = avgTime,
                        HintsUsed = attempts.Count(a => a.RequestedHint),
                        PerformanceLevel = CalculatePerformanceLevel(correct, attempts.Count)
                    };
                }

                return new Level1PerformanceMetrics
                {
                    TotalQuestions = totalQuestions,
                    CorrectAnswers = correctAnswers,
                    OverallAccuracy = totalQuestions > 0 ? (double)correctAnswers / totalQuestions * 100 : 0,
                    AverageResponseTime = averageResponseTime,
                    QuestionTypeMetrics = questionTypeMetrics,
                    HintsUsed = allAttempts.Count(a => a.RequestedHint)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error calculating performance metrics: {ex.Message}");
                return new Level1PerformanceMetrics();
            }
        }

        private string CalculatePerformanceLevel(int correct, int total)
        {
            if (total == 0) return "unknown";

            var accuracy = (double)correct / total;
            return accuracy switch
            {
                >= 0.9 => "excellent",
                >= 0.7 => "good",
                >= 0.5 => "needs_improvement",
                _ => "struggling"
            };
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
                DifficultyScore = ParseNullableInt(item.TryGetValue("DifficultyScore", out var difficultyScore) ? difficultyScore : null),
                ImportanceScore = ParseNullableInt(item.TryGetValue("ImportanceScore", out var importanceScore) ? importanceScore : null),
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
                // Level2CorrectCount and Level3CorrectCount removed - single attempt only
                Level1AttemptCount = ParseInt(item.TryGetValue("Level1AttemptCount", out var level1AttemptCount) ? level1AttemptCount : null),
                // Level2AttemptCount and Level3AttemptCount removed - single attempt only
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

        // CalculateIntervalFromPriority method removed - no longer needed with priority-based system

        // Helper methods for Level 1 session support
        private int DetermineStartingLevel(AtomForLevel1Review atom)
        {
            // Determine which level this atom should start at based on its current status
            if (atom.Level1Status != "completed")
            {
                return 1; // Start at Level 1 if not completed
            }
            else if (atom.Level2Status != Common.Enums.AtomLevelStatus.Completed)
            {
                return 2; // Start at Level 2 if Level 1 is completed but Level 2 is not
            }
            else if (atom.Level3Status != Common.Enums.AtomLevelStatus.Completed)
            {
                return 3; // Start at Level 3 if Level 1 and 2 are completed but Level 3 is not
            }

            return 1; // Default to Level 1 if all are completed (shouldn't happen in normal flow)
        }

        private int CalculateLevel1SessionTime(AtomForLevel1Review[] atoms)
        {
            int totalMinutes = 0;

            foreach (var atom in atoms)
            {
                // Add time based on which levels need to be completed
                if (atom.Level1Status != "completed")
                {
                    totalMinutes += 3; // 3 minutes for Level 1
                }
                if (atom.Level2Status != Common.Enums.AtomLevelStatus.Completed && atom.Level1Status == "completed")
                {
                    totalMinutes += 5; // 5 minutes for Level 2
                }
                if (atom.Level3Status != Common.Enums.AtomLevelStatus.Completed && atom.Level2Status == Common.Enums.AtomLevelStatus.Completed)
                {
                    totalMinutes += 7; // 7 minutes for Level 3
                }
            }

            return totalMinutes;
        }

        /// <summary>
        /// Helper method to get unified session from database for Level 1 integration
        /// </summary>
        private async Task<Common.Models.UnifiedReviewSession> GetUnifiedSessionFromDbAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var getRequest = new Amazon.DynamoDBv2.Model.GetItemRequest
                {
                    TableName = _unifiedReviewSessionsTableName,
                    Key = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
                    {
                        { "SessionId", new Amazon.DynamoDBv2.Model.AttributeValue { S = sessionId } }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (!response.IsItemSet)
                {
                    return null;
                }

                var item = response.Item;
                return new Common.Models.UnifiedReviewSession
                {
                    SessionId = item["SessionId"].S,
                    UserId = item["UserId"].S,
                    SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "unified_mixed_levels",
                    Status = item.ContainsKey("Status") ? item["Status"].S : "active",
                    CreatedAt = DateTime.Parse(item["CreatedAt"].S),
                    EndedAt = item.ContainsKey("EndedAt") && !string.IsNullOrEmpty(item["EndedAt"].S) ? DateTime.Parse(item["EndedAt"].S) : null,
                    AtomsToReview = item.ContainsKey("AtomsToReview") ?
                        JsonHelper.Deserialize<List<string>>(item["AtomsToReview"].S) ?? new List<string>() :
                        new List<string>(),
                    TotalAtoms = item.ContainsKey("TotalAtoms") ? int.Parse(item["TotalAtoms"].N) : 0,
                    CurrentAtomIndex = item.ContainsKey("CurrentAtomIndex") ? int.Parse(item["CurrentAtomIndex"].N) : 0,
                    CompletedAtoms = item.ContainsKey("CompletedAtoms") ? int.Parse(item["CompletedAtoms"].N) : 0,
                    SessionDate = item.ContainsKey("SessionDate") ? item["SessionDate"].S : DateTime.UtcNow.ToString("yyyy-MM-dd"),
                    EstimatedTimeMinutes = item.ContainsKey("EstimatedTimeMinutes") ? int.Parse(item["EstimatedTimeMinutes"].N) : 0,
                    ActualTimeMinutes = item.ContainsKey("ActualTimeMinutes") ? int.Parse(item["ActualTimeMinutes"].N) : 0
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error getting unified session from DB: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Converts a unified session to Level 1 session format for compatibility
        /// </summary>
        private Level1ReviewSession ConvertUnifiedToLevel1Session(Common.Models.UnifiedReviewSession unifiedSession)
        {
            return new Level1ReviewSession
            {
                SessionId = unifiedSession.SessionId,
                UserId = unifiedSession.UserId,
                SessionType = "unified_level1", // Mark as unified for tracking
                Status = unifiedSession.Status,
                CreatedAt = unifiedSession.CreatedAt,
                EndedAt = unifiedSession.EndedAt,
                AtomsToReview = unifiedSession.AtomsToReview,
                TotalAtoms = unifiedSession.TotalAtoms,
                CurrentAtomIndex = unifiedSession.CurrentAtomIndex,
                CompletedAtoms = unifiedSession.CompletedAtoms,
                Settings = new Level1SessionSettings
                {
                    ShowHints = unifiedSession.Settings?.ShowHints ?? true,
                    PreferredQuestionTypes = unifiedSession.Settings?.Level1?.PreferredQuestionTypes ?? new List<string>(),
                    DisabledQuestionTypes = unifiedSession.Settings?.Level1?.DisabledQuestionTypes ?? new List<string>(),
                    MaxAttemptsPerAtom = unifiedSession.Settings?.MaxAttemptsPerAtom ?? 3,
                    AutoProgressOnCorrect = unifiedSession.Settings?.AutoProgressOnCorrect ?? true
                }
            };
        }

        /// <summary>
        /// Store user's preferred question type for a specific atom in this session
        /// </summary>
        public async Task StoreUserPreferredQuestionTypeAsync(string sessionId, string atomId, string questionType, ILambdaContext context)
        {
            try
            {
                var tableName = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_PREFERENCES_TABLE") ?? "Level1QuestionPreferences";
                var preferenceId = $"{sessionId}#{atomId}";

                var putRequest = new PutItemRequest
                {
                    TableName = tableName,
                    Item = new Dictionary<string, AttributeValue>
                    {
                        { "PreferenceId", new AttributeValue { S = preferenceId } },
                        { "SessionId", new AttributeValue { S = sessionId } },
                        { "AtomId", new AttributeValue { S = atomId } },
                        { "PreferredQuestionType", new AttributeValue { S = questionType } },
                        { "CreatedAt", new AttributeValue { S = DateTime.UtcNow.ToString("O") } },
                        { "TTL", new AttributeValue { N = ((DateTimeOffset)DateTime.UtcNow.AddDays(7)).ToUnixTimeSeconds().ToString() } } // 7 days TTL
                    }
                };

                await _dynamoDbClient.PutItemAsync(putRequest);
                context.Logger.LogInformation($"[Level1] Stored user preferred question type '{questionType}' for atom {atomId} in session {sessionId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error storing user preferred question type: {ex.Message}");
                // Don't throw - this is not critical for core functionality
            }
        }

        /// <summary>
        /// Get user's preferred question type for a specific atom in this session
        /// </summary>
        private async Task<string> GetUserPreferredQuestionTypeAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                var tableName = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_PREFERENCES_TABLE") ?? "Level1QuestionPreferences";
                var preferenceId = $"{sessionId}#{atomId}";

                var getRequest = new GetItemRequest
                {
                    TableName = tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "PreferenceId", new AttributeValue { S = preferenceId } }
                    }
                };

                var response = await _dynamoDbClient.GetItemAsync(getRequest);

                if (response.Item != null && response.Item.ContainsKey("PreferredQuestionType"))
                {
                    var questionType = response.Item["PreferredQuestionType"].S;
                    context.Logger.LogInformation($"[Level1] Retrieved user preferred question type '{questionType}' for atom {atomId} in session {sessionId}");
                    return questionType;
                }

                context.Logger.LogInformation($"[Level1] No user preferred question type found for atom {atomId} in session {sessionId}");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level1] Error retrieving user preferred question type: {ex.Message}");
                return null; // Return null on error - not critical
            }
        }
    }
}
