using Amazon.DynamoDBv2;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using Common.Repositories;
using Common.Helpers;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2.Model;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using ReviewSystemFunction.Services;
using Common.Services;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Unified review orchestration service that handles all 3 levels in one cohesive flow
    /// Embeds and consolidates logic from Level1/2/3 services using copy-and-embed approach
    /// </summary>
    public class UnifiedReviewOrchestrationService : IUnifiedReviewOrchestrationService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly IUnifiedSessionDataService _sessionDataService;
        private readonly IUnifiedQuestionGenerationService _questionGenerationService;
        private readonly IUnifiedEvaluationService _evaluationService;
        private readonly INoteRepository _noteRepository;
        private readonly HttpClient _httpClient;
        
        // Table names
        private readonly string _atomsTableName;
        private readonly string _unifiedReviewSessionsTableName;
        private readonly string _unifiedAttemptsTableName;
        
        // API URLs for external services (copied from individual level services)
        private readonly string _level1QuestionGenerationApiUrl;
        private readonly string _level2EvaluationApiUrl;
        private readonly string _level3QuestionGenerationApiUrl;
        private readonly string _level3EvaluationApiUrl;
        private readonly IUnifiedSessionQuestionService _questionService;
        private readonly IUnifiedAtomPriorityService _priorityService;
        private readonly IAtomLevelCalculationService _levelCalculationService;
        private readonly EnhancedQuestionStorageService _enhancedQuestionStorage;

        public UnifiedReviewOrchestrationService(
            IAmazonDynamoDB dynamoDbClient,
            IUnifiedSessionDataService sessionDataService,
            IUnifiedQuestionGenerationService questionGenerationService,
            IUnifiedEvaluationService evaluationService,
            INoteRepository noteRepository,
            HttpClient httpClient,
            IUnifiedSessionQuestionService questionService,
            IUnifiedAtomPriorityService priorityService,
            IAtomLevelCalculationService levelCalculationService)
        {
            _dynamoDbClient = dynamoDbClient;
            _sessionDataService = sessionDataService;
            _questionGenerationService = questionGenerationService;
            _evaluationService = evaluationService;
            _noteRepository = noteRepository;
            _httpClient = httpClient;
            _questionService = questionService;
            _priorityService = priorityService;
            _levelCalculationService = levelCalculationService;

            // Initialize enhanced question storage service
            var unifiedSessionQuestionsTableName = Environment.GetEnvironmentVariable("UNIFIED_SESSION_QUESTIONS_TABLE") ?? "UnifiedSessionQuestions";
            _enhancedQuestionStorage = new EnhancedQuestionStorageService(_dynamoDbClient, unifiedSessionQuestionsTableName);
            
            // Initialize table names from environment variables
            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _unifiedReviewSessionsTableName = Environment.GetEnvironmentVariable("UNIFIED_REVIEW_SESSIONS_TABLE_NAME") ?? "UnifiedReviewSessions";
            _unifiedAttemptsTableName = Environment.GetEnvironmentVariable("UNIFIED_ATTEMPTS_TABLE_NAME") ?? "UnifiedAttempts";
            
            // Initialize API URLs (copied from individual level services)
            _level1QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_GENERATION_API_URL");
            _level2EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL2_EVALUATION_API_URL");
            _level3QuestionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_QUESTION_GENERATION_API_URL");
            _level3EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_EVALUATION_API_URL");
        }

        /// <summary>
        /// Start a new unified review session with atoms selected by priority algorithm
        /// Enforces "1 session per day per user" rule
        /// Focuses on session creation and management, delegates atom retrieval to GetAtomsForUnifiedReviewAsync
        /// </summary>
        public async Task<UnifiedSessionResponse> StartUnifiedSessionAsync(
            StartUnifiedSessionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Starting unified session for user: {request.UserId}");

            try
            {
                // This method focuses on session creation and management only
                // Atom retrieval is delegated to GetAtomsForUnifiedReviewAsync (shared with GetTodayReviewAtomsHandler)

                // Step 1: Check for existing active session for today (enforce 1 session per day rule)
                context.Logger.LogInformation($"[UnifiedReview] Checking for existing active session for user {request.UserId} on {DateTime.UtcNow.Date:yyyy-MM-dd}");
                var existingSession = await FindTodaysActiveSessionAsync(request.UserId, context);
                if (existingSession != null)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Found existing active session for today: {existingSession.SessionId}");
                    context.Logger.LogInformation($"[UnifiedReview] Existing session created at: {existingSession.StartTime:yyyy-MM-dd HH:mm:ss}");
                    context.Logger.LogInformation($"[UnifiedReview] Existing session status: {existingSession.Status}");
                    context.Logger.LogInformation($"[UnifiedReview] Existing session has {existingSession.AtomProgresses?.Count ?? 0} atoms");

                    // Validate existing session is still valid (active or paused)
                    if ((existingSession.Status == "active" || existingSession.Status == "paused") && existingSession.AtomProgresses?.Count > 0)
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Validating atoms in existing session: {existingSession.SessionId}");

                        // IMPORTANT: Validate and filter atoms in existing session to remove archived/deleted atoms
                        var validatedSession = await ValidateAndFilterSessionAtomsAsync(existingSession, context);

                        if (validatedSession.AtomProgresses?.Count > 0)
                        {
                            context.Logger.LogInformation($"[UnifiedReview] Reusing existing session: {validatedSession.SessionId} (status: {validatedSession.Status}) with {validatedSession.AtomProgresses.Count} valid atoms");

                            // If session was paused, resume it
                            if (validatedSession.Status == "paused")
                            {
                                validatedSession.Status = "active";
                                context.Logger.LogInformation($"[UnifiedReview] Resuming paused session: {validatedSession.SessionId}");
                            }

                            // Update last activity time to show session is being accessed
                            validatedSession.LastActivityTime = DateTime.UtcNow;
                            await _sessionDataService.UpdateUnifiedSessionAsync(validatedSession, context);

                            // Return validated session data in the expected format
                            // Check if current atom at CurrentAtomIndex is completed and failed
                            UnifiedAtomProgress currentAtom = null;

                            if (validatedSession.CurrentAtomIndex < validatedSession.AtomProgresses.Count)
                            {
                                var atomAtCurrentIndex = validatedSession.AtomProgresses[validatedSession.CurrentAtomIndex];

                                // If current atom is completed and failed, move to next atom
                                if (atomAtCurrentIndex.IsCompleted && atomAtCurrentIndex.CompletionStatus == "failed")
                                {
                                    context.Logger.LogInformation($"[UnifiedReview] Current atom {atomAtCurrentIndex.AtomId} is completed and failed, moving to next atom");
                                    validatedSession.CurrentAtomIndex++;

                                    // Update session with new index
                                    await _sessionDataService.UpdateUnifiedSessionAsync(validatedSession, context);
                                }
                            }

                            // Get the current atom (either the original one or the next one after failed atom)
                            currentAtom = validatedSession.AtomProgresses?.FirstOrDefault(a => !a.IsCompleted);

                        // PRESERVE EXISTING SESSION STATE - Don't clear questions when resuming
                        // This ensures the user sees exactly the same state as before pausing
                        context.Logger.LogInformation($"[UnifiedReview] Preserving existing session state for seamless resume");

                        if (currentAtom != null && currentAtom.CurrentQuestion != null)
                        {
                            context.Logger.LogInformation($"[UnifiedReview] Preserving existing question for Level {currentAtom.CurrentLevel}: {currentAtom.CurrentQuestion.QuestionId}");
                        }

                        // Determine next action based on current atom level and question state
                        string existingNextAction;
                        string existingStatusMessage;

                        if (currentAtom == null)
                        {
                            existingNextAction = "session_complete";
                            existingStatusMessage = "Session completed - all atoms reviewed";
                        }
                        else if (currentAtom.CurrentLevel == 1 && currentAtom.CurrentQuestion == null)
                        {
                            // For Level 1, include attempt information in the action and message
                            var attemptsUsed = GetCurrentAttemptNumber(currentAtom, 1) - 1;
                            var maxAttempts = 3;

                            existingNextAction = "select_question_type";
                            existingStatusMessage = attemptsUsed > 0
                                ? $"Try again! Attempt {attemptsUsed + 1}/{maxAttempts}. Please select a question type for a new question."
                                : $"Please select a question type for Level {currentAtom.CurrentLevel}";
                        }
                        else if (currentAtom.CurrentQuestion == null)
                        {
                            existingNextAction = "generate_question";
                            existingStatusMessage = $"Please generate a Level {currentAtom.CurrentLevel} question to continue";
                        }
                        else
                        {
                            existingNextAction = "continue_with_question";
                            existingStatusMessage = "Resuming session - question ready for answer";
                        }

                            return new UnifiedSessionResponse
                            {
                                SessionId = validatedSession.SessionId,
                                Status = validatedSession.Status,
                                CurrentAtom = currentAtom,
                                CurrentQuestion = currentAtom?.CurrentQuestion, // Use actual question state
                                Metrics = validatedSession.Metrics,
                                IsSessionComplete = currentAtom == null,
                                NextAction = existingNextAction,
                                Messages = new List<string> { existingStatusMessage },
                                // Include complete atom progression data for segmented progress bar
                                AllAtoms = validatedSession.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                                CurrentAtomIndex = validatedSession.CurrentAtomIndex,
                                // Include session type and note ID for navigation
                                SessionType = validatedSession.SessionType ?? "daily",
                                NoteId = validatedSession.NoteId
                            };
                        }
                        else
                        {
                            context.Logger.LogWarning($"[UnifiedReview] Existing session {existingSession.SessionId} has no valid atoms after validation, creating new session");
                        }
                    }
                    else
                    {
                        context.Logger.LogWarning($"[UnifiedReview] Existing session {existingSession.SessionId} is invalid (Status: {existingSession.Status}, Atoms: {existingSession.AtomProgresses?.Count ?? 0})");
                        context.Logger.LogInformation($"[UnifiedReview] Will create new session to replace invalid one");
                    }
                }
                // Step 2: Get atoms for review using shared priority algorithm
                var atomsForReview = await GetAtomsForUnifiedReviewAsync(request.UserId, request.MaxAtoms ?? 5, context);

                // Step 3: Initialize atoms for session (set appropriate starting levels)
                var initializedAtoms = await InitializeAtomsForSessionAsync(atomsForReview, context);

                if (!initializedAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found for review for user: {request.UserId}");
                    return new UnifiedSessionResponse
                    {
                        Status = "no_atoms",
                        IsSessionComplete = true,
                        NextAction = "session_complete",
                        Messages = new List<string> { "No atoms available for review at this time." },
                        AllAtoms = new List<UnifiedAtomProgress>(),
                        CurrentAtomIndex = 0,
                        // Default values for daily session with no atoms
                        SessionType = "daily",
                        NoteId = null
                    };
                }

                // Step 4: Create unified session
                context.Logger.LogInformation($"[UnifiedReview] === CREATING NEW SESSION ===");
                context.Logger.LogInformation($"[UnifiedReview] No existing active session found - creating new session for user: {request.UserId}");

                var sessionId = Guid.NewGuid().ToString();
                var currentTime = DateTime.UtcNow;

                context.Logger.LogInformation($"[UnifiedReview] New session ID: {sessionId}");
                context.Logger.LogInformation($"[UnifiedReview] Session creation time: {currentTime:yyyy-MM-dd HH:mm:ss}");

                var session = new UnifiedReviewSession
                {
                    SessionId = sessionId,
                    UserId = request.UserId,
                    StartTime = currentTime,
                    Status = "active",
                    CurrentAtomIndex = 0,
                    Settings = request.Settings,
                    LastActivityTime = currentTime,
                    TTL = ((DateTimeOffset)currentTime.AddDays(7)).ToUnixTimeSeconds(), // 7 day TTL
                    SessionType = "daily", // Explicitly set session type for daily sessions
                    NoteId = null // Daily sessions are not tied to a specific note
                };

                // Step 5: Initialize atom progresses with starting levels
                foreach (var atom in initializedAtoms)
                {
                    var startingLevel = DetermineStartingLevel(atom, context);
                    var atomProgress = new UnifiedAtomProgress
                    {
                        AtomId = atom.AtomId,
                        Title = atom.Title,
                        Content = atom.Content,
                        NoteId = atom.NoteId,
                        NoteTitle = "Unknown", // Will be populated later
                        StartingLevel = startingLevel,
                        CurrentLevel = startingLevel,
                        MaxLevelReached = 0,
                        IsCompleted = false,
                        CompletionStatus = "not_started",
                        DifficultyScore = atom.DifficultyScore,
                        ImportanceScore = atom.ImportanceScore
                    };
                    session.AtomProgresses.Add(atomProgress);
                }

                // Step 3.5: Populate note titles for all atoms
                await PopulateNoteTitlesAsync(session.AtomProgresses, context);

                // Step 6: Initialize session metrics
                session.Metrics = new UnifiedSessionMetrics
                {
                    TotalAtoms = atomsForReview.Count,
                    SessionStartTime = DateTime.UtcNow
                };

                // Step 7: No automatic question generation - all questions must be generated via GenerateQuestionHandler
                // This ensures consistent flow through the new question generation endpoint

                // Step 8: Save session to database
                context.Logger.LogInformation($"[UnifiedReview] Saving new session to database...");
                await _sessionDataService.SaveUnifiedSessionAsync(session, context);

                context.Logger.LogInformation($"[UnifiedReview] ✅ SUCCESSFULLY CREATED NEW SESSION: {sessionId}");
                context.Logger.LogInformation($"[UnifiedReview] Session contains {atomsForReview.Count} atoms for review");
                context.Logger.LogInformation($"[UnifiedReview] === NEW SESSION CREATION COMPLETE ===");

                // All questions must be generated via GenerateQuestionHandler - no automatic generation
                var firstAtom = session.AtomProgresses.First();
                string nextAction = firstAtom.CurrentLevel == 1 ? "select_question_type" : "generate_question";
                string statusMessage = firstAtom.CurrentLevel == 1
                    ? $"Session started with {atomsForReview.Count} atoms. Please select a question type to begin Level 1."
                    : $"Session started with {atomsForReview.Count} atoms. Please generate a question to begin.";

                return new UnifiedSessionResponse
                {
                    SessionId = sessionId,
                    Status = "active",
                    CurrentAtom = firstAtom,
                    CurrentQuestion = null, // No automatic question generation
                    Metrics = session.Metrics,
                    IsSessionComplete = false,
                    NextAction = nextAction,
                    Messages = new List<string> { statusMessage },
                    // Include complete atom progression data for segmented progress bar
                    AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                    CurrentAtomIndex = session.CurrentAtomIndex,
                    // Include session type and note ID for navigation
                    SessionType = session.SessionType ?? "daily",
                    NoteId = session.NoteId
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error starting unified session: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Full exception: {ex}");
                throw;
            }
        }

        /// <summary>
        /// Start a note-specific review session containing ALL atoms from a specific note
        /// Unlike daily review sessions, this creates a dedicated session for a single note
        /// </summary>
        public async Task<UnifiedSessionResponse> StartNoteSpecificSessionAsync(StartUnifiedSessionRequest request, ILambdaContext context)
        {
            // Validate that noteId is provided for note-specific sessions
            if (string.IsNullOrEmpty(request.NoteId))
            {
                throw new ArgumentException("NoteId is required for note-specific sessions");
            }

            context.Logger.LogInformation($"[UnifiedReview] Starting note-specific session for user {request.UserId}, noteId: {request.NoteId}");

            try
            {
                // Step 1: Check for existing active note-specific session for this note
                context.Logger.LogInformation($"[UnifiedReview] Checking for existing note-specific session for note: {request.NoteId}");
                var existingSession = await FindActiveNoteSpecificSessionAsync(request.UserId, request.NoteId, context);
                if (existingSession != null)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Found existing note-specific session: {existingSession.SessionId}");

                    // IMPORTANT: Validate and filter atoms in existing note-specific session to remove archived/deleted atoms
                    context.Logger.LogInformation($"[UnifiedReview] Validating atoms in existing note-specific session: {existingSession.SessionId}");
                    var validatedSession = await ValidateAndFilterSessionAtomsAsync(existingSession, context);

                    if (validatedSession.AtomProgresses?.Count > 0)
                    {
                        // Resume validated session
                        var currentAtom = GetCurrentAtomFromSession(validatedSession, context);
                        var nextAction = DetermineNextAction(validatedSession, currentAtom, context);
                        var statusMessage = $"Resuming note-specific review session for note {request.NoteId} with {validatedSession.AtomProgresses.Count} valid atoms";

                        return new UnifiedSessionResponse
                        {
                            SessionId = validatedSession.SessionId,
                            Status = validatedSession.Status,
                            CurrentAtom = currentAtom,
                            CurrentQuestion = null,
                            Metrics = validatedSession.Metrics,
                            IsSessionComplete = validatedSession.Status == "completed",
                            NextAction = nextAction,
                            Messages = new List<string> { statusMessage },
                            AllAtoms = validatedSession.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                            CurrentAtomIndex = validatedSession.CurrentAtomIndex,
                            // Include session type and note ID for navigation
                            SessionType = validatedSession.SessionType ?? "note-specific",
                            NoteId = validatedSession.NoteId
                        };
                    }
                    else
                    {
                        context.Logger.LogWarning($"[UnifiedReview] Existing note-specific session {existingSession.SessionId} has no valid atoms after validation, creating new session");
                        // Continue to create a new session since the existing one has no valid atoms
                    }
                }

                // Step 2: Load ALL atoms from the specified note
                var noteAtoms = await _sessionDataService.LoadAllAtomsFromNoteAsync(request.UserId, request.NoteId, context);

                if (!noteAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found in note {request.NoteId} for user: {request.UserId}");
                    return new UnifiedSessionResponse
                    {
                        Status = "no_atoms",
                        IsSessionComplete = true,
                        NextAction = "session_complete",
                        Messages = new List<string> { $"No atoms found in the specified note." },
                        AllAtoms = new List<UnifiedAtomProgress>(),
                        CurrentAtomIndex = 0
                    };
                }

                // Step 3: Initialize atoms for session (set appropriate starting levels)
                var initializedAtoms = await InitializeAtomsForSessionAsync(noteAtoms, context);

                // Step 4: Create note-specific session
                context.Logger.LogInformation($"[UnifiedReview] === CREATING NEW NOTE-SPECIFIC SESSION ===");
                context.Logger.LogInformation($"[UnifiedReview] Creating note-specific session for user: {request.UserId}, note: {request.NoteId}");

                var sessionId = Guid.NewGuid().ToString();
                var currentTime = DateTime.UtcNow;

                context.Logger.LogInformation($"[UnifiedReview] New note-specific session ID: {sessionId}");
                context.Logger.LogInformation($"[UnifiedReview] Session creation time: {currentTime:yyyy-MM-dd HH:mm:ss}");

                var session = new UnifiedReviewSession
                {
                    SessionId = sessionId,
                    UserId = request.UserId,
                    StartTime = currentTime,
                    Status = "active",
                    CurrentAtomIndex = 0,
                    Settings = request.Settings ?? new UnifiedSessionSettings(),
                    LastActivityTime = currentTime,
                    TTL = ((DateTimeOffset)currentTime.AddDays(7)).ToUnixTimeSeconds(), // 7 day TTL
                    SessionType = "note-specific",
                    NoteId = request.NoteId
                };

                // Step 5: Initialize atom progresses
                session.AtomProgresses = initializedAtoms.Select(atom => new UnifiedAtomProgress
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    CurrentLevel = atom.CurrentLevel,
                    MaxLevelReached = 0, // UnifiedAtomProgress uses MaxLevelReached instead of MaxLevel
                    CompletionStatus = "not_started", // UnifiedAtomProgress uses CompletionStatus instead of Status
                    Level1Attempts = new List<UnifiedAttempt>(),
                    Level2Attempts = new List<UnifiedAttempt>(),
                    Level3Attempts = new List<UnifiedAttempt>()
                }).ToList();

                // Step 6: Initialize session metrics
                session.Metrics = new UnifiedSessionMetrics
                {
                    TotalAtoms = initializedAtoms.Count,
                    CompletedAtoms = 0,
                    AtomsPassedLevel1 = 0,
                    AtomsPassedLevel2 = 0,
                    AtomsPassedLevel3 = 0,
                    TotalAttempts = 0,
                    TotalCorrectAttempts = 0,
                    AverageScore = 0,
                    TotalResponseTimeMs = 0,
                    AverageResponseTimeMs = 0,
                    HighScoreCount = 0,
                    MediumScoreCount = 0,
                    LowScoreCount = 0
                };

                // Step 7: Save session to database
                await _sessionDataService.SaveUnifiedSessionAsync(session, context);

                // Step 8: Get first atom and determine next action
                var firstAtom = GetCurrentAtomFromSession(session, context);
                var nextActionForNew = DetermineNextAction(session, firstAtom, context);
                var statusMessageForNew = $"Started note-specific review session for note {request.NoteId} with {initializedAtoms.Count} atoms";

                context.Logger.LogInformation($"[UnifiedReview] Note-specific session created successfully: {sessionId}");

                return new UnifiedSessionResponse
                {
                    SessionId = sessionId,
                    Status = "active",
                    CurrentAtom = firstAtom,
                    CurrentQuestion = null,
                    Metrics = session.Metrics,
                    IsSessionComplete = false,
                    NextAction = nextActionForNew,
                    Messages = new List<string> { statusMessageForNew },
                    AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                    CurrentAtomIndex = session.CurrentAtomIndex,
                    // Include session type and note ID for navigation
                    SessionType = session.SessionType ?? "note-specific",
                    NoteId = session.NoteId
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error starting note-specific session: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Full exception: {ex}");
                throw;
            }
        }

        /// <summary>
        /// Find existing active note-specific session for a user and note
        /// </summary>
        public async Task<UnifiedReviewSession> FindActiveNoteSpecificSessionAsync(string userId, string noteId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedReview] Looking for existing note-specific session for user: {userId}, note: {noteId}");

                // Get recent sessions for this user (last 7 days to match TTL)
                var recentStart = DateTime.UtcNow.AddDays(-7);
                var now = DateTime.UtcNow;

                var recentSessions = await _sessionDataService.FindUserSessionsByDateRangeAsync(
                    userId,
                    recentStart,
                    now,
                    context);

                context.Logger.LogInformation($"[UnifiedReview] Found {recentSessions.Count} recent sessions for user");

                // Filter for active note-specific sessions for this note
                var activeNoteSession = recentSessions.FirstOrDefault(s =>
                    s.SessionType == "note-specific" &&
                    s.NoteId == noteId &&
                    (s.Status == "active" || s.Status == "paused"));

                if (activeNoteSession != null)
                {
                    context.Logger.LogInformation($"[UnifiedReview] ✅ FOUND EXISTING NOTE-SPECIFIC SESSION: {activeNoteSession.SessionId}");
                    context.Logger.LogInformation($"[UnifiedReview] Session details: Created={activeNoteSession.StartTime:yyyy-MM-dd HH:mm:ss}, Atoms={activeNoteSession.AtomProgresses?.Count ?? 0}, Status={activeNoteSession.Status}");
                    return activeNoteSession;
                }

                context.Logger.LogInformation($"[UnifiedReview] No existing note-specific session found for note: {noteId}");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error finding note-specific session: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Restart a note-specific review session, clearing all progress but maintaining the same session ID
        /// This allows users to start over with the same note without creating a new session
        /// </summary>
        public async Task<UnifiedSessionResponse> RestartNoteSpecificSessionAsync(StartUnifiedSessionRequest request, ILambdaContext context)
        {
            // Validate required parameters for restart
            if (string.IsNullOrEmpty(request.RestartSessionId))
            {
                throw new ArgumentException("RestartSessionId is required for restarting sessions");
            }

            if (string.IsNullOrEmpty(request.NoteId))
            {
                throw new ArgumentException("NoteId is required for restarting note-specific sessions");
            }

            context.Logger.LogInformation($"[UnifiedReview] Restarting note-specific session {request.RestartSessionId} for user {request.UserId}, noteId: {request.NoteId}");

            try
            {
                // Step 1: Load the existing session
                var existingSession = await _sessionDataService.LoadUnifiedSessionAsync(request.RestartSessionId, context);
                if (existingSession == null)
                {
                    context.Logger.LogError($"[UnifiedReview] Session not found for restart: {request.RestartSessionId}");
                    throw new InvalidOperationException($"Session {request.RestartSessionId} not found");
                }

                // Step 2: Verify this is a note-specific session for the correct note
                if (existingSession.SessionType != "note-specific" || existingSession.NoteId != request.NoteId)
                {
                    context.Logger.LogError($"[UnifiedReview] Invalid session type or note mismatch for restart. SessionType: {existingSession.SessionType}, NoteId: {existingSession.NoteId}, Expected: {request.NoteId}");
                    throw new InvalidOperationException("Session is not a note-specific session for the specified note");
                }

                // Step 3: Verify user ownership
                if (existingSession.UserId != request.UserId)
                {
                    context.Logger.LogError($"[UnifiedReview] User mismatch for session restart. Session UserId: {existingSession.UserId}, Request UserId: {request.UserId}");
                    throw new UnauthorizedAccessException("User does not own this session");
                }

                // Step 4: Reload all atoms from the note (in case atoms were added/removed)
                var noteAtoms = await _sessionDataService.LoadAllAtomsFromNoteAsync(request.UserId, request.NoteId, context);

                if (!noteAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found in note {request.NoteId} for restart");
                    return new UnifiedSessionResponse
                    {
                        Status = "no_atoms",
                        IsSessionComplete = true,
                        NextAction = "session_complete",
                        Messages = new List<string> { $"No atoms found in the specified note." },
                        AllAtoms = new List<UnifiedAtomProgress>(),
                        CurrentAtomIndex = 0
                    };
                }

                // Step 5: Reset session state while keeping the same session ID
                existingSession.Status = "active";
                existingSession.CurrentAtomIndex = 0;
                existingSession.LastActivityTime = DateTime.UtcNow;

                // Step 6: Reset atom progresses (clear all previous attempts)
                var initializedAtoms = await InitializeAtomsForSessionAsync(noteAtoms, context);
                existingSession.AtomProgresses = initializedAtoms.Select(atom => new UnifiedAtomProgress
                {
                    AtomId = atom.AtomId,
                    Title = atom.Title,
                    Content = atom.Content,
                    CurrentLevel = atom.CurrentLevel,
                    MaxLevelReached = 0, // UnifiedAtomProgress uses MaxLevelReached instead of MaxLevel
                    CompletionStatus = "not_started", // UnifiedAtomProgress uses CompletionStatus instead of Status
                    Level1Attempts = new List<UnifiedAttempt>(),
                    Level2Attempts = new List<UnifiedAttempt>(),
                    Level3Attempts = new List<UnifiedAttempt>()
                }).ToList();

                // Step 7: Reset session metrics
                existingSession.Metrics = new UnifiedSessionMetrics
                {
                    TotalAtoms = initializedAtoms.Count,
                    CompletedAtoms = 0,
                    AtomsPassedLevel1 = 0,
                    AtomsPassedLevel2 = 0,
                    AtomsPassedLevel3 = 0,
                    TotalAttempts = 0,
                    TotalCorrectAttempts = 0,
                    AverageScore = 0,
                    TotalResponseTimeMs = 0,
                    AverageResponseTimeMs = 0,
                    HighScoreCount = 0,
                    MediumScoreCount = 0,
                    LowScoreCount = 0
                };

                // Step 8: Save the reset session to database
                await _sessionDataService.UpdateUnifiedSessionAsync(existingSession, context);

                // Step 9: Get first atom and determine next action
                var firstAtom = GetCurrentAtomFromSession(existingSession, context);
                var nextAction = DetermineNextAction(existingSession, firstAtom, context);
                var statusMessage = $"Restarted note-specific review session for note {request.NoteId} with {initializedAtoms.Count} atoms";

                context.Logger.LogInformation($"[UnifiedReview] Note-specific session restarted successfully: {request.RestartSessionId}");

                return new UnifiedSessionResponse
                {
                    SessionId = existingSession.SessionId,
                    Status = "active",
                    CurrentAtom = firstAtom,
                    CurrentQuestion = null,
                    Metrics = existingSession.Metrics,
                    IsSessionComplete = false,
                    NextAction = nextAction,
                    Messages = new List<string> { statusMessage },
                    AllAtoms = existingSession.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                    CurrentAtomIndex = existingSession.CurrentAtomIndex,
                    // Include session type and note ID for navigation
                    SessionType = existingSession.SessionType ?? "note-specific",
                    NoteId = existingSession.NoteId
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error restarting note-specific session: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Full exception: {ex}");
                throw;
            }
        }

        /// <summary>
        /// Find existing active DAILY session for today for a user
        /// Enforces "1 daily session per day per user" rule
        /// Only returns daily sessions (sessions without noteId or with sessionType='daily')
        /// Note-specific sessions are handled separately and don't interfere with daily sessions
        /// Enhanced with comprehensive logging for debugging
        /// Now public to support session detection via GET endpoint
        /// </summary>
        public async Task<UnifiedReviewSession> FindTodaysActiveSessionAsync(string userId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedReview] === DAILY SESSION DEDUPLICATION CHECK ===");
                context.Logger.LogInformation($"[UnifiedReview] Looking for existing DAILY session for user: {userId}");
                context.Logger.LogInformation($"[UnifiedReview] Current UTC time: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}");

                // Get today's date in UTC for consistent comparison
                var today = DateTime.UtcNow.Date;
                var todayStart = today;
                var todayEnd = today.AddDays(1);

                context.Logger.LogInformation($"[UnifiedReview] Today's date range: {todayStart:yyyy-MM-dd HH:mm:ss} to {todayEnd:yyyy-MM-dd HH:mm:ss}");
                context.Logger.LogInformation($"[UnifiedReview] Querying database for existing sessions...");

                // Query sessions for this user created today using the UserIdIndex GSI
                var todaySessions = await _sessionDataService.FindUserSessionsByDateRangeAsync(
                    userId,
                    todayStart,
                    todayEnd,
                    context);

                context.Logger.LogInformation($"[UnifiedReview] Database query returned {todaySessions.Count} sessions for today");

                if (todaySessions.Any())
                {
                    // Filter for DAILY sessions only (sessions without noteId or with sessionType='daily')
                    var dailySessions = todaySessions.Where(s =>
                        string.IsNullOrEmpty(s.NoteId) || s.SessionType == "daily").ToList();

                    context.Logger.LogInformation($"[UnifiedReview] Found {dailySessions.Count} DAILY sessions out of {todaySessions.Count} total sessions");

                    // Log all sessions found for debugging
                    foreach (var session in todaySessions)
                    {
                        var sessionTypeInfo = string.IsNullOrEmpty(session.NoteId) ? "daily" : $"note-specific (noteId: {session.NoteId})";
                        context.Logger.LogInformation($"[UnifiedReview] Session found: {session.SessionId} | Type: {sessionTypeInfo} | Status: {session.Status} | Created: {session.StartTime:yyyy-MM-dd HH:mm:ss} | Atoms: {session.AtomProgresses?.Count ?? 0}");
                    }

                    // Return the first active OR paused DAILY session found for today
                    // This ensures we can resume paused daily sessions properly while ignoring note-specific sessions
                    var resumableDailySession = dailySessions.FirstOrDefault(s => s.Status == "active" || s.Status == "paused");
                    if (resumableDailySession != null)
                    {
                        context.Logger.LogInformation($"[UnifiedReview] ✅ FOUND EXISTING RESUMABLE DAILY SESSION: {resumableDailySession.SessionId}");
                        context.Logger.LogInformation($"[UnifiedReview] Session details: Created={resumableDailySession.StartTime:yyyy-MM-dd HH:mm:ss}, Atoms={resumableDailySession.AtomProgresses?.Count ?? 0}, Status={resumableDailySession.Status}");
                        context.Logger.LogInformation($"[UnifiedReview] === REUSING EXISTING DAILY SESSION ===");
                        return resumableDailySession;
                    }
                    else
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Found {dailySessions.Count} daily sessions for today, but none are active or paused");
                        foreach (var inactiveSession in dailySessions)
                        {
                            context.Logger.LogInformation($"[UnifiedReview] Non-resumable daily session: {inactiveSession.SessionId} (Status: {inactiveSession.Status})");
                        }
                    }
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedReview] ❌ NO DAILY SESSIONS FOUND FOR TODAY");
                    context.Logger.LogInformation($"[UnifiedReview] === WILL CREATE NEW DAILY SESSION ===");
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] ❌ ERROR during daily session deduplication check: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Exception details: {ex}");
                context.Logger.LogError($"[UnifiedReview] Stack trace: {ex.StackTrace}");

                // If we can't check for existing daily sessions, allow new session creation
                // This ensures the system remains functional even if the query fails
                context.Logger.LogWarning($"[UnifiedReview] === ALLOWING NEW DAILY SESSION DUE TO QUERY ERROR ===");
                return null;
            }
        }

        /// <summary>
        /// Get the current state of a unified session and the next question to present
        /// </summary>
        public async Task<UnifiedSessionResponse> GetUnifiedSessionStateAsync(
            string sessionId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Getting session state for: {sessionId}");

            try
            {
                var session = await _sessionDataService.LoadUnifiedSessionAsync(sessionId, context);
                if (session == null)
                {
                    context.Logger.LogWarning($"[UnifiedReview] Session not found: {sessionId}");
                    return new UnifiedSessionResponse
                    {
                        Status = "not_found",
                        IsSessionComplete = true,
                        NextAction = "session_complete",
                        Messages = new List<string> { "Session not found" },
                        AllAtoms = new List<UnifiedAtomProgress>(),
                        CurrentAtomIndex = 0,
                        // Default values for missing session
                        SessionType = "daily",
                        NoteId = null
                    };
                }

                // DYNAMIC ATOM LOADING: For note-specific sessions, check for newly added atoms
                if (session.SessionType == "note-specific" && !string.IsNullOrEmpty(session.NoteId))
                {
                    var updatedSession = await MergeNewAtomsIntoSessionAsync(session, context);
                    if (updatedSession != null)
                    {
                        session = updatedSession;
                        context.Logger.LogInformation($"[UnifiedReview] Session {sessionId} updated with new atoms from note {session.NoteId}");
                    }
                }

                // Check if session is complete
                if (session.Status == "completed" || session.CurrentAtomIndex >= session.AtomProgresses.Count)
                {
                    return new UnifiedSessionResponse
                    {
                        SessionId = sessionId,
                        Status = "completed",
                        Metrics = session.Metrics,
                        IsSessionComplete = true,
                        NextAction = "session_complete",
                        Messages = new List<string> { "Session completed" },
                        AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                        CurrentAtomIndex = session.CurrentAtomIndex
                    };
                }

                // Get current atom and question
                // Check if current atom at CurrentAtomIndex is completed and failed
                if (session.CurrentAtomIndex < session.AtomProgresses.Count)
                {
                    var atomAtCurrentIndex = session.AtomProgresses[session.CurrentAtomIndex];

                    // If current atom is completed and failed, move to next atom
                    if (atomAtCurrentIndex.IsCompleted && atomAtCurrentIndex.CompletionStatus == "failed")
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Current atom {atomAtCurrentIndex.AtomId} is completed and failed, moving to next atom");
                        session.CurrentAtomIndex++;

                        // Update session with new index
                        await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                        // Check if session is now complete after moving to next atom
                        if (session.CurrentAtomIndex >= session.AtomProgresses.Count)
                        {
                            return new UnifiedSessionResponse
                            {
                                SessionId = sessionId,
                                Status = "completed",
                                Metrics = session.Metrics,
                                IsSessionComplete = true,
                                NextAction = "session_complete",
                                Messages = new List<string> { "Session completed" },
                                AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                                CurrentAtomIndex = session.CurrentAtomIndex
                            };
                        }
                    }
                }

                var currentAtom = session.AtomProgresses[session.CurrentAtomIndex];

                // No automatic question generation - all questions must be generated via GenerateQuestionHandler
                string nextAction;
                string message;

                if (currentAtom.CurrentQuestion == null)
                {
                    if (currentAtom.CurrentLevel == 1)
                    {
                        // For Level 1, include attempt information in the message
                        var attemptsUsed = GetCurrentAttemptNumber(currentAtom, 1) - 1;
                        var maxAttempts = 3;

                        nextAction = "select_question_type";
                        message = attemptsUsed > 0
                            ? $"Try again! Attempt {attemptsUsed + 1}/{maxAttempts}. Please select a question type for a new question."
                            : $"Please select a question type for Level {currentAtom.CurrentLevel}";
                    }
                    else
                    {
                        nextAction = "generate_question";
                        message = $"Please generate a Level {currentAtom.CurrentLevel} question to continue";
                    }
                }
                else
                {
                    nextAction = "next_question";
                    message = "Question ready for answer";
                }

                return new UnifiedSessionResponse
                {
                    SessionId = sessionId,
                    Status = session.Status,
                    CurrentAtom = currentAtom,
                    CurrentQuestion = currentAtom.CurrentQuestion,
                    Metrics = session.Metrics,
                    IsSessionComplete = false,
                    NextAction = nextAction,
                    Messages = new List<string> { message },
                    // Include complete atom progression data for segmented progress bar
                    AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                    CurrentAtomIndex = session.CurrentAtomIndex,
                    // Include session type and note ID for navigation
                    SessionType = session.SessionType ?? "daily",
                    NoteId = session.NoteId
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting session state: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get the current atom from a session based on CurrentAtomIndex
        /// </summary>
        private UnifiedAtomProgress GetCurrentAtomFromSession(UnifiedReviewSession session, ILambdaContext context)
        {
            if (session.CurrentAtomIndex >= session.AtomProgresses.Count)
            {
                context.Logger.LogWarning($"[UnifiedReview] Current atom index {session.CurrentAtomIndex} is out of range for session {session.SessionId}");
                return null;
            }

            return session.AtomProgresses[session.CurrentAtomIndex];
        }

        /// <summary>
        /// Determine the next action for a session based on current atom state
        /// </summary>
        private string DetermineNextAction(UnifiedReviewSession session, UnifiedAtomProgress currentAtom, ILambdaContext context)
        {
            if (currentAtom == null)
            {
                return "session_complete";
            }

            if (currentAtom.CurrentQuestion == null)
            {
                if (currentAtom.CurrentLevel == 1)
                {
                    return "select_question_type";
                }
                else
                {
                    return "generate_question";
                }
            }
            else
            {
                return "next_question";
            }
        }

        /// <summary>
        /// Merge newly added atoms from a note into an existing note-specific session
        /// Preserves existing progress while adding new atoms for review
        /// </summary>
        private async Task<UnifiedReviewSession> MergeNewAtomsIntoSessionAsync(UnifiedReviewSession session, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedReview] Checking for new atoms in note {session.NoteId} for session {session.SessionId}");

                // Load current atoms from the note
                var currentNoteAtoms = await _sessionDataService.LoadAllAtomsFromNoteAsync(session.UserId, session.NoteId, context);

                if (!currentNoteAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found in note {session.NoteId} during dynamic loading");
                    return null; // Return null to indicate no changes needed
                }

                // Get existing atom IDs from the session
                var existingAtomIds = session.AtomProgresses.Select(ap => ap.AtomId).ToHashSet();

                // Find new atoms that don't exist in the current session
                var newAtoms = currentNoteAtoms.Where(atom => !existingAtomIds.Contains(atom.AtomId)).ToList();

                // Handle removed atoms: Find atoms in session that no longer exist in the note
                var currentNoteAtomIds = currentNoteAtoms.Select(atom => atom.AtomId).ToHashSet();
                var removedAtoms = session.AtomProgresses.Where(ap => !currentNoteAtomIds.Contains(ap.AtomId)).ToList();

                bool hasChanges = false;

                // Remove atoms that no longer exist in the note
                if (removedAtoms.Any())
                {
                    context.Logger.LogInformation($"[UnifiedReview] Found {removedAtoms.Count} atoms to remove from session {session.SessionId}");

                    foreach (var removedAtom in removedAtoms)
                    {
                        session.AtomProgresses.Remove(removedAtom);
                        context.Logger.LogInformation($"[UnifiedReview] Removed atom {removedAtom.AtomId} from session (no longer exists in note)");
                    }

                    // Adjust current atom index if necessary
                    if (session.CurrentAtomIndex >= session.AtomProgresses.Count)
                    {
                        session.CurrentAtomIndex = Math.Max(0, session.AtomProgresses.Count - 1);
                        context.Logger.LogInformation($"[UnifiedReview] Adjusted current atom index to {session.CurrentAtomIndex}");
                    }

                    hasChanges = true;
                }

                if (!newAtoms.Any() && !hasChanges)
                {
                    context.Logger.LogInformation($"[UnifiedReview] No changes needed for note {session.NoteId}");
                    return null; // No changes needed
                }

                // Add new atoms if any were found
                if (newAtoms.Any())
                {
                    context.Logger.LogInformation($"[UnifiedReview] Found {newAtoms.Count} new atoms to add to session {session.SessionId}");

                    // Initialize new atoms for the session
                    var initializedNewAtoms = await InitializeAtomsForSessionAsync(newAtoms, context);

                    // Create UnifiedAtomProgress objects for new atoms
                    var newAtomProgresses = initializedNewAtoms.Select(atom => new UnifiedAtomProgress
                    {
                        AtomId = atom.AtomId,
                        Title = atom.Title,
                        Content = atom.Content,
                        CurrentLevel = atom.CurrentLevel,
                        MaxLevelReached = 0, // UnifiedAtomProgress uses MaxLevelReached instead of MaxLevel
                        CompletionStatus = "not_started", // UnifiedAtomProgress uses CompletionStatus instead of Status
                        Level1Attempts = new List<UnifiedAttempt>(),
                        Level2Attempts = new List<UnifiedAttempt>(),
                        Level3Attempts = new List<UnifiedAttempt>()
                    }).ToList();

                    // Add new atoms to the existing session's atom progresses
                    session.AtomProgresses.AddRange(newAtomProgresses);
                    hasChanges = true;
                }

                // Update session metrics to reflect the current total atom count
                session.Metrics.TotalAtoms = session.AtomProgresses.Count;

                // Update last activity time
                session.LastActivityTime = DateTime.UtcNow;

                // Save the updated session to the database
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                var addedCount = newAtoms?.Count ?? 0;
                var removedCount = removedAtoms?.Count ?? 0;
                context.Logger.LogInformation($"[UnifiedReview] Successfully updated session {session.SessionId}. Added: {addedCount}, Removed: {removedCount}, Total atoms: {session.AtomProgresses.Count}");

                return session;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error merging new atoms into session {session.SessionId}: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Stack trace: {ex.StackTrace}");
                return null; // Return null to continue with original session on error
            }
        }

        // GenerateLevel1QuestionWithTypeAsync method removed - use GenerateAndStoreQuestionAsync instead

        /// <summary>
        /// Generate and store a question for any level in the session with uniqueness support
        /// Calls appropriate Python Lambda function and stores results in both session data and DynamoDB
        /// </summary>
        public async Task<UnifiedSessionResponse> GenerateAndStoreQuestionAsync(
            string sessionId,
            string atomId,
            int level,
            string questionType,
            string difficulty,
            ILambdaContext context,
            string previousQuestion = null,
            bool forceUnique = false,
            string variationSeed = null)
        {
            context.Logger.LogInformation($"[UnifiedReview] Generating and storing Level {level} question for session: {sessionId}, atom: {atomId}");

            try
            {
                // Step 1: Load session
                var session = await _sessionDataService.LoadUnifiedSessionAsync(sessionId, context);
                if (session == null)
                {
                    context.Logger.LogError($"[UnifiedReview] Session not found: {sessionId}");
                    return new UnifiedSessionResponse
                    {
                        Status = "error",
                        IsSessionComplete = true,
                        NextAction = "session_complete",
                        Messages = new List<string> { "Session not found" },
                        AllAtoms = new List<UnifiedAtomProgress>(),
                        CurrentAtomIndex = 0
                    };
                }

                // Step 1.5: Clean up any temporary Level 3 attempts from feedback display
                // This ensures clean state when generating new questions after viewing feedback
                if (session.CurrentAtomIndex < session.AtomProgresses.Count)
                {
                    var currentSessionAtom = session.AtomProgresses[session.CurrentAtomIndex];
                    if (currentSessionAtom.CompletionStatus == "showing_level3_feedback")
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Cleaning up temporary Level 3 attempts during question generation for atom: {currentSessionAtom.AtomId}");
                        currentSessionAtom.Level3Attempts.Clear();
                        currentSessionAtom.CompletionStatus = "not_started"; // Reset to proper initial state
                    }
                }

                // Step 2: Find the atom in the session
                var currentAtom = session.AtomProgresses.FirstOrDefault(a => a.AtomId == atomId);
                if (currentAtom == null)
                {
                    context.Logger.LogError($"[UnifiedReview] Atom not found in session: {atomId}");
                    return new UnifiedSessionResponse
                    {
                        Status = "error",
                        IsSessionComplete = false,
                        NextAction = "session_error",
                        Messages = new List<string> { "Atom not found in session" }
                    };
                }

                // Step 3: Validate level matches current atom level
                if (currentAtom.CurrentLevel != level)
                {
                    context.Logger.LogWarning($"[UnifiedReview] Level mismatch. Atom level: {currentAtom.CurrentLevel}, Requested level: {level}");
                }

                // Step 4: Implement Level 1 retry logic with question regeneration
                var shouldGenerateNewQuestion = await ShouldGenerateNewQuestionForLevel1Retry(
                    sessionId, atomId, level, questionType, currentAtom, context);

                if (!shouldGenerateNewQuestion.ShouldGenerate)
                {
                    // Return existing question (only for first attempt with no type specified)
                    context.Logger.LogInformation($"[UnifiedReview] {shouldGenerateNewQuestion.Reason}");

                    var existingUnifiedQuestion = ConvertToUnifiedQuestionData(shouldGenerateNewQuestion.ExistingQuestion, currentAtom.Content);
                    currentAtom.CurrentQuestion = existingUnifiedQuestion;

                    return new UnifiedSessionResponse
                    {
                        SessionId = sessionId,
                        Status = "active",
                        CurrentAtom = currentAtom,
                        CurrentQuestion = existingUnifiedQuestion,
                        Metrics = session.Metrics,
                        IsSessionComplete = false,
                        NextAction = "next_question",
                        Messages = new List<string> { "Question already exists" }
                    };
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedReview] {shouldGenerateNewQuestion.Reason}");
                    // Continue to generate new question
                }

                // Step 4.5: Handle Level 3 difficulty swap count tracking
                if (level == 3 && currentAtom.CurrentQuestion != null)
                {
                    // Check if this is a difficulty change (swap)
                    var currentDifficulty = currentAtom.CurrentQuestion.Metadata?.ContainsKey("difficultyLevel") == true
                        ? currentAtom.CurrentQuestion.Metadata["difficultyLevel"]?.ToString()
                        : currentAtom.CurrentQuestion.Metadata?.ContainsKey("selectedDifficulty") == true
                            ? currentAtom.CurrentQuestion.Metadata["selectedDifficulty"]?.ToString()
                            : "medium";

                    var newDifficulty = difficulty ?? "medium";

                    if (!string.Equals(currentDifficulty, newDifficulty, StringComparison.OrdinalIgnoreCase))
                    {
                        // This is a difficulty swap - increment the swap count
                        currentAtom.QuestionSwapCount++;
                        context.Logger.LogInformation($"[UnifiedReview] Level 3 difficulty swap detected: {currentDifficulty} → {newDifficulty}. Swap count: {currentAtom.QuestionSwapCount}");

                        // Check if swap limit exceeded (3 swaps max)
                        if (currentAtom.QuestionSwapCount > 3)
                        {
                            context.Logger.LogWarning($"[UnifiedReview] Level 3 swap limit exceeded for atom {atomId}. Count: {currentAtom.QuestionSwapCount}");
                            return new UnifiedSessionResponse
                            {
                                Status = "error",
                                IsSessionComplete = false,
                                NextAction = "swap_limit_exceeded",
                                Messages = new List<string> { "Maximum question swaps (3) reached for this atom." }
                            };
                        }
                    }
                }

                // Step 5: Call appropriate Python Lambda function based on level
                PythonLambdaQuestionResponse pythonResponse;
                string actualQuestionType = questionType;

                switch (level)
                {
                    case 1:
                        // Level 1: Use UnifiedQuestionGenerationService
                        actualQuestionType = !string.IsNullOrEmpty(questionType) ? questionType : "multiple_choice";

                        context.Logger.LogInformation($"[UnifiedReview] Generating Level 1 question using UnifiedQuestionGenerationService");

                        var level1Question = await _questionGenerationService.GenerateLevel1QuestionAsync(
                            atomId,
                            currentAtom.Content,
                            GetLastQuestionType(currentAtom, level),
                            new List<string> { actualQuestionType },
                            new List<string>(), // No disabled types
                            context);

                        // Convert to PythonLambdaQuestionResponse format for consistency
                        pythonResponse = new PythonLambdaQuestionResponse
                        {
                            Success = true,
                            QuestionId = level1Question.QuestionId,
                            QuestionType = level1Question.QuestionType,
                            QuestionText = level1Question.Question,
                            CorrectAnswer = level1Question.CorrectAnswer ?? "",
                            QuestionData = new
                            {
                                atomId = atomId,
                                level = 1,
                                options = level1Question.Options,
                                pairs = level1Question.Pairs?.Select(p => new { term = p.Term, description = p.Description }).Cast<object>().ToList() ?? new List<object>(),
                                front = level1Question.Front,
                                back = level1Question.Back,
                                metadata = level1Question.Metadata,
                                generatedAt = level1Question.GeneratedAt
                            },
                            ErrorMessage = null
                        };
                        break;

                    case 2:
                        // Level 2: Use static generation (hardcoded rephrase question)
                        actualQuestionType = "expression";

                        // Generate Level 2 question using static method instead of Python Lambda
                        var level2Question = await _questionGenerationService.GenerateLevel2QuestionAsync(
                            atomId, currentAtom.Content, GetLastQuestionType(currentAtom, level), context);

                        // Convert to PythonLambdaQuestionResponse format for consistency
                        // Only set properties that exist in PythonLambdaQuestionResponse
                        pythonResponse = new PythonLambdaQuestionResponse
                        {
                            Success = true,
                            QuestionId = level2Question.QuestionId,
                            QuestionType = level2Question.QuestionType,
                            QuestionText = level2Question.Question,
                            CorrectAnswer = "", // Level 2 doesn't have a single correct answer
                            QuestionData = new
                            {
                                atomId = atomId,
                                level = 2,
                                noteParagraph = level2Question.NoteParagraph,
                                keyConcepts = level2Question.KeyConcepts,
                                metadata = level2Question.Metadata,
                                generatedAt = level2Question.GeneratedAt
                            },
                            ErrorMessage = null
                        };
                        break;

                    case 3:
                        // Level 3: Application questions with RAG context
                        // Primary: RAG context + atom content, Fallback: atom content only

                        context.Logger.LogInformation($"[UnifiedReview] Generating Level 3 question using UnifiedQuestionGenerationService");
                        context.Logger.LogInformation($"[UnifiedReview] Atom content length: {currentAtom.Content?.Length ?? 0}");

                        var level3Question = await _questionGenerationService.GenerateLevel3QuestionAsync(
                            atomId,
                            currentAtom.Content, // Pass atom content as-is - Python Lambda will handle RAG+atom vs atom-only logic
                            currentAtom.NoteId,
                            "application", // Only one type: application
                            difficulty ?? "medium", // Use provided difficulty or default to medium
                            true, // includeRealWorld
                            context,
                            previousQuestion, // Pass previous question for uniqueness
                            forceUnique, // Force unique generation
                            variationSeed); // Custom variation seed

                        // Convert to PythonLambdaQuestionResponse format for consistency
                        pythonResponse = new PythonLambdaQuestionResponse
                        {
                            Success = true,
                            QuestionId = level3Question.QuestionId,
                            QuestionType = level3Question.QuestionType,
                            QuestionText = level3Question.Question,
                            CorrectAnswer = "", // Level 3 doesn't have a single correct answer
                            QuestionData = new
                            {
                                atomId = atomId,
                                level = 3,
                                scenario = level3Question.Scenario,
                                metadata = level3Question.Metadata,
                                generatedAt = level3Question.GeneratedAt
                            },
                            ErrorMessage = null
                        };
                        break;

                    default:
                        throw new ArgumentException($"Unsupported level: {level}");
                }

                // Step 6: Check if Python Lambda call was successful
                if (!pythonResponse.Success)
                {
                    context.Logger.LogError($"[UnifiedReview] Python Lambda call failed: {pythonResponse.ErrorMessage}");
                    return new UnifiedSessionResponse
                    {
                        Status = "error",
                        IsSessionComplete = false,
                        NextAction = "session_error",
                        Messages = new List<string> { $"Failed to generate Level {level} question: {pythonResponse.ErrorMessage}" }
                    };
                }

                // Step 7: Create UnifiedQuestionData from Python response
                var unifiedQuestion = new UnifiedQuestionData
                {
                    QuestionId = pythonResponse.QuestionId,
                    AtomId = atomId,
                    Level = level,
                    QuestionType = actualQuestionType,
                    Question = pythonResponse.QuestionText,
                    CorrectAnswer = pythonResponse.CorrectAnswer,
                    AtomContent = currentAtom.Content, // Add atom content for Level 2 evaluation
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        { "source", $"Level{level}QuestionGenerationFunction" },
                        { "pythonLambdaResponse", pythonResponse.QuestionData }
                    }
                };

                // Extract Level 2 specific data from Python response (key_concepts only, no note_paragraph)
                if (level == 2 && pythonResponse.QuestionData is JsonElement jsonElement &&
                    jsonElement.ValueKind == JsonValueKind.Object)
                {
                    try
                    {
                        if (jsonElement.TryGetProperty("key_concepts", out var keyConceptsElement) &&
                            keyConceptsElement.ValueKind == JsonValueKind.Array)
                        {
                            unifiedQuestion.KeyConcepts = keyConceptsElement.EnumerateArray()
                                .Where(x => x.ValueKind == JsonValueKind.String)
                                .Select(x => x.GetString())
                                .Where(x => !string.IsNullOrEmpty(x))
                                .ToList();
                        }

                        context.Logger.LogInformation($"[UnifiedReview] Extracted Level 2 data - KeyConcepts: {unifiedQuestion.KeyConcepts?.Count ?? 0}, AtomContent: {unifiedQuestion.AtomContent?.Length ?? 0} chars");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogWarning($"[UnifiedReview] Error extracting Level 2 data from Python response: {ex.Message}");
                    }
                }

                // Extract Level 3 specific data from Python response (including note_paragraph, context, and hints)
                context.Logger.LogInformation($"[UnifiedReview] DEBUG: Level = {level}, pythonResponse.QuestionData type = {pythonResponse.QuestionData?.GetType().Name}");

                // Convert anonymous type to JsonElement for processing
                JsonElement jsonElement3;
                if (level == 3 && pythonResponse.QuestionData != null)
                {
                    try
                    {
                        // Serialize the anonymous type to JSON string, then deserialize to JsonElement
                        var jsonString = System.Text.Json.JsonSerializer.Serialize(pythonResponse.QuestionData);
                        context.Logger.LogInformation($"[UnifiedReview] DEBUG: Serialized QuestionData JSON: {jsonString}");
                        jsonElement3 = System.Text.Json.JsonSerializer.Deserialize<JsonElement>(jsonString);
                        context.Logger.LogInformation($"[UnifiedReview] DEBUG: Successfully converted to JsonElement, ValueKind = {jsonElement3.ValueKind}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogError($"[UnifiedReview] ERROR: Failed to convert QuestionData to JsonElement: {ex.Message}");
                        jsonElement3 = default;
                    }
                }
                else
                {
                    jsonElement3 = default;
                }

                if (level == 3 && jsonElement3.ValueKind == JsonValueKind.Object)
                {
                    try
                    {
                        // Debug log the full JSON structure
                        context.Logger.LogInformation($"[UnifiedReview] DEBUG: pythonResponse.QuestionData JSON: {jsonElement3.GetRawText()}");

                        // Extract note_paragraph
                        if (jsonElement3.TryGetProperty("note_paragraph", out var noteParagraphElement))
                        {
                            unifiedQuestion.NoteParagraph = noteParagraphElement.GetString();
                        }

                        // Extract scenario as Scenario (Python Lambda returns scenario from CONTEXT)
                        if (jsonElement3.TryGetProperty("scenario", out var scenarioElement))
                        {
                            unifiedQuestion.Scenario = scenarioElement.GetString();
                            context.Logger.LogInformation($"[UnifiedReview] Extracted Level 3 scenario as Scenario: '{unifiedQuestion.Scenario}'");
                        }
                        // Also try CONTEXT for backward compatibility
                        else if (jsonElement3.TryGetProperty("CONTEXT", out var contextElement))
                        {
                            unifiedQuestion.Scenario = contextElement.GetString();
                            context.Logger.LogInformation($"[UnifiedReview] Extracted Level 3 CONTEXT as Scenario: '{unifiedQuestion.Scenario}'");
                        }
                        // Also try lowercase context for backward compatibility
                        else if (jsonElement3.TryGetProperty("context", out var contextElementLower))
                        {
                            unifiedQuestion.Scenario = contextElementLower.GetString();
                            context.Logger.LogInformation($"[UnifiedReview] Extracted Level 3 context as Scenario: '{unifiedQuestion.Scenario}'");
                        }

                        // Extract hints from Python response - check multiple paths
                        JsonElement hintsElement;
                        bool hintsFound = false;

                        // First try hints (lowercase - Python Lambda returns this)
                        if (jsonElement3.TryGetProperty("hints", out hintsElement) && hintsElement.ValueKind == JsonValueKind.Array)
                        {
                            hintsFound = true;
                            context.Logger.LogInformation($"[UnifiedReview] DEBUG: Found hints in direct path");
                        }
                        // Then try HINTS (uppercase for backward compatibility)
                        else if (jsonElement3.TryGetProperty("HINTS", out hintsElement) && hintsElement.ValueKind == JsonValueKind.Array)
                        {
                            hintsFound = true;
                            context.Logger.LogInformation($"[UnifiedReview] DEBUG: Found HINTS in direct path");
                        }
                        // Then try nested path: pythonResponse.QuestionData.pythonLambdaResponse.hints
                        else if (jsonElement3.TryGetProperty("pythonLambdaResponse", out var pythonLambdaElement))
                        {
                            context.Logger.LogInformation($"[UnifiedReview] DEBUG: Found pythonLambdaResponse, checking for hints...");
                            if (pythonLambdaElement.TryGetProperty("hints", out hintsElement) && hintsElement.ValueKind == JsonValueKind.Array)
                            {
                                hintsFound = true;
                                context.Logger.LogInformation($"[UnifiedReview] DEBUG: Found hints in nested pythonLambdaResponse path");
                            }
                            else
                            {
                                context.Logger.LogInformation($"[UnifiedReview] DEBUG: hints not found in pythonLambdaResponse or not array");
                            }
                        }
                        // Try metadata path: pythonResponse.QuestionData.metadata.pythonLambdaResponse.hints
                        else if (jsonElement3.TryGetProperty("metadata", out var metadataElement) &&
                                 metadataElement.TryGetProperty("pythonLambdaResponse", out var metadataPythonLambdaElement))
                        {
                            context.Logger.LogInformation($"[UnifiedReview] DEBUG: Found metadata.pythonLambdaResponse, checking for hints...");
                            if (metadataPythonLambdaElement.TryGetProperty("hints", out hintsElement) && hintsElement.ValueKind == JsonValueKind.Array)
                            {
                                hintsFound = true;
                                context.Logger.LogInformation($"[UnifiedReview] DEBUG: Found hints in metadata.pythonLambdaResponse path");
                            }
                            else
                            {
                                context.Logger.LogInformation($"[UnifiedReview] DEBUG: hints not found in metadata.pythonLambdaResponse or not array");
                            }
                        }
                        else
                        {
                            context.Logger.LogInformation($"[UnifiedReview] DEBUG: pythonLambdaResponse not found in any path");
                        }

                        if (hintsFound)
                        {
                            unifiedQuestion.Hints = hintsElement.EnumerateArray()
                                .Where(x => x.ValueKind == JsonValueKind.String)
                                .Select(x => x.GetString())
                                .Where(x => !string.IsNullOrEmpty(x))
                                .ToList();
                            context.Logger.LogInformation($"[UnifiedReview] Extracted Level 3 hints: {unifiedQuestion.Hints.Count} hints");
                        }
                        else
                        {
                            context.Logger.LogInformation($"[UnifiedReview] DEBUG: hints property not found in any path");
                        }

                        context.Logger.LogInformation($"[UnifiedReview] Extracted Level 3 data - NoteParagraph: {unifiedQuestion.NoteParagraph?.Length ?? 0} chars, Context: {unifiedQuestion.Scenario?.Length ?? 0} chars, Hints: {unifiedQuestion.Hints?.Count ?? 0}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogWarning($"[UnifiedReview] Error extracting Level 3 data from Python response: {ex.Message}");
                    }
                }

                // Enhanced logging for duplication debugging
                context.Logger.LogInformation($"[UnifiedReview] Generated question details - ID: {unifiedQuestion.QuestionId}, Type: {actualQuestionType}, Text: {pythonResponse.QuestionText?.Substring(0, Math.Min(50, pythonResponse.QuestionText?.Length ?? 0))}...");

                // Parse additional fields based on level
                if (level == 1 && pythonResponse.QuestionData != null)
                {
                    // Convert the anonymous type to JSON string first, then parse as JsonElement
                    var questionDataJson = JsonHelper.Serialize(pythonResponse.QuestionData);
                    var questionElement = JsonHelper.Deserialize<JsonElement>(questionDataJson);

                    if (questionElement.TryGetProperty("options", out var optionsElement))
                    {
                        unifiedQuestion.Options = JsonHelper.Deserialize<List<string>>(optionsElement.GetRawText());
                    }
                    if (questionElement.TryGetProperty("hint", out var hintElement))
                    {
                        unifiedQuestion.Hints = new List<string> { hintElement.GetString() };
                    }
                    if (questionElement.TryGetProperty("pairs", out var pairsElement))
                    {
                        try
                        {
                            var pairsData = JsonHelper.Deserialize<List<Dictionary<string, string>>>(pairsElement.GetRawText());
                            unifiedQuestion.Pairs = pairsData?.Select(p => new QuestionPair
                            {
                                Term = p.GetValueOrDefault("term", ""),
                                Description = p.GetValueOrDefault("description", "")
                            }).ToList() ?? new List<QuestionPair>();

                            context.Logger.LogInformation($"[UnifiedReview] Parsed {unifiedQuestion.Pairs.Count} pairs for matching question");
                        }
                        catch (Exception ex)
                        {
                            context.Logger.LogWarning($"[UnifiedReview] Error parsing pairs: {ex.Message}");
                            unifiedQuestion.Pairs = new List<QuestionPair>();
                        }
                    }
                    if (questionElement.TryGetProperty("front", out var frontElement))
                    {
                        unifiedQuestion.Front = frontElement.GetString();
                    }
                    if (questionElement.TryGetProperty("back", out var backElement))
                    {
                        unifiedQuestion.Back = backElement.GetString();
                    }
                }

                // Step 8: Store question in DynamoDB with enhanced metadata for multiple question support
                var currentAttemptNumber = GetCurrentAttemptNumber(currentAtom, level);
                var isRetryAttempt = level == 1 && currentAttemptNumber >= 2;

                // Determine generation reason for enhanced tracking
                string generationReason = "initial";
                if (level == 1 && isRetryAttempt)
                {
                    generationReason = currentAtom.Level1Attempts.Any() ? "retry" : "question_type_change";
                }
                else if (level == 3 && !string.IsNullOrEmpty(difficulty) && difficulty != "medium")
                {
                    generationReason = "difficulty_swap";
                }

                // Store using enhanced question storage service (supports multiple questions per level)
                context.Logger.LogInformation($"[UnifiedReview] Storing Level {level} question using enhanced storage - QuestionId: {unifiedQuestion.QuestionId}, Reason: {generationReason}");

                try
                {
                    var storedQuestionId = await _enhancedQuestionStorage.StoreQuestionAsync(
                        sessionId,
                        atomId,
                        level,
                        unifiedQuestion,
                        generationReason,
                        context);

                    context.Logger.LogInformation($"[UnifiedReview] Successfully stored Level {level} question with enhanced metadata - QuestionId: {storedQuestionId}");
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[UnifiedReview] Failed to store question using enhanced storage: {ex.Message}");
                    return new UnifiedSessionResponse
                    {
                        Status = "error",
                        IsSessionComplete = false,
                        NextAction = "session_error",
                        Messages = new List<string> { "Failed to store question with enhanced metadata" }
                    };
                }

                // Log the question generation result with retry context
                if (isRetryAttempt)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Generated new Level 1 question for retry attempt {currentAttemptNumber} - Type: {actualQuestionType}");
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedReview] Generated Level {level} question - Type: {actualQuestionType}");
                }

                // Step 9: Store question in session data
                var previousQuestionId = currentAtom.CurrentQuestion?.QuestionId;

                // Simple logging for Level 3 questions
                if (level == 3)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Storing Level 3 question: {unifiedQuestion.Scenario?.Substring(0, Math.Min(100, unifiedQuestion.Scenario?.Length ?? 0))}...");
                }

                currentAtom.CurrentQuestion = unifiedQuestion;

                // Log question replacement for duplication debugging
                if (!string.IsNullOrEmpty(previousQuestionId) && previousQuestionId != unifiedQuestion.QuestionId)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Question replaced - Previous: {previousQuestionId}, New: {unifiedQuestion.QuestionId}");
                }
                else if (!string.IsNullOrEmpty(previousQuestionId) && previousQuestionId == unifiedQuestion.QuestionId)
                {
                    context.Logger.LogWarning($"[UnifiedReview] POTENTIAL DUPLICATION - Same question ID returned: {unifiedQuestion.QuestionId}");
                }

                // Step 10: Update session
                session.LastActivityTime = DateTime.UtcNow;
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                // Create success message with retry context
                var successMessage = isRetryAttempt
                    ? $"New {actualQuestionType} question generated for retry attempt {currentAttemptNumber}"
                    : $"Generated {actualQuestionType} question";

                context.Logger.LogInformation($"[UnifiedReview] Successfully generated and stored Level {level} {actualQuestionType} question for atom {atomId} (attempt {currentAttemptNumber})");

                return new UnifiedSessionResponse
                {
                    SessionId = sessionId,
                    Status = "active",
                    CurrentAtom = currentAtom,
                    CurrentQuestion = unifiedQuestion,
                    Metrics = session.Metrics,
                    IsSessionComplete = false,
                    NextAction = "next_question",
                    Messages = new List<string> { successMessage }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error generating and storing question: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Stack trace: {ex.StackTrace}");
                return new UnifiedSessionResponse
                {
                    Status = "error",
                    IsSessionComplete = false,
                    NextAction = "session_error",
                    Messages = new List<string> { "Error generating question" }
                };
            }
        }

        /// <summary>
        /// Convert DynamoDB question to UnifiedQuestionData
        /// </summary>
        private UnifiedQuestionData ConvertToUnifiedQuestionData(UnifiedSessionQuestion dbQuestion, string atomContent = null)
        {
            var unifiedQuestion = new UnifiedQuestionData
            {
                QuestionId = dbQuestion.QuestionId,
                AtomId = dbQuestion.AtomId,
                Level = dbQuestion.Level,
                QuestionType = dbQuestion.QuestionType,
                Question = dbQuestion.QuestionContent,
                CorrectAnswer = dbQuestion.CorrectAnswer,
                AtomContent = atomContent, // Add atom content for Level 2 evaluation
                GeneratedAt = dbQuestion.GeneratedAt,
                Metadata = new Dictionary<string, object>
                {
                    { "source", dbQuestion.GeneratedBy },
                    { "storedInDynamoDB", true }
                }
            };

            // Parse additional question data if available
            if (!string.IsNullOrEmpty(dbQuestion.QuestionData))
            {
                try
                {
                    var questionElement = JsonHelper.Deserialize<JsonElement>(dbQuestion.QuestionData);

                    // Check if this is a complete UnifiedQuestionData object (for all levels now)
                    if (questionElement.TryGetProperty("questionId", out var _) ||
                        questionElement.TryGetProperty("evaluationCriteria", out var _) ||
                        questionElement.TryGetProperty("pairs", out var _))
                    {
                        // This is a complete UnifiedQuestionData object, deserialize it directly
                        var storedQuestion = JsonHelper.Deserialize<UnifiedQuestionData>(dbQuestion.QuestionData);
                        if (storedQuestion != null)
                        {
                            // Use the stored question data but preserve the basic fields from DB
                            storedQuestion.QuestionId = dbQuestion.QuestionId;
                            storedQuestion.AtomId = dbQuestion.AtomId;
                            storedQuestion.Level = dbQuestion.Level;
                            storedQuestion.QuestionType = dbQuestion.QuestionType;
                            storedQuestion.Question = dbQuestion.QuestionContent;
                            storedQuestion.CorrectAnswer = dbQuestion.CorrectAnswer;
                            storedQuestion.GeneratedAt = dbQuestion.GeneratedAt;
                            storedQuestion.AtomContent = atomContent; // Add atom content for evaluation

                            Console.WriteLine($"[ConvertToUnifiedQuestionData] Level {dbQuestion.Level} question restored from complete object with {storedQuestion.Pairs?.Count ?? 0} pairs, {storedQuestion.EvaluationCriteria?.Count ?? 0} evaluation criteria");
                            return storedQuestion;
                        }
                    }

                    // Parse level-specific fields
                    if (dbQuestion.Level == 1)
                    {
                        if (questionElement.TryGetProperty("options", out var optionsElement))
                        {
                            unifiedQuestion.Options = JsonHelper.Deserialize<List<string>>(optionsElement.GetRawText());
                        }
                        if (questionElement.TryGetProperty("hint", out var hintElement))
                        {
                            unifiedQuestion.Hints = new List<string> { hintElement.GetString() };
                        }
                    }
                    else if (dbQuestion.Level == 3)
                    {
                        // Parse Level 3 specific fields
                        if (questionElement.TryGetProperty("scenario", out var scenarioElement))
                        {
                            unifiedQuestion.Scenario = scenarioElement.GetString();
                        }
                        // Simplified Level 3 - only keep essential properties

                        // Level 3 questions use simplified evaluation - no criteria parsing needed
                    }

                    unifiedQuestion.Metadata["originalQuestionData"] = questionElement;

                    // Simple logging for Level 3 question restoration
                    if (dbQuestion.Level == 3)
                    {
                        Console.WriteLine($"[ConvertToUnifiedQuestionData] Level 3 question restored: {unifiedQuestion.Scenario?.Substring(0, Math.Min(50, unifiedQuestion.Scenario?.Length ?? 0))}...");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ConvertToUnifiedQuestionData] Error parsing question data: {ex.Message}");
                    // If parsing fails, just use the basic question data
                }
            }
            else if (dbQuestion.Level == 3)
            {
                Console.WriteLine($"[ConvertToUnifiedQuestionData] WARNING: No QuestionData found for Level 3 question {dbQuestion.QuestionId}");
            }

            return unifiedQuestion;
        }

        /// <summary>
        /// Submit an answer for the current question and handle progression logic
        /// Embeds all level-specific evaluation and progression logic
        /// </summary>
        public async Task<UnifiedSessionResponse> SubmitUnifiedAnswerAsync(
            SubmitUnifiedAnswerRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Submitting answer for session: {request.SessionId}, atom: {request.AtomId}, level: {request.Level}");

            try
            {
                // Step 1: Load session
                var session = await _sessionDataService.LoadUnifiedSessionAsync(request.SessionId, context);
                if (session == null)
                {
                    throw new InvalidOperationException($"Session not found: {request.SessionId}");
                }

                // Step 2: Find current atom
                var currentAtom = session.AtomProgresses[session.CurrentAtomIndex];
                if (currentAtom.AtomId != request.AtomId)
                {
                    throw new InvalidOperationException($"Atom mismatch. Expected: {currentAtom.AtomId}, Got: {request.AtomId}");
                }

                // Step 2.5: Validate current question exists (check session data first, then DynamoDB)
                if (currentAtom.CurrentQuestion == null)
                {
                    context.Logger.LogInformation($"[UnifiedReview] No current question in session data, checking DynamoDB for atom {request.AtomId}");

                    // Try to retrieve question from DynamoDB
                    var questionResult = await _questionService.GetQuestionAsync(request.SessionId, request.AtomId, request.Level, context);
                    if (!questionResult.Found)
                    {
                        context.Logger.LogError($"[UnifiedReview] No question found in DynamoDB for atom {request.AtomId} in session {request.SessionId}. Question must be generated before submitting answer.");
                        throw new InvalidOperationException($"No question found for atom {request.AtomId}. Please generate a question first before submitting an answer.");
                    }

                    // Convert DynamoDB question to session data
                    currentAtom.CurrentQuestion = ConvertToUnifiedQuestionData(questionResult.Question, currentAtom.Content);
                    context.Logger.LogInformation($"[UnifiedReview] Retrieved question from DynamoDB for atom {request.AtomId}");
                }

                // Step 2.6: Validate level matches
                if (currentAtom.CurrentQuestion.Level != request.Level)
                {
                    context.Logger.LogError($"[UnifiedReview] Level mismatch. Question level: {currentAtom.CurrentQuestion.Level}, Request level: {request.Level}");
                    throw new InvalidOperationException($"Level mismatch. Expected level {currentAtom.CurrentQuestion.Level}, got {request.Level}");
                }

                // Step 3: Evaluate the answer
                var evaluation = await EvaluateUnifiedAnswerAsync(
                    currentAtom.CurrentQuestion,
                    request.UserAnswer,
                    GetCurrentAttemptNumber(currentAtom, request.Level),
                    context);

                // Step 4: Create and save attempt record
                var attempt = new UnifiedAttempt
                {
                    AttemptId = Guid.NewGuid().ToString(),
                    QuestionId = currentAtom.CurrentQuestion?.QuestionId, // Link to specific question
                    AtomId = request.AtomId, // Add AtomId for statistics
                    UserId = request.UserId, // Add UserId for statistics
                    AttemptNumber = GetCurrentAttemptNumber(currentAtom, request.Level),
                    Level = request.Level,
                    Timestamp = DateTime.UtcNow,
                    QuestionType = currentAtom.CurrentQuestion.QuestionType,
                    UserAnswer = request.UserAnswer,
                    IsCorrect = evaluation.IsCorrect,
                    Score = evaluation.Score,
                    ResponseTimeMs = request.ResponseTimeMs,
                    EvaluationResult = evaluation
                };

                // Add attempt to appropriate level list
                switch (request.Level)
                {
                    case 1:
                        currentAtom.Level1Attempts.Add(attempt);
                        break;
                    case 2:
                        currentAtom.Level2Attempts.Add(attempt);
                        break;
                    case 3:
                        currentAtom.Level3Attempts.Add(attempt);
                        break;
                }

                // Step 5: Save attempt to database
                await _sessionDataService.SaveAtomAttemptAsync(request.SessionId, currentAtom.AtomId, attempt, context);

                // Step 5.1: Mark question as used in enhanced question storage
                if (!string.IsNullOrEmpty(attempt.QuestionId))
                {
                    try
                    {
                        await _enhancedQuestionStorage.MarkQuestionAsUsedAsync(attempt.QuestionId, attempt.AttemptId, context);
                        context.Logger.LogInformation($"[UnifiedReview] Marked question {attempt.QuestionId} as used by attempt {attempt.AttemptId}");
                    }
                    catch (Exception ex)
                    {
                        context.Logger.LogWarning($"[UnifiedReview] Failed to mark question as used (non-critical): {ex.Message}");
                        // Don't fail the entire operation for this
                    }
                }

                // Step 5.5: Store answer in DynamoDB question table
                var storeAnswerRequest = new StoreQuestionAnswerRequest
                {
                    SessionId = request.SessionId,
                    AtomId = request.AtomId,
                    Level = request.Level,
                    UserAnswer = request.UserAnswer,
                    WasCorrect = evaluation.IsCorrect,
                    Score = evaluation.Score,
                    ResponseTimeMs = request.ResponseTimeMs
                };

                var answerStored = await _questionService.StoreAnswerAsync(storeAnswerRequest, context);
                if (!answerStored)
                {
                    context.Logger.LogWarning($"[UnifiedReview] Failed to store answer in DynamoDB for atom {request.AtomId}");
                    // Don't fail the entire operation, just log the warning
                }

                // Step 6: Determine progression action
                var progressionAction = await DetermineProgressionActionAsync(currentAtom, evaluation, context);

                // Step 7: Handle progression logic
                var response = await HandleProgressionLogicAsync(session, currentAtom, evaluation, progressionAction, context);

                // Step 8: Update session metrics
                UpdateSessionMetrics(session, attempt, evaluation);

                // Step 9: Save updated session
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                context.Logger.LogInformation($"[UnifiedReview] Answer processed. Action: {progressionAction}, Score: {evaluation.Score}");

                return response;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error submitting answer: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Handle progression logic after evaluation - core of the unified system
        /// Implements Level 1→2→3 progression flow with attempt limits
        /// </summary>
        private async Task<UnifiedSessionResponse> HandleProgressionLogicAsync(
            UnifiedReviewSession session,
            UnifiedAtomProgress currentAtom,
            UnifiedEvaluationResult evaluation,
            string progressionAction,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Handling progression: {progressionAction} for atom {currentAtom.AtomId} at level {currentAtom.CurrentLevel}");

            switch (progressionAction)
            {
                case "progress_to_next_level":
                    return await ProgressToNextLevelAsync(session, currentAtom, evaluation, context);

                case "retry_current_level":
                    return await RetryCurrentLevelAsync(session, currentAtom, evaluation, context);

                case "complete_atom":
                    return await CompleteAtomAsync(session, currentAtom, evaluation, context);

                case "fail_atom":
                    return await FailAtomAsync(session, currentAtom, evaluation, context);

                case "next_atom":
                    return await MoveToNextAtomAsync(session, context);

                case "show_feedback":
                    return await ShowFeedbackAsync(session, currentAtom, evaluation, context);

                default:
                    throw new InvalidOperationException($"Unknown progression action: {progressionAction}");
            }
        }

        /// <summary>
        /// Progress atom to next level (1→2 or 2→3)
        /// </summary>
        private async Task<UnifiedSessionResponse> ProgressToNextLevelAsync(
            UnifiedReviewSession session,
            UnifiedAtomProgress currentAtom,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context)
        {
            // Mark current level as passed
            switch (currentAtom.CurrentLevel)
            {
                case 1:
                    currentAtom.Level1Passed = true;
                    currentAtom.CurrentLevel = 2;
                    break;
                case 2:
                    currentAtom.Level2Passed = true;
                    currentAtom.CurrentLevel = 3;
                    break;
                case 3:
                    currentAtom.Level3Passed = true;
                    return await MoveToNextAtomAsync(session, context);
            }

            currentAtom.MaxLevelReached = Math.Max(currentAtom.MaxLevelReached, currentAtom.CurrentLevel - 1);

            // No automatic question generation - user must generate question for next level
            currentAtom.CurrentQuestion = null;

            context.Logger.LogInformation($"[UnifiedReview] Progressed atom {currentAtom.AtomId} to level {currentAtom.CurrentLevel}");

            string nextAction = currentAtom.CurrentLevel == 1 ? "select_question_type" : "generate_question";
            string message = currentAtom.CurrentLevel == 1
                ? $"Great! Moving to Level {currentAtom.CurrentLevel}. Please select a question type to continue."
                : $"Great! Moving to Level {currentAtom.CurrentLevel}. Please generate a question to continue.";

            return new UnifiedSessionResponse
            {
                SessionId = session.SessionId,
                Status = "active",
                CurrentAtom = currentAtom,
                CurrentQuestion = null,
                Metrics = session.Metrics,
                IsSessionComplete = false,
                NextAction = nextAction,
                Messages = new List<string> { message },
                // Include complete atom progression data for segmented progress bar
                AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                CurrentAtomIndex = session.CurrentAtomIndex,
                // Include session type and note ID for navigation
                SessionType = session.SessionType ?? "daily",
                NoteId = session.NoteId
            };
        }

        /// <summary>
        /// Retry current level (only for Level 1 with attempt limits)
        /// </summary>
        private async Task<UnifiedSessionResponse> RetryCurrentLevelAsync(
            UnifiedReviewSession session,
            UnifiedAtomProgress currentAtom,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context)
        {
            // No automatic question generation for retry - user must generate new question
            currentAtom.CurrentQuestion = null;

            var attemptsUsed = GetCurrentAttemptNumber(currentAtom, currentAtom.CurrentLevel) - 1;
            var maxAttempts = currentAtom.CurrentLevel == 1 ? 3 : 1;

            context.Logger.LogInformation($"[UnifiedReview] Retrying level {currentAtom.CurrentLevel} for atom {currentAtom.AtomId} (attempt {attemptsUsed}/{maxAttempts})");

            string nextAction = currentAtom.CurrentLevel == 1 ? "select_question_type" : "generate_question";
            string message = currentAtom.CurrentLevel == 1
                ? $"Try again! Attempt {attemptsUsed}/{maxAttempts}. Please select a question type for a new question."
                : $"Try again! Attempt {attemptsUsed}/{maxAttempts}. Please generate a new question.";

            return new UnifiedSessionResponse
            {
                SessionId = session.SessionId,
                Status = "active",
                CurrentAtom = currentAtom,
                CurrentQuestion = null,
                Metrics = session.Metrics,
                IsSessionComplete = false,
                NextAction = nextAction,
                Messages = new List<string> { message },
                // Include complete atom progression data for segmented progress bar
                AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                CurrentAtomIndex = session.CurrentAtomIndex,
                // Include session type and note ID for navigation
                SessionType = session.SessionType ?? "daily",
                NoteId = session.NoteId
            };
        }

        /// <summary>
        /// Complete atom successfully (passed all required levels)
        /// </summary>
        private async Task<UnifiedSessionResponse> CompleteAtomAsync(
            UnifiedReviewSession session,
            UnifiedAtomProgress currentAtom,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context)
        {
            currentAtom.IsCompleted = true;
            currentAtom.CompletionStatus = "completed";
            currentAtom.MaxLevelReached = Math.Max(currentAtom.MaxLevelReached, currentAtom.CurrentLevel);
            currentAtom.FinalScore = evaluation.Score;

            // Update session metrics
            session.Metrics.CompletedAtoms++;

            switch (currentAtom.CurrentLevel)
            {
                case 1:
                    session.Metrics.AtomsPassedLevel1++;
                    break;
                case 2:
                    session.Metrics.AtomsPassedLevel2++;
                    break;
                case 3:
                    session.Metrics.AtomsPassedLevel3++;
                    if (evaluation.HasAchievedMastery)
                    {
                        session.Metrics.AtomsAchievingMastery++;
                    }
                    break;
            }

            // Update atom progression in main table
            await UpdateAtomProgressionAsync(currentAtom.AtomId, session.UserId, currentAtom, context);

            // Synchronize atom completion across all active sessions (daily and note-specific)
            await _sessionDataService.SynchronizeAtomCompletionAsync(session.UserId, currentAtom.AtomId, currentAtom, context);

            context.Logger.LogInformation($"[UnifiedReview] Completed atom {currentAtom.AtomId} at level {currentAtom.CurrentLevel}");

            // For Level 3 successful completion, preserve feedback while providing progression data
            // This ensures both feedback display and progression work correctly
            if (currentAtom.CurrentLevel == 3)
            {
                // Store the completed atom info and feedback for display
                var completedAtomTitle = currentAtom.Title;
                var completedAtomId = currentAtom.AtomId;
                var completedAtomLevel3Attempts = currentAtom.Level3Attempts?.ToList(); // Preserve Level 3 attempts

                // Actually move to the next atom to provide progression data
                var nextAtomResponse = await MoveToNextAtomAsync(session, context, evaluation);

                // Create a hybrid response: next atom for progression, but preserve completed atom's feedback
                // We'll return the next atom but ensure the completed atom's Level 3 attempts are preserved
                var hybridCurrentAtom = nextAtomResponse.CurrentAtom;
                if (hybridCurrentAtom != null && completedAtomLevel3Attempts?.Count > 0)
                {
                    // Copy the Level 3 attempts from completed atom to the response atom for feedback display
                    // This is a special case for Level 3 feedback display while maintaining progression
                    // IMPORTANT: These attempts are ONLY for feedback display and should be cleaned up on next action
                    hybridCurrentAtom.Level3Attempts = completedAtomLevel3Attempts;

                    // Mark this as a temporary feedback state to clean up later
                    hybridCurrentAtom.CompletionStatus = "showing_level3_feedback";
                }

                // Modify the response to show Level 3 feedback action but with next atom data
                return new UnifiedSessionResponse
                {
                    SessionId = nextAtomResponse.SessionId,
                    Status = nextAtomResponse.Status,
                    CurrentAtom = hybridCurrentAtom, // Next atom with completed atom's Level 3 feedback
                    CurrentQuestion = nextAtomResponse.CurrentQuestion,
                    Metrics = nextAtomResponse.Metrics,
                    IsSessionComplete = nextAtomResponse.IsSessionComplete,
                    NextAction = "show_level3_feedback", // Show feedback first, but progression data is ready
                    Messages = new List<string> { $"Level 3 completed successfully for '{completedAtomTitle}'! Review your feedback and choose next action." }
                };
            }

            return await MoveToNextAtomAsync(session, context, evaluation);
        }

        /// <summary>
        /// Fail atom (exceeded attempt limits or failed single-attempt levels)
        /// </summary>
        private async Task<UnifiedSessionResponse> FailAtomAsync(
            UnifiedReviewSession session,
            UnifiedAtomProgress currentAtom,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context)
        {
            currentAtom.IsCompleted = true;
            currentAtom.CompletionStatus = "failed";
            currentAtom.FinalScore = evaluation.Score;

            // Update atom progression in main table (with failure status)
            await UpdateAtomProgressionAsync(currentAtom.AtomId, session.UserId, currentAtom, context);

            // Synchronize atom failure across all active sessions (daily and note-specific)
            await _sessionDataService.SynchronizeAtomCompletionAsync(session.UserId, currentAtom.AtomId, currentAtom, context);

            context.Logger.LogInformation($"[UnifiedReview] Failed atom {currentAtom.AtomId} at level {currentAtom.CurrentLevel}");

            return await MoveToNextAtomAsync(session, context, evaluation);
        }

        /// <summary>
        /// Show feedback for failed levels without moving to next atom yet
        /// This allows the frontend to display feedback and completion choices
        /// </summary>
        private async Task<UnifiedSessionResponse> ShowFeedbackAsync(
            UnifiedReviewSession session,
            UnifiedAtomProgress currentAtom,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Showing feedback for atom {currentAtom.AtomId} at level {currentAtom.CurrentLevel}");

            // Mark atom as completed with failure status
            currentAtom.IsCompleted = true;
            currentAtom.CompletionStatus = "failed";
            currentAtom.FinalScore = evaluation.Score;

            // Update atom progression in main table (with failure status)
            await UpdateAtomProgressionAsync(currentAtom.AtomId, session.UserId, currentAtom, context);

            // Determine the appropriate next action and message based on level
            string nextAction;
            string message;

            switch (currentAtom.CurrentLevel)
            {
                case 1:
                    nextAction = "show_level1_failure_feedback";
                    message = "Level 1 failed after 3 attempts. Review your feedback and choose next action.";
                    break;
                case 2:
                    nextAction = "show_level2_failure_feedback";
                    message = "Level 2 failed. Review your feedback and choose next action.";
                    break;
                case 3:
                    nextAction = "show_level3_feedback";
                    message = "Level 3 completed. Review your feedback and choose next action.";
                    break;
                default:
                    nextAction = "show_failure_feedback";
                    message = "Level failed. Review your feedback and choose next action.";
                    break;
            }

            // For Level 3 failures, preserve feedback while providing progression data
            if (currentAtom.CurrentLevel == 3)
            {
                // Store the failed atom info and feedback for display
                var failedAtomTitle = currentAtom.Title;
                var failedAtomId = currentAtom.AtomId;
                var failedAtomLevel3Attempts = currentAtom.Level3Attempts?.ToList(); // Preserve Level 3 attempts

                // Actually move to the next atom to provide progression data
                var nextAtomResponse = await MoveToNextAtomAsync(session, context, evaluation);

                // Create a hybrid response: next atom for progression, but preserve failed atom's feedback
                var hybridCurrentAtom = nextAtomResponse.CurrentAtom;
                if (hybridCurrentAtom != null && failedAtomLevel3Attempts?.Count > 0)
                {
                    // Copy the Level 3 attempts from failed atom to the response atom for feedback display
                    // IMPORTANT: These attempts are ONLY for feedback display and should be cleaned up on next action
                    hybridCurrentAtom.Level3Attempts = failedAtomLevel3Attempts;

                    // Mark this as a temporary feedback state to clean up later
                    hybridCurrentAtom.CompletionStatus = "showing_level3_feedback";
                }

                // Modify the response to show Level 3 feedback action but with next atom data
                return new UnifiedSessionResponse
                {
                    SessionId = nextAtomResponse.SessionId,
                    Status = nextAtomResponse.Status,
                    CurrentAtom = hybridCurrentAtom, // Next atom with failed atom's Level 3 feedback
                    CurrentQuestion = nextAtomResponse.CurrentQuestion,
                    Metrics = nextAtomResponse.Metrics,
                    IsSessionComplete = nextAtomResponse.IsSessionComplete,
                    NextAction = nextAction, // show_level3_feedback
                    Messages = new List<string> { $"Level 3 failed for '{failedAtomTitle}'. Review your feedback and choose next action." },
                    // Include complete atom progression data for segmented progress bar
                    AllAtoms = nextAtomResponse.AllAtoms,
                    CurrentAtomIndex = nextAtomResponse.CurrentAtomIndex,
                    // Include session type and note ID for navigation
                    SessionType = nextAtomResponse.SessionType,
                    NoteId = nextAtomResponse.NoteId
                };
            }

            // Return current session state without moving to next atom for Levels 1 & 2
            // The frontend will handle showing feedback and completion choices
            return new UnifiedSessionResponse
            {
                SessionId = session.SessionId,
                Status = session.Status,
                CurrentAtom = currentAtom,
                Metrics = session.Metrics,
                IsSessionComplete = false,
                NextAction = nextAction,
                Messages = new List<string> { message },
                // Include complete atom progression data for segmented progress bar
                AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                CurrentAtomIndex = session.CurrentAtomIndex,
                // Include session type and note ID for navigation
                SessionType = session.SessionType ?? "daily",
                NoteId = session.NoteId
            };
        }

        private string GetLastQuestionType(UnifiedAtomProgress atom, int level)
        {
            switch (level)
            {
                case 1:
                    return atom.Level1Attempts.LastOrDefault()?.QuestionType;
                case 2:
                    return atom.Level2Attempts.LastOrDefault()?.QuestionType;
                case 3:
                    return atom.Level3Attempts.LastOrDefault()?.QuestionType;
                default:
                    return null;
            }
        }

        private int GetCurrentAttemptNumber(UnifiedAtomProgress atom, int level)
        {
            switch (level)
            {
                case 1:
                    return atom.Level1Attempts.Count + 1;
                case 2:
                    return atom.Level2Attempts.Count + 1;
                case 3:
                    return atom.Level3Attempts.Count + 1;
                default:
                    return 1;
            }
        }

        private void UpdateSessionMetrics(UnifiedReviewSession session, UnifiedAttempt attempt, UnifiedEvaluationResult evaluation)
        {
            session.Metrics.TotalAttempts++;
            if (evaluation.IsCorrect)
            {
                session.Metrics.TotalCorrectAttempts++;
            }

            // Update score tracking
            if (evaluation.Score >= 90)
                session.Metrics.HighScoreCount++;
            else if (evaluation.Score >= 70)
                session.Metrics.MediumScoreCount++;
            else
                session.Metrics.LowScoreCount++;

            // Update averages
            session.Metrics.TotalResponseTimeMs += attempt.ResponseTimeMs;
            session.Metrics.AverageResponseTimeMs = session.Metrics.TotalResponseTimeMs / (double)session.Metrics.TotalAttempts;

            // Calculate average score
            var totalScore = session.AtomProgresses
                .SelectMany(a => a.Level1Attempts.Concat(a.Level2Attempts).Concat(a.Level3Attempts))
                .Sum(att => att.Score);
            session.Metrics.AverageScore = totalScore / (double)session.Metrics.TotalAttempts;
        }

        /// <summary>
        /// Move to next atom in the session
        /// </summary>
        private async Task<UnifiedSessionResponse> MoveToNextAtomAsync(
            UnifiedReviewSession session,
            ILambdaContext context,
            UnifiedEvaluationResult lastEvaluation = null)
        {
            session.CurrentAtomIndex++;

            // Check if session is complete
            if (session.CurrentAtomIndex >= session.AtomProgresses.Count)
            {
                return await EndUnifiedSessionAsync(session.SessionId, context);
            }

            // Get next atom - no automatic question generation
            var nextAtom = session.AtomProgresses[session.CurrentAtomIndex];
            nextAtom.CurrentQuestion = null; // Ensure no question is set

            // Clean up any temporary Level 3 attempts that were added for feedback display
            // These attempts belong to the previous atom and should not affect the new atom's state
            if (nextAtom.CompletionStatus == "showing_level3_feedback")
            {
                context.Logger.LogInformation($"[UnifiedReview] Cleaning up temporary Level 3 attempts from atom: {nextAtom.AtomId}");
                nextAtom.Level3Attempts.Clear();
                nextAtom.CompletionStatus = "not_started"; // Reset to proper initial state
            }

            context.Logger.LogInformation($"[UnifiedReview] Moved to next atom: {nextAtom.AtomId} at level {nextAtom.CurrentLevel}");

            string nextAction = nextAtom.CurrentLevel == 1 ? "select_question_type" : "generate_question";
            string message = nextAtom.CurrentLevel == 1
                ? $"Next atom: {nextAtom.Title}. Please select a question type for Level {nextAtom.CurrentLevel}."
                : $"Next atom: {nextAtom.Title}. Please generate a Level {nextAtom.CurrentLevel} question.";

            return new UnifiedSessionResponse
            {
                SessionId = session.SessionId,
                Status = "active",
                CurrentAtom = nextAtom,
                CurrentQuestion = null,
                Metrics = session.Metrics,
                IsSessionComplete = false,
                NextAction = nextAction,
                Messages = new List<string> { message },
                // Include complete atom progression data for segmented progress bar
                AllAtoms = session.AtomProgresses ?? new List<UnifiedAtomProgress>(),
                CurrentAtomIndex = session.CurrentAtomIndex,
                // Include session type and note ID for navigation
                SessionType = session.SessionType ?? "daily",
                NoteId = session.NoteId
            };
        }

        /// <summary>
        /// End a unified session and calculate final metrics
        /// </summary>
        public async Task<UnifiedSessionResponse> EndUnifiedSessionAsync(
            string sessionId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Ending unified session: {sessionId}");

            try
            {
                var session = await _sessionDataService.LoadUnifiedSessionAsync(sessionId, context);
                if (session == null)
                {
                    throw new InvalidOperationException($"Session not found: {sessionId}");
                }

                // Update session status and end time
                session.Status = "completed";
                session.EndTime = DateTime.UtcNow;
                session.Metrics.SessionEndTime = DateTime.UtcNow;
                session.Metrics.SessionDurationMinutes = (int)(session.EndTime.Value - session.StartTime).TotalMinutes;

                // Generate session summary
                var sessionSummary = await GenerateSessionSummaryAsync(session, context);

                // Save final session state
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

                context.Logger.LogInformation($"[UnifiedReview] Session {sessionId} completed. Duration: {session.Metrics.SessionDurationMinutes} minutes");

                return new UnifiedSessionResponse
                {
                    SessionId = sessionId,
                    Status = "completed",
                    Metrics = session.Metrics,
                    IsSessionComplete = true,
                    NextAction = "session_complete",
                    Messages = new List<string> { "Session completed successfully!" }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error ending session: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Determine progression action after evaluation
        /// Implements attempt limits: Level 1 (3 attempts), Level 2&3 (1 attempt)
        /// </summary>
        public async Task<string> DetermineProgressionActionAsync(
            UnifiedAtomProgress atomProgress,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context)
        {
            var currentLevel = atomProgress.CurrentLevel;
            var attemptsUsed = GetCurrentAttemptNumber(atomProgress, currentLevel) - 1;

            context.Logger.LogInformation($"[UnifiedReview] Determining progression for level {currentLevel}, attempts used: {attemptsUsed}, correct: {evaluation.IsCorrect}");

            // If correct, progress to next level or complete
            if (evaluation.IsCorrect)
            {
                if (currentLevel < 3)
                {
                    return "progress_to_next_level";
                }
                else
                {
                    return "complete_atom";
                }
            }

            // If incorrect, check attempt limits
            switch (currentLevel)
            {
                case 1:
                    // Level 1: Allow up to 3 attempts
                    if (attemptsUsed < 3)
                    {
                        return "retry_current_level";
                    }
                    else
                    {
                        return "show_feedback"; // Show feedback first, then completion choice
                    }

                case 2:
                    // Level 2: Single attempt only, show feedback first
                    return "show_feedback";

                case 3:
                    // Level 3: Single attempt only, but show feedback first
                    return "show_feedback";

                default:
                    return "fail_atom";
            }
        }

        /// <summary>
        /// Determine starting level for an atom based on progression history
        /// Embeds logic from individual level services
        /// </summary>
        public int DetermineStartingLevel(UnifiedAtomForReview atom, ILambdaContext context)
        {
            // Start at Level 1 if never attempted or failed Level 1
            if (atom.Level1Status == "not_started" || atom.Level1Status == "failed")
            {
                return 1;
            }

            // Start at Level 2 if passed Level 1 but not Level 2
            if (atom.Level1Status == "completed" &&
                (atom.Level2Status == "not_started" || atom.Level2Status == "failed"))
            {
                return 2;
            }

            // Start at Level 3 if passed Level 2 but not Level 3
            if (atom.Level2Status == "completed" &&
                (atom.Level3Status == "not_started" || atom.Level3Status == "failed"))
            {
                return 3;
            }

            // If all levels completed, start review cycle based on mastery
            if (atom.Level3Status == "completed")
            {
                // If mastery is low, restart from appropriate level
                if (atom.Level3Mastery < 0.7)
                {
                    return 3; // Review Level 3
                }
                else if (atom.Level2Mastery < 0.8)
                {
                    return 2; // Review Level 2
                }
                else if (atom.Level1Mastery < 0.9)
                {
                    return 1; // Review Level 1
                }
                else
                {
                    return 3; // Maintain mastery at highest level
                }
            }

            // Default to Level 1
            return 1;
        }

        /// <summary>
        /// Check if atom has achieved mastery across all levels
        /// </summary>
        public bool HasAtomAchievedMastery(UnifiedAtomProgress atomProgress, ILambdaContext context)
        {
            return atomProgress.Level1Passed &&
                   atomProgress.Level2Passed &&
                   atomProgress.Level3Passed &&
                   atomProgress.FinalScore >= 50;
        }

        /// <summary>
        /// Generate session summary and achievements
        /// </summary>
        public async Task<Dictionary<string, object>> GenerateSessionSummaryAsync(
            UnifiedReviewSession session,
            ILambdaContext context)
        {
            var summary = new Dictionary<string, object>
            {
                ["sessionId"] = session.SessionId,
                ["totalAtoms"] = session.Metrics.TotalAtoms,
                ["completedAtoms"] = session.Metrics.CompletedAtoms,
                ["atomsPassedLevel1"] = session.Metrics.AtomsPassedLevel1,
                ["atomsPassedLevel2"] = session.Metrics.AtomsPassedLevel2,
                ["atomsPassedLevel3"] = session.Metrics.AtomsPassedLevel3,
                ["totalAttempts"] = session.Metrics.TotalAttempts,
                ["averageScore"] = session.Metrics.AverageScore,
                ["sessionDurationMinutes"] = session.Metrics.SessionDurationMinutes,
                ["atomsAchievingMastery"] = session.Metrics.AtomsAchievingMastery
            };

            // Generate achievements
            var achievements = new List<string>();
            if (session.Metrics.AtomsPassedLevel3 > 0)
                achievements.Add($"Mastered {session.Metrics.AtomsPassedLevel3} concepts at application level!");
            if (session.Metrics.AverageScore >= 90)
                achievements.Add("Excellent performance - average score above 90%!");
            if (session.Metrics.CompletedAtoms == session.Metrics.TotalAtoms)
                achievements.Add("Perfect completion - finished all atoms!");

            summary["achievements"] = achievements;

            return summary;
        }

        /// <summary>
        /// Initialize atoms for unified review session
        /// Takes pre-prioritized atoms and sets their appropriate starting levels (1, 2, or 3)
        /// Priority calculation is handled by IUnifiedAtomPriorityService
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> InitializeAtomsForSessionAsync(
            List<UnifiedAtomForReview> prioritizedAtoms,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Initializing {prioritizedAtoms.Count} atoms for session");

            // For now, just return the atoms as-is since they already have their starting levels set
            // In the future, this could include additional initialization logic
            return await Task.FromResult(prioritizedAtoms);
        }

        /// <summary>
        /// Get atoms for unified review using NEW priority algorithm with dynamic quota system
        /// Implements the logic from Priority.md with level-based quotas and priority calculation
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] NEW LOGIC - Getting atoms for unified review for user: {userId}, limit: {maxAtoms}");
            context.Logger.LogInformation($"[UnifiedReview] DEBUG - Method GetAtomsForUnifiedReviewAsync called - DEPLOYMENT TEST 123456");

            try
            {
                // Load atoms from database using the session data service
                var allAtoms = await _sessionDataService.LoadAtomsForReviewAsync(userId, maxAtoms * 4, context);

                if (!allAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found for user: {userId}");
                    return new List<UnifiedAtomForReview>();
                }

                // Filter out atoms that have been reviewed today using UnifiedAttempts table
                var unreviewedAtoms = new List<UnifiedAtomForReview>();
                foreach (var atom in allAtoms)
                {
                    // Check if atom was reviewed today using UnifiedAttempts table
                    bool wasReviewedToday = await _sessionDataService.WasAtomReviewedTodayAsync(atom.AtomId, userId, context);
                    if (!wasReviewedToday)
                    {
                        unreviewedAtoms.Add(atom);
                    }
                }

                context.Logger.LogInformation($"[UnifiedReview] Filtered to {unreviewedAtoms.Count} atoms not reviewed today");



                // BEFORE PRIORITY CALCULATION - Update levels first
                context.Logger.LogInformation($"[UnifiedReview] BEFORE priority calculation - updating levels for {unreviewedAtoms.Count} atoms");

                // Calculate accurate review levels using the new level calculation service
                try
                {
                    foreach (var atom in unreviewedAtoms)
                    {
                        try
                        {
                            // Calculate the accurate review level based on attempt history
                            var calculatedLevel = await _levelCalculationService.CalculateNextReviewLevelAsync(atom.AtomId, userId, context);
                            context.Logger.LogInformation($"[UnifiedReview] Atom {atom.AtomId} calculated level: {calculatedLevel}, original: {atom.CurrentLevel}");

                            // Update both CurrentLevel and ReviewLevel for consistency
                            atom.CurrentLevel = calculatedLevel == 4 ? 3 : calculatedLevel; // CurrentLevel caps at 3
                            atom.ReviewLevel = calculatedLevel; // ReviewLevel can be 4 for completed

                            context.Logger.LogInformation($"[UnifiedReview] Updated atom {atom.AtomId} to CurrentLevel={atom.CurrentLevel}, ReviewLevel={atom.ReviewLevel}");
                        }
                        catch (Exception ex)
                        {
                            context.Logger.LogError($"[UnifiedReview] Error calculating level for atom {atom.AtomId}: {ex.Message}");
                            // Continue with original level if calculation fails
                        }
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[UnifiedReview] MAJOR ERROR in level calculation: {ex.Message}");
                }

                // Calculate priorities for all unreviewed atoms using dedicated priority service
                var atomPriorities = await _priorityService.CalculateAtomPrioritiesAsync(unreviewedAtoms, context);

                // NEW: Implement dynamic quota system from Priority.md
                return GetReviewAtomsWithDynamicQuota(unreviewedAtoms, atomPriorities, maxAtoms, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting atoms for review: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get atoms for unified review using unified attempt data for priority calculation
        /// NEW VERSION - Uses data from UnifiedAttempts table instead of legacy Atoms table fields
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewWithUnifiedDataAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] UNIFIED DATA - Getting atoms for unified review for user: {userId}, limit: {maxAtoms}");

            try
            {
                // Load atoms from database using the session data service (basic data only)
                var allAtoms = await _sessionDataService.LoadAtomsForReviewAsync(userId, maxAtoms * 4, context);

                if (!allAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found for user: {userId}");
                    return new List<UnifiedAtomForReview>();
                }

                context.Logger.LogInformation($"[UnifiedReview] Loaded {allAtoms.Count} total atoms for user {userId}");

                // Filter out atoms that have been reviewed today using unified data
                var unreviewedAtoms = new List<UnifiedAtomForReview>();
                foreach (var atom in allAtoms)
                {
                    // Check if atom was reviewed today using UnifiedAttempts table
                    bool wasReviewedToday = await _sessionDataService.WasAtomReviewedTodayAsync(atom.AtomId, userId, context);
                    if (!wasReviewedToday)
                    {
                        unreviewedAtoms.Add(atom);
                    }
                }

                context.Logger.LogInformation($"[UnifiedReview] Filtered to {unreviewedAtoms.Count} atoms not reviewed today");

                // Calculate priorities for all unreviewed atoms using dedicated priority service
                // Calculate accurate review levels using the new level calculation service
                foreach (var atom in unreviewedAtoms)
                {
                    // Calculate the accurate review level based on attempt history
                    var calculatedLevel = await _levelCalculationService.CalculateNextReviewLevelAsync(atom.AtomId, userId, context);

                    // Update both CurrentLevel and ReviewLevel for consistency
                    atom.CurrentLevel = calculatedLevel == 4 ? 3 : calculatedLevel; // CurrentLevel caps at 3
                    atom.ReviewLevel = calculatedLevel; // ReviewLevel can be 4 for completed

                    // Update the database with the calculated level for future use
                    await _levelCalculationService.UpdateAtomLevelInDatabaseAsync(atom.AtomId, calculatedLevel, context);
                }

                // Use unified data priority calculation for better accuracy
                var atomPriorities = new Dictionary<string, double>();
                foreach (var atom in unreviewedAtoms)
                {
                    atomPriorities[atom.AtomId] = await _priorityService.CalculateAtomPriorityFromUnifiedDataAsync(atom, context);
                }

                // Implement dynamic quota system from Priority.md
                return GetReviewAtomsWithDynamicQuota(unreviewedAtoms, atomPriorities, maxAtoms, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting atoms for review with unified data: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get today's complete atom list for display purposes without filtering out reviewed atoms
        /// This method returns all atoms that should be shown in the daily review list,
        /// regardless of whether they have been reviewed today or not.
        /// Used specifically for the daily atom list page to maintain consistency throughout the day.
        /// LEVERAGES EXISTING UnifiedReviewSessions.AtomProgresses field as the source of truth for daily atom selection.
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> GetTodaysCompleteAtomListAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] DAILY LIST - Getting complete atom list for user: {userId}, limit: {maxAtoms}");

            try
            {
                // STEP 1: Check if there's an existing daily session for today
                // The AtomProgresses field in this session contains the static daily atom selection
                var existingDailySession = await FindTodaysActiveSessionAsync(userId, context);

                if (existingDailySession != null && existingDailySession.AtomProgresses != null && existingDailySession.AtomProgresses.Any())
                {
                    context.Logger.LogInformation($"[UnifiedReview] ✅ FOUND EXISTING DAILY SESSION: {existingDailySession.SessionId}");
                    context.Logger.LogInformation($"[UnifiedReview] Session contains {existingDailySession.AtomProgresses.Count} atoms - using as static daily list");

                    // Convert AtomProgresses to UnifiedAtomForReview format with today's review status
                    var dailyAtomsFromSession = new List<UnifiedAtomForReview>();

                    foreach (var atomProgress in existingDailySession.AtomProgresses)
                    {
                        // Calculate current level (may have changed during the day due to reviews)
                        var calculatedLevel = await _levelCalculationService.CalculateNextReviewLevelAsync(atomProgress.AtomId, userId, context);

                        // Get today's review status for this atom
                        var todayStatus = await GetTodayReviewStatusAsync(atomProgress.AtomId, userId, atomProgress, context);

                        var atomForReview = new UnifiedAtomForReview
                        {
                            AtomId = atomProgress.AtomId,
                            UserId = userId,
                            Title = atomProgress.Title,
                            Content = atomProgress.Content,
                            NoteId = atomProgress.NoteId,
                            CurrentLevel = calculatedLevel == 4 ? 3 : calculatedLevel, // CurrentLevel caps at 3
                            ReviewLevel = calculatedLevel, // ReviewLevel can be 4 for completed
                            DifficultyScore = atomProgress.DifficultyScore,
                            ImportanceScore = atomProgress.ImportanceScore,
                            // Add today's review status information
                            TodayReviewStatus = todayStatus.Status,
                            TodayFailedAtLevel = todayStatus.FailedAtLevel,
                            TodayReviewCompleted = todayStatus.IsCompleted
                        };

                        dailyAtomsFromSession.Add(atomForReview);
                    }

                    context.Logger.LogInformation($"[UnifiedReview] Returning {dailyAtomsFromSession.Count} atoms from existing daily session AtomProgresses with review status");
                    return dailyAtomsFromSession;
                }

                // STEP 2: No existing daily session found - this means no session has been started today yet
                // In this case, we need to generate the daily atom selection that will be used when a session is created
                context.Logger.LogInformation($"[UnifiedReview] ❌ NO EXISTING DAILY SESSION FOUND - generating preview of daily atom selection");

                // Load atoms from database using the session data service (basic data only)
                var allAtoms = await _sessionDataService.LoadAtomsForReviewAsync(userId, maxAtoms * 4, context);

                if (!allAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found for user: {userId}");
                    return new List<UnifiedAtomForReview>();
                }

                context.Logger.LogInformation($"[UnifiedReview] Loaded {allAtoms.Count} total atoms for user {userId}");

                // Use the same atom selection logic that will be used when creating the session
                // This ensures the preview matches what will be in the actual session
                var atomsForReview = await GetAtomsForUnifiedReviewAsync(userId, maxAtoms, context);

                // Add today's review status for preview atoms as well
                foreach (var atom in atomsForReview)
                {
                    var todayStatus = await GetTodayReviewStatusAsync(atom.AtomId, userId, null, context);
                    atom.TodayReviewStatus = todayStatus.Status;
                    atom.TodayFailedAtLevel = todayStatus.FailedAtLevel;
                    atom.TodayReviewCompleted = todayStatus.IsCompleted;
                }

                context.Logger.LogInformation($"[UnifiedReview] Generated preview of {atomsForReview.Count} atoms that will be in today's session with review status");
                return atomsForReview;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting complete daily atom list: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Get today's review status for a specific atom
        /// Returns completion status, failure level, and whether it was reviewed today
        /// </summary>
        private async Task<TodayReviewStatus> GetTodayReviewStatusAsync(string atomId, string userId, UnifiedAtomProgress atomProgress, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedReview] Getting today's review status for atom: {atomId}");

                // Check if atom was reviewed today using UnifiedAttempts table
                bool wasReviewedToday = await _sessionDataService.WasAtomReviewedTodayAsync(atomId, userId, context);

                if (!wasReviewedToday)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Atom {atomId} was not reviewed today");
                    return new TodayReviewStatus
                    {
                        Status = "not_reviewed",
                        IsCompleted = false,
                        FailedAtLevel = null
                    };
                }

                // If we have session atom progress, check its completion status
                if (atomProgress != null)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Atom {atomId} session status: {atomProgress.CompletionStatus}");

                    if (atomProgress.CompletionStatus == "completed")
                    {
                        return new TodayReviewStatus
                        {
                            Status = "completed",
                            IsCompleted = true,
                            FailedAtLevel = null
                        };
                    }
                    else if (atomProgress.CompletionStatus == "failed")
                    {
                        // Determine which level it failed at by checking the max level reached
                        var failedLevel = atomProgress.MaxLevelReached > 0 ? atomProgress.MaxLevelReached : 1;
                        return new TodayReviewStatus
                        {
                            Status = "failed",
                            IsCompleted = false,
                            FailedAtLevel = failedLevel
                        };
                    }
                }

                // If no session progress available, check current calculated level vs attempts
                // This handles cases where atom was reviewed but not in current session
                var currentLevel = await _levelCalculationService.CalculateNextReviewLevelAsync(atomId, userId, context);

                if (currentLevel == 4) // Fully completed
                {
                    return new TodayReviewStatus
                    {
                        Status = "completed",
                        IsCompleted = true,
                        FailedAtLevel = null
                    };
                }

                // If reviewed today but not completed, it likely failed at some level
                // We need to determine which level by checking today's attempts
                var failedAtLevel = await DetermineFailedLevelFromTodayAttemptsAsync(atomId, userId, context);

                if (failedAtLevel.HasValue)
                {
                    return new TodayReviewStatus
                    {
                        Status = "failed",
                        IsCompleted = false,
                        FailedAtLevel = failedAtLevel.Value
                    };
                }

                // Default case - reviewed but status unclear
                return new TodayReviewStatus
                {
                    Status = "reviewed",
                    IsCompleted = false,
                    FailedAtLevel = null
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting today's review status for atom {atomId}: {ex.Message}");
                return new TodayReviewStatus
                {
                    Status = "not_reviewed",
                    IsCompleted = false,
                    FailedAtLevel = null
                };
            }
        }

        /// <summary>
        /// Determine which level an atom failed at today by examining today's attempts
        /// </summary>
        private async Task<int?> DetermineFailedLevelFromTodayAttemptsAsync(string atomId, string userId, ILambdaContext context)
        {
            try
            {
                // This would require querying UnifiedAttempts table for today's attempts
                // For now, return null as we don't have a direct method to get today's attempts by level
                // This could be enhanced later with a more specific query
                context.Logger.LogInformation($"[UnifiedReview] Could not determine failed level for atom {atomId} - would need today's attempts analysis");
                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error determining failed level for atom {atomId}: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Implement dynamic quota system from Priority.md
        /// Uses the exact algorithm specified in Priority.md with proper bounds and adjustment logic
        /// </summary>
        private List<UnifiedAtomForReview> GetReviewAtomsWithDynamicQuota(List<UnifiedAtomForReview> atoms, Dictionary<string, double> atomPriorities, int limit, ILambdaContext context)
        {
            // Calculate the number of atoms per level
            int nLevel1 = atoms.Count(a => a.CurrentLevel == 1);
            int nLevel2 = atoms.Count(a => a.CurrentLevel == 2);
            int nLevel3 = atoms.Count(a => a.CurrentLevel == 3);
            int total = nLevel1 + nLevel2 + nLevel3;

            context.Logger.LogInformation($"[UnifiedReview] Level distribution: L1={nLevel1}, L2={nLevel2}, L3={nLevel3}, Total={total}");

            // Calculate dynamic quota using Priority.md algorithm
            int quotaLevel1, quotaLevel2, quotaLevel3;

            if (total == 0)
            {
                // No atoms available, use default quotas
                quotaLevel1 = 0;
                quotaLevel2 = 0;
                quotaLevel3 = 0;
            }
            else
            {
                // Calculate dynamic quota with bounds as specified in Priority.md
                quotaLevel1 = Math.Min(8, Math.Max(4, (int)Math.Round((double)limit * nLevel1 / total)));
                quotaLevel2 = Math.Min(6, Math.Max(3, (int)Math.Round((double)limit * nLevel2 / total)));
                quotaLevel3 = Math.Min(4, Math.Max(2, (int)Math.Round((double)limit * nLevel3 / total)));

                // Ensure we don't exceed available atoms
                quotaLevel1 = Math.Min(quotaLevel1, nLevel1);
                quotaLevel2 = Math.Min(quotaLevel2, nLevel2);
                quotaLevel3 = Math.Min(quotaLevel3, nLevel3);

                // Adjust quota so that total equals limit (Priority.md algorithm)
                int attempts = 0;
                const int maxAttempts = 20; // Prevent infinite loops

                while (quotaLevel1 + quotaLevel2 + quotaLevel3 != limit && total > 0 && attempts < maxAttempts)
                {
                    int currentSum = quotaLevel1 + quotaLevel2 + quotaLevel3;

                    if (currentSum > limit)
                    {
                        // Reduce quotas with priority: Level1 > Level2 > Level3
                        if (quotaLevel1 > 4 && quotaLevel1 > 0) quotaLevel1--;
                        else if (quotaLevel2 > 3 && quotaLevel2 > 0) quotaLevel2--;
                        else if (quotaLevel3 > 2 && quotaLevel3 > 0) quotaLevel3--;
                        else break; // Can't reduce further
                    }
                    else
                    {
                        // Increase quotas with priority: Level1 > Level2 > Level3
                        if (quotaLevel1 < 8 && quotaLevel1 < nLevel1) quotaLevel1++;
                        else if (quotaLevel2 < 6 && quotaLevel2 < nLevel2) quotaLevel2++;
                        else if (quotaLevel3 < 4 && quotaLevel3 < nLevel3) quotaLevel3++;
                        else break; // Can't increase further
                    }

                    attempts++;
                }

                if (attempts >= maxAttempts)
                {
                    context.Logger.LogWarning($"[UnifiedReview] Quota adjustment reached max attempts ({maxAttempts})");
                }
            }

            context.Logger.LogInformation($"[UnifiedReview] Final quotas: L1={quotaLevel1}, L2={quotaLevel2}, L3={quotaLevel3}, Sum={quotaLevel1 + quotaLevel2 + quotaLevel3}, Target={limit}");

            context.Logger.LogInformation($"[UnifiedReview] Dynamic quotas: L1={quotaLevel1}, L2={quotaLevel2}, L3={quotaLevel3}");

            // Sort atoms by level and priority
            var level1Atoms = atoms.Where(a => a.CurrentLevel == 1).OrderByDescending(a => atomPriorities.GetValueOrDefault(a.AtomId, 0.0)).ToList();
            var level2Atoms = atoms.Where(a => a.CurrentLevel == 2).OrderByDescending(a => atomPriorities.GetValueOrDefault(a.AtomId, 0.0)).ToList();
            var level3Atoms = atoms.Where(a => a.CurrentLevel == 3).OrderByDescending(a => atomPriorities.GetValueOrDefault(a.AtomId, 0.0)).ToList();

            // Select atoms according to quotas
            var sessionAtoms = new List<UnifiedAtomForReview>();
            sessionAtoms.AddRange(level1Atoms.Take(quotaLevel1));
            sessionAtoms.AddRange(level2Atoms.Take(quotaLevel2));
            sessionAtoms.AddRange(level3Atoms.Take(quotaLevel3));

            context.Logger.LogInformation($"[UnifiedReview] Selected {sessionAtoms.Count} atoms with dynamic quota system");
            return sessionAtoms.Take(limit).ToList();
        }

        /// <summary>
        /// Generate unified question for Level 1 and 2 only - Level 3 must use Python function exclusively
        /// </summary>
        public async Task<UnifiedQuestionData> GenerateUnifiedQuestionAsync(
            string atomId,
            string atomContent,
            int level,
            string noteId,
            string lastQuestionType,
            UnifiedSessionSettings settings,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Generating Level {level} question for atom: {atomId}");

            try
            {
                switch (level)
                {
                    case 1:
                        return await _questionGenerationService.GenerateLevel1QuestionAsync(
                            atomId, atomContent, lastQuestionType,
                            settings.PreferredQuestionTypes, settings.DisabledQuestionTypes, context);

                    case 2:
                        return await _questionGenerationService.GenerateLevel2QuestionAsync(
                            atomId, atomContent, lastQuestionType, context);

                    case 3:
                        throw new InvalidOperationException("Level 3 questions must use Python function backend\\Level3QuestionGenerationFunction exclusively. No fallback allowed.");

                    default:
                        throw new ArgumentException($"Unsupported level: {level}");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error generating Level {level} question: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Evaluate unified answer for any level - delegates to appropriate service
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateUnifiedAnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            int attemptNumber,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Evaluating Level {question.Level} answer for atom: {question.AtomId}");

            try
            {
                switch (question.Level)
                {
                    case 1:
                        return await _evaluationService.EvaluateLevel1AnswerAsync(question, userAnswer, context);

                    case 2:
                        return await _evaluationService.EvaluateLevel2AnswerAsync(question, userAnswer, context);

                    case 3:
                        return await _evaluationService.EvaluateLevel3AnswerAsync(question, userAnswer, context);

                    default:
                        throw new ArgumentException($"Invalid level: {question.Level}");
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error evaluating Level {question.Level} answer: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Update atom progression in main table - embedded from individual level services
        /// </summary>
        public async Task UpdateAtomProgressionAsync(
            string atomId,
            string userId,
            UnifiedAtomProgress atomProgress,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Updating atom progression for: {atomId}");

            try
            {
                // Delegate to session data service which has the embedded logic
                await _sessionDataService.UpdateAtomProgressionInMainTableAsync(atomId, userId, atomProgress, context);

                context.Logger.LogInformation($"[UnifiedReview] Successfully updated atom progression: {atomId}");
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error updating atom progression: {ex.Message}");
                throw;
            }
        }



        /// <summary>
        /// Determine if a new question should be generated for Level 1 retry attempts
        /// Implements comprehensive retry logic for question type selection and regeneration
        /// </summary>
        private async Task<QuestionGenerationDecision> ShouldGenerateNewQuestionForLevel1Retry(
            string sessionId,
            string atomId,
            int level,
            string requestedQuestionType,
            UnifiedAtomProgress currentAtom,
            ILambdaContext context)
        {
            // Only apply retry logic for Level 1
            if (level != 1)
            {
                // For Level 3, always allow regeneration to support question swapping
                if (level == 3)
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = true,
                        Reason = "Level 3 question generation requested - allowing regeneration for question swapping"
                    };
                }

                // For Level 2, check if question exists
                var existingQuestion = await _questionService.GetQuestionAsync(sessionId, atomId, level, context);
                if (existingQuestion.Found)
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = false,
                        Reason = $"Question already exists for Level {level}, returning existing question",
                        ExistingQuestion = existingQuestion.Question
                    };
                }
                return new QuestionGenerationDecision
                {
                    ShouldGenerate = true,
                    Reason = $"No existing question found for Level {level}, generating new question"
                };
            }

            // Get current attempt number for Level 1
            var currentAttemptNumber = GetCurrentAttemptNumber(currentAtom, 1);
            var existingQuestionResult = await _questionService.GetQuestionAsync(sessionId, atomId, level, context);

            context.Logger.LogInformation($"[UnifiedReview] Level 1 retry analysis - Attempt: {currentAttemptNumber}, RequestedType: {requestedQuestionType}");

            // **ATTEMPT 1**: First attempt - generate question if none exists, or return existing if type matches
            if (currentAttemptNumber == 1)
            {
                if (!existingQuestionResult.Found)
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = true,
                        Reason = "Attempt 1: No existing question found, generating new question"
                    };
                }

                var existingQuestionType = existingQuestionResult.Question.QuestionType;
                if (string.IsNullOrEmpty(requestedQuestionType) ||
                    existingQuestionType.Equals(requestedQuestionType, StringComparison.OrdinalIgnoreCase))
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = false,
                        Reason = $"Attempt 1: Existing question type ({existingQuestionType}) matches requested type, returning existing question",
                        ExistingQuestion = existingQuestionResult.Question
                    };
                }
                else
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = true,
                        Reason = $"Attempt 1: Question type mismatch (existing: {existingQuestionType}, requested: {requestedQuestionType}), generating new question"
                    };
                }
            }

            // **ATTEMPTS 2-3**: Retry attempts - always generate new question
            if (currentAttemptNumber >= 2 && currentAttemptNumber <= 3)
            {
                if (!existingQuestionResult.Found)
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = true,
                        Reason = $"Attempt {currentAttemptNumber}: No existing question found, generating new question"
                    };
                }

                // Get question types from all previous attempts to ensure no repetition
                var previousAttempt = currentAtom.Level1Attempts.LastOrDefault();
                var previousQuestionType = previousAttempt?.QuestionType;
                var allPreviousQuestionTypes = currentAtom.Level1Attempts.Select(a => a.QuestionType).ToList();
                var existingQuestionType = existingQuestionResult.Question.QuestionType;
                var hasUsedRequestedTypeBefore = allPreviousQuestionTypes.Any(qt =>
                    qt.Equals(requestedQuestionType, StringComparison.OrdinalIgnoreCase));

                context.Logger.LogInformation($"[UnifiedReview] Previous question types: [{string.Join(", ", allPreviousQuestionTypes)}], HasUsedBefore: {hasUsedRequestedTypeBefore}");

                // **CASE A**: Different question type from immediate previous attempt
                if (!string.IsNullOrEmpty(requestedQuestionType) &&
                    !requestedQuestionType.Equals(previousQuestionType, StringComparison.OrdinalIgnoreCase))
                {
                    var reason = hasUsedRequestedTypeBefore
                        ? $"Attempt {currentAttemptNumber}: Different from previous attempt (previous: {previousQuestionType}, requested: {requestedQuestionType}), but type was used in earlier attempt - generating new variation"
                        : $"Attempt {currentAttemptNumber}: Different question type selected (previous: {previousQuestionType}, requested: {requestedQuestionType}), generating new question";

                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = true,
                        Reason = reason
                    };
                }

                // **CASE B**: Same question type as immediate previous attempt - generate variation
                if (!string.IsNullOrEmpty(requestedQuestionType) &&
                    requestedQuestionType.Equals(previousQuestionType, StringComparison.OrdinalIgnoreCase))
                {
                    return new QuestionGenerationDecision
                    {
                        ShouldGenerate = true,
                        Reason = $"Attempt {currentAttemptNumber}: Same question type as previous attempt ({requestedQuestionType}), generating new variation to prevent memorization"
                    };
                }

                // **FALLBACK**: No specific type requested, but this is a retry
                return new QuestionGenerationDecision
                {
                    ShouldGenerate = true,
                    Reason = $"Attempt {currentAttemptNumber}: Retry attempt detected, generating new question to ensure variety"
                };
            }

            // **ATTEMPT 4+**: Should not happen (Level 1 has max 3 attempts), but handle gracefully
            return new QuestionGenerationDecision
            {
                ShouldGenerate = false,
                Reason = $"Attempt {currentAttemptNumber}: Exceeded maximum attempts for Level 1 (3), not generating new question"
            };
        }

        // Priority calculation methods moved to UnifiedAtomPriorityService for better separation of concerns



        // Priority calculation helper methods moved to UnifiedAtomPriorityService



        /// <summary>
        /// Populate note titles for all atom progresses
        /// </summary>
        private async Task PopulateNoteTitlesAsync(List<UnifiedAtomProgress> atomProgresses, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Populating note titles for {atomProgresses.Count} atoms");

            // Get unique note IDs
            var uniqueNoteIds = atomProgresses
                .Where(a => !string.IsNullOrEmpty(a.NoteId))
                .Select(a => a.NoteId)
                .Distinct()
                .ToList();

            context.Logger.LogInformation($"[UnifiedReview] Found {uniqueNoteIds.Count} unique note IDs to fetch");

            // Create a dictionary to cache note titles
            var noteTitleCache = new Dictionary<string, string>();

            // Fetch note titles
            foreach (var noteId in uniqueNoteIds)
            {
                try
                {
                    if (_noteRepository != null)
                    {
                        var note = await _noteRepository.GetByIdAsync(noteId);
                        if (note != null)
                        {
                            noteTitleCache[noteId] = note.Title;
                            context.Logger.LogInformation($"[UnifiedReview] Fetched note title for {noteId}: {note.Title}");
                        }
                        else
                        {
                            noteTitleCache[noteId] = "Unknown Note";
                            context.Logger.LogWarning($"[UnifiedReview] Note not found for {noteId}");
                        }
                    }
                    else
                    {
                        noteTitleCache[noteId] = "Unknown Note";
                        context.Logger.LogWarning($"[UnifiedReview] Note repository not available");
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[UnifiedReview] Error fetching note title for {noteId}: {ex.Message}");
                    noteTitleCache[noteId] = "Unknown Note";
                }
            }

            // Update atom progresses with note titles
            foreach (var atomProgress in atomProgresses)
            {
                if (!string.IsNullOrEmpty(atomProgress.NoteId) && noteTitleCache.ContainsKey(atomProgress.NoteId))
                {
                    atomProgress.NoteTitle = noteTitleCache[atomProgress.NoteId];
                }
                else
                {
                    atomProgress.NoteTitle = "Unknown Note";
                }
            }

            context.Logger.LogInformation($"[UnifiedReview] Successfully populated note titles for all atoms");
        }



        /// <summary>
        /// Retrieve RAG context for an atom from its source note
        /// </summary>
        private async Task<RAGContextResult> RetrieveRAGContextForAtom(UnifiedAtomProgress atom, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedReview] Retrieving RAG context for atom: {atom.AtomId} from note: {atom.NoteId}");

                // Get the full note content
                var note = await _noteRepository.GetByIdAsync(atom.NoteId);
                if (note == null)
                {
                    context.Logger.LogWarning($"[UnifiedReview] Note not found: {atom.NoteId}");
                    return CreateFallbackRAGContext(atom.Content);
                }

                // Find the atom's position in the note and extract surrounding context
                var noteContent = note.Content ?? "";
                var atomPosition = noteContent.IndexOf(atom.Content, StringComparison.OrdinalIgnoreCase);

                string combinedContext;
                if (atomPosition >= 0)
                {
                    // Extract context around the atom (500 chars before and after)
                    var contextStart = Math.Max(0, atomPosition - 500);
                    var contextEnd = Math.Min(noteContent.Length, atomPosition + atom.Content.Length + 500);
                    var surroundingContext = noteContent.Substring(contextStart, contextEnd - contextStart);

                    combinedContext = $"Note Context:\n{surroundingContext}\n\nAtom Content:\n{atom.Content}";
                    context.Logger.LogInformation($"[UnifiedReview] Found atom at position {atomPosition} in note, extracted {surroundingContext.Length} chars of context");
                }
                else
                {
                    // Atom not found in exact text, use full note as context
                    // Only append atom content if it's not empty and different from note content
                    if (!string.IsNullOrWhiteSpace(atom.Content) && !noteContent.Contains(atom.Content))
                    {
                        combinedContext = $"Full Note Content:\n{noteContent}\n\nAtom Content:\n{atom.Content}";
                    }
                    else
                    {
                        combinedContext = $"Full Note Content:\n{noteContent}";
                    }
                    context.Logger.LogInformation($"[UnifiedReview] Atom not found in exact text, using full note content ({noteContent.Length} chars)");
                }

                return new RAGContextResult
                {
                    CombinedContext = combinedContext,
                    SourceNoteId = atom.NoteId,
                    RelevanceScore = atomPosition >= 0 ? 0.9 : 0.6,
                    QualityScore = Math.Min(1.0, combinedContext.Length / 1000.0), // Quality based on context length
                    RetrievedChunks = new List<ContextChunk>(),
                    RelatedAtomIds = new List<string>(),
                    Metadata = new Dictionary<string, object>
                    {
                        ["atom_position"] = atomPosition,
                        ["context_length"] = combinedContext.Length,
                        ["note_title"] = note.Title ?? "Untitled",
                        ["retrieval_method"] = "position_based"
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error retrieving RAG context: {ex.Message}");
                return CreateFallbackRAGContext(atom.Content);
            }
        }

        /// <summary>
        /// Create fallback RAG context when retrieval fails
        /// </summary>
        private RAGContextResult CreateFallbackRAGContext(string atomContent)
        {
            // Ensure we have some content for the fallback
            var fallbackContent = !string.IsNullOrWhiteSpace(atomContent)
                ? $"Atom Content: {atomContent}"
                : "No specific content available. Please generate a general application question.";

            return new RAGContextResult
            {
                CombinedContext = fallbackContent,
                SourceNoteId = "",
                RelevanceScore = 0.3,
                QualityScore = 0.3,
                RetrievedChunks = new List<ContextChunk>(),
                RelatedAtomIds = new List<string>(),
                Metadata = new Dictionary<string, object>
                {
                    ["fallback"] = true,
                    ["retrieval_method"] = "fallback",
                    ["has_atom_content"] = !string.IsNullOrWhiteSpace(atomContent)
                }
            };
        }

        /// <summary>
        /// Determine industry focus based on atom content domain
        /// </summary>
        private string DetermineIndustryFocus(string atomContent, ILambdaContext context)
        {
            var content = atomContent.ToLower();

            // Science/Biology keywords
            if (content.Contains("species") || content.Contains("evolution") || content.Contains("organism") ||
                content.Contains("biological") || content.Contains("genetic") || content.Contains("ecosystem") ||
                content.Contains("cell") || content.Contains("molecular") || content.Contains("scientific") ||
                content.Contains("research") || content.Contains("experiment") || content.Contains("hypothesis"))
            {
                context.Logger.LogInformation($"[UnifiedReview] Detected science domain for Level 3 question");
                return "science";
            }

            // Technology keywords
            if (content.Contains("software") || content.Contains("algorithm") || content.Contains("data") ||
                content.Contains("system") || content.Contains("programming") || content.Contains("digital") ||
                content.Contains("technology") || content.Contains("computer") || content.Contains("network"))
            {
                context.Logger.LogInformation($"[UnifiedReview] Detected tech domain for Level 3 question");
                return "tech";
            }

            // Business keywords
            if (content.Contains("business") || content.Contains("management") || content.Contains("strategy") ||
                content.Contains("market") || content.Contains("customer") || content.Contains("organization") ||
                content.Contains("leadership") || content.Contains("finance") || content.Contains("operations"))
            {
                context.Logger.LogInformation($"[UnifiedReview] Detected business domain for Level 3 question");
                return "business";
            }

            context.Logger.LogInformation($"[UnifiedReview] Using general domain for Level 3 question");
            return "general";
        }

        /// <summary>
        /// Get Level 3 question type - always returns "application"
        /// Level 3 only uses application-type questions
        /// </summary>
        private string GetLevel3QuestionType(ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Level 3 question type: application (content-driven)");
            return "application";
        }

        /// <summary>
        /// Pause a session - enhanced to handle failed atoms properly
        /// </summary>
        public async Task<UnifiedSessionResponse> PauseSessionAsync(string sessionId, ILambdaContext context)
        {
            var session = await _sessionDataService.LoadUnifiedSessionAsync(sessionId, context);
            if (session == null)
            {
                throw new InvalidOperationException($"Session {sessionId} not found");
            }

            // Update session status to paused
            session.Status = "paused";
            session.LastActivityTime = DateTime.UtcNow;

            // Log current session state for debugging
            context.Logger.LogInformation($"[UnifiedReview] Pausing session {sessionId}");
            context.Logger.LogInformation($"[UnifiedReview] Current atom index: {session.CurrentAtomIndex}");

            if (session.CurrentAtomIndex < session.AtomProgresses.Count)
            {
                var currentAtom = session.AtomProgresses[session.CurrentAtomIndex];
                context.Logger.LogInformation($"[UnifiedReview] Current atom: {currentAtom.AtomId}, Level: {currentAtom.CurrentLevel}, IsCompleted: {currentAtom.IsCompleted}, Status: {currentAtom.CompletionStatus}");
            }

            await _sessionDataService.UpdateUnifiedSessionAsync(session, context);

            context.Logger.LogInformation($"[UnifiedReview] Session {sessionId} paused by user");

            // Get current atom for response (may be null if session is complete)
            UnifiedAtomProgress responseAtom = null;
            if (session.CurrentAtomIndex < session.AtomProgresses.Count)
            {
                responseAtom = session.AtomProgresses[session.CurrentAtomIndex];

                // Clean up any temporary Level 3 attempts that were added for feedback display
                // This ensures clean state when resuming the session
                if (responseAtom.CompletionStatus == "showing_level3_feedback")
                {
                    context.Logger.LogInformation($"[UnifiedReview] Cleaning up temporary Level 3 attempts during pause for atom: {responseAtom.AtomId}");
                    responseAtom.Level3Attempts.Clear();
                    responseAtom.CompletionStatus = "not_started"; // Reset to proper initial state
                }
            }

            return new UnifiedSessionResponse
            {
                SessionId = session.SessionId,
                Status = "paused",
                CurrentAtom = responseAtom,
                CurrentQuestion = responseAtom?.CurrentQuestion,
                Metrics = session.Metrics,
                IsSessionComplete = responseAtom == null,
                NextAction = "session_paused",
                Messages = new List<string> {
                    "Session paused. You can resume anytime to continue with your learning journey."
                }
            };
        }

        /// <summary>
        /// Validate and filter atoms in existing session to remove archived/deleted atoms
        /// This ensures that when resuming sessions, we don't include atoms that have been archived or deleted since the session was created
        /// </summary>
        private async Task<UnifiedReviewSession> ValidateAndFilterSessionAtomsAsync(UnifiedReviewSession session, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Validating {session.AtomProgresses?.Count ?? 0} atoms in session {session.SessionId}");

            if (session.AtomProgresses == null || !session.AtomProgresses.Any())
            {
                context.Logger.LogWarning($"[UnifiedReview] Session {session.SessionId} has no atoms to validate");
                return session;
            }

            var validAtomProgresses = new List<UnifiedAtomProgress>();
            var removedAtomIds = new List<string>();

            foreach (var atomProgress in session.AtomProgresses)
            {
                try
                {
                    // Check if the atom still exists and is not archived/deleted
                    var atomStillValid = await IsAtomValidForReviewAsync(atomProgress.AtomId, session.UserId, context);

                    if (atomStillValid)
                    {
                        validAtomProgresses.Add(atomProgress);
                    }
                    else
                    {
                        removedAtomIds.Add(atomProgress.AtomId);
                        context.Logger.LogInformation($"[UnifiedReview] Removed archived/deleted atom {atomProgress.AtomId} from session");
                    }
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[UnifiedReview] Error validating atom {atomProgress.AtomId}: {ex.Message}");
                    // On error, assume atom is invalid and remove it
                    removedAtomIds.Add(atomProgress.AtomId);
                }
            }

            // Update session with valid atoms
            session.AtomProgresses = validAtomProgresses;

            // Adjust CurrentAtomIndex if necessary
            if (session.CurrentAtomIndex >= validAtomProgresses.Count)
            {
                session.CurrentAtomIndex = Math.Max(0, validAtomProgresses.Count - 1);
                context.Logger.LogInformation($"[UnifiedReview] Adjusted CurrentAtomIndex to {session.CurrentAtomIndex}");
            }

            context.Logger.LogInformation($"[UnifiedReview] Session validation complete: {validAtomProgresses.Count} valid atoms, {removedAtomIds.Count} removed atoms");

            if (removedAtomIds.Any())
            {
                context.Logger.LogInformation($"[UnifiedReview] Removed atoms: {string.Join(", ", removedAtomIds)}");
                // Save the updated session to persist the changes
                await _sessionDataService.UpdateUnifiedSessionAsync(session, context);
            }

            return session;
        }

        /// <summary>
        /// Check if an atom is still valid for review (not archived, not deleted)
        /// </summary>
        private async Task<bool> IsAtomValidForReviewAsync(string atomId, string userId, ILambdaContext context)
        {
            try
            {
                var getItemRequest = new GetItemRequest
                {
                    TableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms",
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["AtomId"] = new AttributeValue { S = atomId }
                    },
                    ProjectionExpression = "AtomId, UserId, IsArchived, IsDeleted"
                };

                var response = await _dynamoDbClient.GetItemAsync(getItemRequest);

                if (!response.Item.Any())
                {
                    context.Logger.LogInformation($"[UnifiedReview] Atom {atomId} not found in database");
                    return false;
                }

                // Check if atom belongs to the user
                if (!response.Item.ContainsKey("UserId") || response.Item["UserId"].S != userId)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Atom {atomId} does not belong to user {userId}");
                    return false;
                }

                // Check if atom is archived
                if (response.Item.ContainsKey("IsArchived") && response.Item["IsArchived"].BOOL == true)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Atom {atomId} is archived");
                    return false;
                }

                // Check if atom is deleted
                if (response.Item.ContainsKey("IsDeleted") && response.Item["IsDeleted"].BOOL == true)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Atom {atomId} is deleted");
                    return false;
                }

                return true;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error checking atom validity for {atomId}: {ex.Message}");
                return false;
            }
        }
    }

    /// <summary>
    /// Response model from Python Lambda functions (moved from IPythonLambdaQuestionService)
    /// </summary>
    public class PythonLambdaQuestionResponse
    {
        public bool Success { get; set; }
        public string ErrorMessage { get; set; }
        public object QuestionData { get; set; }
        public string QuestionType { get; set; }
        public string CorrectAnswer { get; set; }
        public string QuestionText { get; set; }
        public string QuestionId { get; set; }
    }

    /// <summary>
    /// Represents today's review status for an atom
    /// </summary>
    public class TodayReviewStatus
    {
        /// <summary>
        /// Status of today's review: "not_reviewed", "completed", "failed", "reviewed"
        /// </summary>
        public string Status { get; set; }

        /// <summary>
        /// Whether the atom was completed today
        /// </summary>
        public bool IsCompleted { get; set; }

        /// <summary>
        /// If failed, which level it failed at (1, 2, or 3)
        /// </summary>
        public int? FailedAtLevel { get; set; }
    }
}
