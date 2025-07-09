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
        private readonly IPythonLambdaQuestionService _pythonLambdaQuestionService;
        private readonly IUnifiedSessionQuestionService _questionService;

        public UnifiedReviewOrchestrationService(
            IAmazonDynamoDB dynamoDbClient,
            IUnifiedSessionDataService sessionDataService,
            IUnifiedQuestionGenerationService questionGenerationService,
            IUnifiedEvaluationService evaluationService,
            INoteRepository noteRepository,
            HttpClient httpClient,
            IPythonLambdaQuestionService pythonLambdaQuestionService,
            IUnifiedSessionQuestionService questionService)
        {
            _dynamoDbClient = dynamoDbClient;
            _sessionDataService = sessionDataService;
            _questionGenerationService = questionGenerationService;
            _evaluationService = evaluationService;
            _noteRepository = noteRepository;
            _httpClient = httpClient;
            _pythonLambdaQuestionService = pythonLambdaQuestionService;
            _questionService = questionService;
            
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

                    // Validate existing session is still valid
                    if (existingSession.Status == "active" && existingSession.AtomProgresses?.Count > 0)
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Reusing existing valid session: {existingSession.SessionId}");

                        // Update last activity time to show session is being accessed
                        existingSession.LastActivityTime = DateTime.UtcNow;
                        await _sessionDataService.UpdateUnifiedSessionAsync(existingSession, context);

                        // Return existing session data in the expected format
                        var currentAtom = existingSession.AtomProgresses?.FirstOrDefault(a => !a.IsCompleted);
                        var existingNextAction = currentAtom != null ? "generate_question" : "session_complete";
                        var existingStatusMessage = currentAtom != null
                            ? $"Continuing existing session with {existingSession.AtomProgresses.Count(a => !a.IsCompleted)} atoms remaining"
                            : "Session completed - all atoms reviewed";

                        return new UnifiedSessionResponse
                        {
                            SessionId = existingSession.SessionId,
                            Status = existingSession.Status,
                            CurrentAtom = currentAtom,
                            CurrentQuestion = null, // No automatic question generation
                            Metrics = existingSession.Metrics,
                            IsSessionComplete = currentAtom == null,
                            NextAction = existingNextAction,
                            Messages = new List<string> { existingStatusMessage },
                            AllAtoms = existingSession.AtomProgresses
                        };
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
                        AllAtoms = new List<UnifiedAtomProgress>() // Empty list when no atoms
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
                    TTL = ((DateTimeOffset)currentTime.AddDays(7)).ToUnixTimeSeconds() // 7 day TTL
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
                    AllAtoms = session.AtomProgresses // Include all atoms in the session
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
        /// Find existing active session for today for a user
        /// Enforces "1 session per day per user" rule
        /// Enhanced with comprehensive logging for debugging
        /// </summary>
        private async Task<UnifiedReviewSession> FindTodaysActiveSessionAsync(string userId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedReview] === SESSION DEDUPLICATION CHECK ===");
                context.Logger.LogInformation($"[UnifiedReview] Looking for existing session for user: {userId}");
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
                    // Log all sessions found for debugging
                    foreach (var session in todaySessions)
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Session found: {session.SessionId} | Status: {session.Status} | Created: {session.StartTime:yyyy-MM-dd HH:mm:ss} | Atoms: {session.AtomProgresses?.Count ?? 0}");
                    }

                    // Return the first active session found for today
                    var activeSession = todaySessions.FirstOrDefault(s => s.Status == "active");
                    if (activeSession != null)
                    {
                        context.Logger.LogInformation($"[UnifiedReview] ✅ FOUND EXISTING ACTIVE SESSION: {activeSession.SessionId}");
                        context.Logger.LogInformation($"[UnifiedReview] Session details: Created={activeSession.StartTime:yyyy-MM-dd HH:mm:ss}, Atoms={activeSession.AtomProgresses?.Count ?? 0}, Status={activeSession.Status}");
                        context.Logger.LogInformation($"[UnifiedReview] === REUSING EXISTING SESSION ===");
                        return activeSession;
                    }
                    else
                    {
                        context.Logger.LogInformation($"[UnifiedReview] Found {todaySessions.Count} sessions for today, but none are active");
                        foreach (var inactiveSession in todaySessions)
                        {
                            context.Logger.LogInformation($"[UnifiedReview] Inactive session: {inactiveSession.SessionId} (Status: {inactiveSession.Status})");
                        }
                    }
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedReview] ❌ NO SESSIONS FOUND FOR TODAY");
                    context.Logger.LogInformation($"[UnifiedReview] === WILL CREATE NEW SESSION ===");
                }

                return null;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] ❌ ERROR during session deduplication check: {ex.Message}");
                context.Logger.LogError($"[UnifiedReview] Exception details: {ex}");
                context.Logger.LogError($"[UnifiedReview] Stack trace: {ex.StackTrace}");

                // If we can't check for existing sessions, allow new session creation
                // This ensures the system remains functional even if the query fails
                context.Logger.LogWarning($"[UnifiedReview] === ALLOWING NEW SESSION DUE TO QUERY ERROR ===");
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
                        AllAtoms = new List<UnifiedAtomProgress>() // Empty list when session not found
                    };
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
                        AllAtoms = session.AtomProgresses // Include all atoms even when completed
                    };
                }

                // Get current atom and question
                var currentAtom = session.AtomProgresses[session.CurrentAtomIndex];

                // No automatic question generation - all questions must be generated via GenerateQuestionHandler
                string nextAction;
                string message;

                if (currentAtom.CurrentQuestion == null)
                {
                    if (currentAtom.CurrentLevel == 1)
                    {
                        nextAction = "select_question_type";
                        message = $"Please select a question type for Level {currentAtom.CurrentLevel}";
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
                    AllAtoms = session.AtomProgresses // Include all atoms in the session
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting session state: {ex.Message}");
                throw;
            }
        }



        // GenerateLevel1QuestionWithTypeAsync method removed - use GenerateAndStoreQuestionAsync instead

        /// <summary>
        /// Generate and store a question for any level in the session
        /// Calls appropriate Python Lambda function and stores results in both session data and DynamoDB
        /// </summary>
        public async Task<UnifiedSessionResponse> GenerateAndStoreQuestionAsync(
            string sessionId,
            string atomId,
            int level,
            string questionType,
            ILambdaContext context)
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
                        Messages = new List<string> { "Session not found" }
                    };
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

                    var existingUnifiedQuestion = ConvertToUnifiedQuestionData(shouldGenerateNewQuestion.ExistingQuestion);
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
                        Messages = new List<string> { "Question already exists" },
                        AllAtoms = session.AtomProgresses
                    };
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedReview] {shouldGenerateNewQuestion.Reason}");
                    // Continue to generate new question
                }

                // Step 5: Call appropriate Python Lambda function based on level
                PythonLambdaQuestionResponse pythonResponse;
                string actualQuestionType = questionType;

                switch (level)
                {
                    case 1:
                        // Level 1: Enhanced retry logic with question variation
                        actualQuestionType = !string.IsNullOrEmpty(questionType) ? questionType : "multiple_choice";
                        var level1Request = CreateEnhancedLevel1Request(
                            atomId, currentAtom, actualQuestionType, context);
                        pythonResponse = await _pythonLambdaQuestionService.GenerateLevel1QuestionAsync(level1Request, context);
                        break;

                    case 2:
                        // Level 2: Always expression type
                        actualQuestionType = "expression";
                        var level2Request = new Level2QuestionRequest
                        {
                            AtomId = atomId,
                            NoteParagraph = currentAtom.Content,
                            LastQuestionStyle = GetLastQuestionType(currentAtom, level)
                        };
                        pythonResponse = await _pythonLambdaQuestionService.GenerateLevel2QuestionAsync(level2Request, context);
                        break;

                    case 3:
                        // Level 3: Always application type
                        actualQuestionType = "application";
                        var level3Request = new Level3QuestionRequest
                        {
                            AtomContent = currentAtom.Content,
                            Context = currentAtom.Content,
                            QuestionType = "application",
                            DifficultyLevel = "intermediate",
                            IndustryFocus = "general",
                            IncludeRealWorld = true,
                            MultiStep = false
                        };
                        pythonResponse = await _pythonLambdaQuestionService.GenerateLevel3QuestionAsync(level3Request, context);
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
                    GeneratedAt = DateTime.UtcNow,
                    Metadata = new Dictionary<string, object>
                    {
                        { "source", $"Level{level}QuestionGenerationFunction" },
                        { "pythonLambdaResponse", pythonResponse.QuestionData }
                    }
                };

                // Parse additional fields based on level
                if (level == 1 && pythonResponse.QuestionData != null)
                {
                    var questionElement = (JsonElement)pythonResponse.QuestionData;
                    if (questionElement.TryGetProperty("options", out var optionsElement))
                    {
                        unifiedQuestion.Options = JsonHelper.Deserialize<List<string>>(optionsElement.GetRawText());
                    }
                    if (questionElement.TryGetProperty("hint", out var hintElement))
                    {
                        unifiedQuestion.Hints = new List<string> { hintElement.GetString() };
                    }
                    if (questionElement.TryGetProperty("front", out var frontElement))
                    {
                        unifiedQuestion.Question = frontElement.GetString();
                    }
                    if (questionElement.TryGetProperty("back", out var backElement))
                    {
                        unifiedQuestion.CorrectAnswer = backElement.GetString();
                    }
                }

                // Step 8: Store question in DynamoDB with retry context
                var currentAttemptNumber = GetCurrentAttemptNumber(currentAtom, level);
                var isRetryAttempt = level == 1 && currentAttemptNumber >= 2;

                var dbQuestion = new UnifiedSessionQuestion
                {
                    SessionId = sessionId,
                    AtomId = atomId,
                    Level = level,
                    QuestionId = unifiedQuestion.QuestionId,
                    QuestionType = actualQuestionType,
                    QuestionContent = unifiedQuestion.Question,
                    CorrectAnswer = unifiedQuestion.CorrectAnswer,
                    QuestionData = JsonHelper.Serialize(pythonResponse.QuestionData),
                    GeneratedAt = DateTime.UtcNow,
                    UserId = session.UserId,
                    GeneratedBy = $"Level{level}QuestionGenerationFunction",
                    IsAnswered = false
                };

                // Store the question (this will overwrite any existing question for this session/atom/level)
                var storeSuccess = await _questionService.StoreQuestionAsync(dbQuestion, context);
                if (!storeSuccess)
                {
                    context.Logger.LogError($"[UnifiedReview] Failed to store question in DynamoDB");
                    return new UnifiedSessionResponse
                    {
                        Status = "error",
                        IsSessionComplete = false,
                        NextAction = "session_error",
                        Messages = new List<string> { "Failed to store question" }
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
                currentAtom.CurrentQuestion = unifiedQuestion;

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
                    Messages = new List<string> { successMessage },
                    AllAtoms = session.AtomProgresses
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
        private UnifiedQuestionData ConvertToUnifiedQuestionData(UnifiedSessionQuestion dbQuestion)
        {
            var unifiedQuestion = new UnifiedQuestionData
            {
                QuestionId = dbQuestion.QuestionId,
                AtomId = dbQuestion.AtomId,
                Level = dbQuestion.Level,
                QuestionType = dbQuestion.QuestionType,
                Question = dbQuestion.QuestionContent,
                CorrectAnswer = dbQuestion.CorrectAnswer,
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

                    unifiedQuestion.Metadata["originalQuestionData"] = questionElement;
                }
                catch (Exception)
                {
                    // If parsing fails, just use the basic question data
                }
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
                    currentAtom.CurrentQuestion = ConvertToUnifiedQuestionData(questionResult.Question);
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
                    return await CompleteAtomAsync(session, currentAtom, evaluation, context);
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
                AllAtoms = session.AtomProgresses // Include all atoms in the session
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
                AllAtoms = session.AtomProgresses // Include all atoms in the session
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

            context.Logger.LogInformation($"[UnifiedReview] Completed atom {currentAtom.AtomId} at level {currentAtom.CurrentLevel}");

            return await MoveToNextAtomAsync(session, context);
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

            context.Logger.LogInformation($"[UnifiedReview] Failed atom {currentAtom.AtomId} at level {currentAtom.CurrentLevel}");

            return await MoveToNextAtomAsync(session, context);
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
            ILambdaContext context)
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
                AllAtoms = session.AtomProgresses // Include all atoms in the session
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
                    Messages = new List<string> { "Session completed successfully!" },
                    AllAtoms = session.AtomProgresses // Include all atoms even when session is completed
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
                        return "fail_atom";
                    }

                case 2:
                case 3:
                    // Level 2 & 3: Single attempt only
                    return "fail_atom";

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
                   atomProgress.FinalScore >= 80;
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
        /// Get atoms for unified review using priority algorithm
        /// Shared method used by both GetTodayReviewAtomsHandler (read-only) and StartUnifiedSessionAsync (session creation)
        /// Implements the core priority calculation logic from GetDueReviewsHandler and ThreeLevelReviewService
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewAsync(string userId, int maxAtoms, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedReview] Getting atoms for unified review for user: {userId}, limit: {maxAtoms}");

            try
            {
                // Load atoms from database using the session data service  
                var allAtoms = await _sessionDataService.LoadAtomsForReviewAsync(userId, maxAtoms * 4, context);

                if (!allAtoms.Any())
                {
                    context.Logger.LogWarning($"[UnifiedReview] No atoms found for user: {userId}");
                    return new List<UnifiedAtomForReview>();
                }

                // Filter out atoms that have been reviewed today (embedded logic from ThreeLevelReviewService)
                var currentDate = DateTime.UtcNow;
                var todayDateString = currentDate.ToString("yyyy-MM-dd");

                var unreviewedAtoms = allAtoms.Where(atom =>
                    string.IsNullOrEmpty(atom.LastReviewDate) ||
                    !atom.LastReviewDate.StartsWith(todayDateString)
                ).ToList();

                context.Logger.LogInformation($"[UnifiedReview] Filtered to {unreviewedAtoms.Count} atoms not reviewed today");

                // Calculate priorities for unreviewed atoms (embedded from PriorityCalculationService)
                foreach (var atom in unreviewedAtoms)
                {
                    atom.Priority = CalculateAtomPriority(atom, context);
                }

                // Sort by priority (highest first) and take the requested number
                var sortedAtoms = unreviewedAtoms
                    .OrderByDescending(a => a.Priority)
                    .Take(maxAtoms)
                    .ToList();

                context.Logger.LogInformation($"[UnifiedReview] Selected {sortedAtoms.Count} atoms for unified review");
                return sortedAtoms;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error getting atoms for review: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Generate unified question for any level - delegates to appropriate service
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
                        return await _questionGenerationService.GenerateLevel3QuestionAsync(
                            atomId, atomContent, noteId, lastQuestionType,
                            settings.PreferredDifficultyLevel, settings.UseRAGContext, context);

                    default:
                        throw new ArgumentException($"Invalid level: {level}");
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
        /// Create enhanced Level 1 question request with retry and variation logic
        /// Includes previous question information to ensure variety and avoid repetition across ALL attempts
        /// </summary>
        private Level1QuestionRequest CreateEnhancedLevel1Request(
            string atomId,
            UnifiedAtomProgress currentAtom,
            string requestedQuestionType,
            ILambdaContext context)
        {
            var currentAttemptNumber = GetCurrentAttemptNumber(currentAtom, 1);
            var lastQuestionType = GetLastQuestionType(currentAtom, 1);
            var allPreviousQuestionTypes = currentAtom.Level1Attempts.Select(a => a.QuestionType).ToList();
            var hasUsedRequestedTypeBefore = allPreviousQuestionTypes.Any(qt =>
                qt.Equals(requestedQuestionType, StringComparison.OrdinalIgnoreCase));

            context.Logger.LogInformation($"[UnifiedReview] Creating Level 1 request - Attempt: {currentAttemptNumber}, RequestedType: {requestedQuestionType}, LastType: {lastQuestionType}");
            context.Logger.LogInformation($"[UnifiedReview] All previous types: [{string.Join(", ", allPreviousQuestionTypes)}], HasUsedBefore: {hasUsedRequestedTypeBefore}");

            // Enhanced request with comprehensive retry context
            var request = new Level1QuestionRequest
            {
                AtomId = atomId,
                Content = currentAtom.Content,
                Level = 1,
                PreferredQuestionTypes = new[] { requestedQuestionType },
                LastQuestionType = lastQuestionType,
                AvoidRepetition = true
            };

            // Add retry-specific enhancements for attempts 2-3
            if (currentAttemptNumber >= 2)
            {
                context.Logger.LogInformation($"[UnifiedReview] Retry attempt {currentAttemptNumber} - requesting enhanced variation");

                if (hasUsedRequestedTypeBefore)
                {
                    context.Logger.LogInformation($"[UnifiedReview] Question type '{requestedQuestionType}' was used in previous attempt - requesting maximum variation");
                    // For same type as previous attempts, we need maximum variation
                    // The Python Lambda should generate completely different:
                    // 1. Question wording and structure
                    // 2. Answer options (for multiple choice)
                    // 3. Question focus/angle while covering same content
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedReview] Question type '{requestedQuestionType}' is new for this atom - generating fresh question");
                    // For new question types, standard generation is sufficient
                }

                request.AvoidRepetition = true;
            }

            return request;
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

        /// <summary>
        /// Calculate atom priority - embedded from PriorityCalculationService
        /// Priority = elapsed_time * level_priority * performance_factor * difficulty_factor * importance_factor
        /// </summary>
        public double CalculateAtomPriority(UnifiedAtomForReview atom, ILambdaContext context)
        {
            try
            {
                var currentDate = DateTime.UtcNow;
                const int maxInterval = 14; // Maximum interval in days before applying boost

                // Parse last review date (embedded from PriorityCalculationService)
                DateTime lastReviewDate;
                if (string.IsNullOrEmpty(atom.LastReviewDate) || !DateTime.TryParse(atom.LastReviewDate, out lastReviewDate))
                {
                    lastReviewDate = DateTime.MinValue; // Never reviewed
                }

                // Calculate elapsed time factor
                var elapsedTime = CalculateElapsedTimeFactor(lastReviewDate, currentDate);

                // Get level priority (embedded from PriorityCalculationService)
                var levelPriority = GetLevelPriority(atom.CurrentLevel);

                // Calculate performance factor (embedded from PriorityCalculationService)
                var performanceFactor = CalculatePerformanceFactor(atom);

                // Calculate difficulty factor using actual atom difficulty score
                // Normalize DifficultyScore from 1.0-5.0 scale to 0-1 scale
                var normalizedDifficulty = NormalizeScore(atom.DifficultyScore, 1.0, 5.0);
                var difficultyFactor = CalculateDifficultyFactor(normalizedDifficulty);

                // Calculate importance factor using actual atom importance score
                // Normalize ImportanceScore from 1.0-5.0 scale to 0-1 scale
                var normalizedImportance = NormalizeScore(atom.ImportanceScore, 1.0, 5.0);
                var importanceFactor = CalculateImportanceFactor(normalizedImportance);

                // Calculate base priority with all factors
                var priority = elapsedTime * levelPriority * performanceFactor * difficultyFactor * importanceFactor;

                // Apply boost for atoms delayed beyond maxInterval (embedded logic)
                var daysSinceLastReview = (currentDate - lastReviewDate).TotalDays;
                if (daysSinceLastReview > maxInterval)
                {
                    var boostFactor = 1.0 + (daysSinceLastReview - maxInterval) * 0.1; // 10% boost per day beyond maxInterval
                    priority *= boostFactor;
                }

                // Ensure priority is non-negative
                priority = Math.Max(0, priority);

                context.Logger.LogInformation($"[UnifiedReview] Calculated priority for atom {atom.AtomId}: {priority:F3} " +
                    $"(elapsed: {elapsedTime:F2}, level: {levelPriority:F2}, performance: {performanceFactor:F2}, " +
                    $"difficulty: {difficultyFactor:F2} [raw:{atom.DifficultyScore}→{normalizedDifficulty:F2}], " +
                    $"importance: {importanceFactor:F2} [raw:{atom.ImportanceScore}→{normalizedImportance:F2}])");

                return priority;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedReview] Error calculating priority for atom {atom.AtomId}: {ex.Message}");
                return 0.5; // Default priority
            }
        }

        // Private helper methods for priority calculation - embedded from PriorityCalculationService

        /// <summary>
        /// Calculate elapsed time factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculateElapsedTimeFactor(DateTime lastReviewDate, DateTime currentDate)
        {
            if (lastReviewDate == DateTime.MinValue)
            {
                return 10.0; // High priority for never-reviewed atoms
            }

            var daysSinceLastReview = (currentDate - lastReviewDate).TotalDays;

            // Exponential growth with base 1.2 (embedded logic)
            return Math.Pow(1.2, daysSinceLastReview);
        }

        /// <summary>
        /// Get level priority - embedded from PriorityCalculationService
        /// </summary>
        private double GetLevelPriority(int level)
        {
            return level switch
            {
                1 => 1.0,  // Level 1: Base priority
                2 => 1.2,  // Level 2: 20% higher priority
                3 => 1.5,  // Level 3: 50% higher priority
                _ => 1.0   // Default
            };
        }

        /// <summary>
        /// Calculate performance factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculatePerformanceFactor(UnifiedAtomForReview atom)
        {
            switch (atom.CurrentLevel)
            {
                case 1:
                    return CalculateLevel1PerformanceFactor(atom.Level1AttemptCount);
                case 2:
                    return atom.Level2Mastery > 0
                        ? CalculateLevel2PerformanceFactor(atom.Level2Mastery)
                        : CalculateLevel1PerformanceFactor(atom.Level1AttemptCount);
                case 3:
                    return atom.Level3Mastery > 0
                        ? CalculateLevel3PerformanceFactor(atom.Level3Mastery)
                        : atom.Level2Mastery > 0
                            ? CalculateLevel2PerformanceFactor(atom.Level2Mastery)
                            : CalculateLevel1PerformanceFactor(atom.Level1AttemptCount);
                default:
                    return 1.0;
            }
        }

        /// <summary>
        /// Calculate Level 1 performance factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculateLevel1PerformanceFactor(int attemptsUsed)
        {
            return attemptsUsed switch
            {
                0 => 1.0,  // No attempts yet
                1 => 0.8,  // Passed on first attempt (lower priority)
                2 => 1.2,  // Needed 2 attempts (higher priority)
                3 => 1.5,  // Needed all 3 attempts (highest priority)
                _ => 1.5   // More than 3 attempts (highest priority)
            };
        }

        /// <summary>
        /// Calculate Level 2 performance factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculateLevel2PerformanceFactor(double mastery)
        {
            if (mastery >= 0.9) return 0.7;  // Excellent mastery (lower priority)
            if (mastery >= 0.8) return 0.9;  // Good mastery
            if (mastery >= 0.7) return 1.1;  // Fair mastery
            if (mastery >= 0.6) return 1.3;  // Poor mastery (higher priority)
            return 1.5; // Very poor mastery (highest priority)
        }

        /// <summary>
        /// Calculate Level 3 performance factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculateLevel3PerformanceFactor(double mastery)
        {
            if (mastery >= 0.9) return 0.6;  // Excellent mastery (lowest priority)
            if (mastery >= 0.8) return 0.8;  // Good mastery
            if (mastery >= 0.7) return 1.0;  // Fair mastery
            if (mastery >= 0.6) return 1.2;  // Poor mastery (higher priority)
            return 1.4; // Very poor mastery (highest priority)
        }

        /// <summary>
        /// Calculate difficulty factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculateDifficultyFactor(double difficultyScore)
        {
            // Higher difficulty = higher priority for review
            return 0.8 + (difficultyScore * 0.4); // Range: 0.8 to 1.2
        }

        /// <summary>
        /// Calculate importance factor - embedded from PriorityCalculationService
        /// </summary>
        private double CalculateImportanceFactor(double importanceScore)
        {
            // Higher importance = higher priority for review
            return 0.9 + (importanceScore * 0.2); // Range: 0.9 to 1.1
        }

        /// <summary>
        /// Normalize score from 1.0-5.0 scale to 0-1 scale with validation
        /// </summary>
        private double NormalizeScore(double rawScore, double minRaw = 1.0, double maxRaw = 5.0)
        {
            // Handle edge cases
            if (rawScore < minRaw) rawScore = minRaw;
            if (rawScore > maxRaw) rawScore = maxRaw;

            // Normalize to 0-1 scale
            return (rawScore - minRaw) / (maxRaw - minRaw);
        }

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
    }
}
