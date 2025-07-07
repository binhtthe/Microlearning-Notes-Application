using Amazon.DynamoDBv2;
using Amazon.Lambda.Core;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using ReviewSystemFunction.Services.Level1;
using ReviewSystemFunction.Services.Level2;
using ReviewSystemFunction.Services.Level3;
using ReviewSystemFunction.Handlers.Level1;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Orchestration service that routes atoms to the appropriate level service
    /// based on their progression status
    /// </summary>
    public class UnifiedReviewOrchestrationService : IUnifiedReviewOrchestrationService
    {
        private readonly IAtomLevelProgressionService _progressionService;
        private readonly ILevel1ReviewSessionService _level1Service;
        private readonly ILevel2ReviewSessionService _level2Service;
        private readonly ILevel3ReviewSessionService _level3Service;
        private readonly Level1ReviewSessionHandler _level1Handler;
        private readonly IAtomRepository _atomRepository;
        private readonly IAmazonDynamoDB _dynamoDbClient;

        public UnifiedReviewOrchestrationService(
            IAtomLevelProgressionService progressionService,
            ILevel1ReviewSessionService level1Service,
            ILevel2ReviewSessionService level2Service,
            ILevel3ReviewSessionService level3Service,
            Level1ReviewSessionHandler level1Handler,
            IAtomRepository atomRepository,
            IAmazonDynamoDB dynamoDbClient)
        {
            _progressionService = progressionService ?? throw new ArgumentNullException(nameof(progressionService));
            _level1Service = level1Service ?? throw new ArgumentNullException(nameof(level1Service));
            _level2Service = level2Service ?? throw new ArgumentNullException(nameof(level2Service));
            _level3Service = level3Service ?? throw new ArgumentNullException(nameof(level3Service));
            _level1Handler = level1Handler ?? throw new ArgumentNullException(nameof(level1Handler));
            _atomRepository = atomRepository ?? throw new ArgumentNullException(nameof(atomRepository));
            _dynamoDbClient = dynamoDbClient ?? throw new ArgumentNullException(nameof(dynamoDbClient));
        }

        /// <summary>
        /// Gets the next question for an atom, routing to the appropriate level service
        /// </summary>
        public async Task<UnifiedQuestionResponse> GetNextQuestionAsync(
            string sessionId,
            string atomId,
            ILambdaContext context,
            string userId = null)
        {
            context.Logger.LogInformation($"[UnifiedOrchestration] Getting next question for atom: {atomId}");

            // Determine which level this atom should be reviewed at
            var progression = await _progressionService.DetermineReviewLevelAsync(atomId, context);

            if (progression.ProgressionStatus == AtomProgressionStatus.AllLevelsCompleted)
            {
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 3,
                    HasQuestion = false,
                    Message = "This atom has been mastered at all levels!",
                    NextAction = "atom_completed"
                };
            }

            if (progression.ProgressionStatus == AtomProgressionStatus.WaitingForRetry)
            {
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = progression.CurrentReviewLevel,
                    HasQuestion = false,
                    Message = $"This atom is waiting for retry at Level {progression.CurrentReviewLevel}. Please try again later.",
                    NextAction = "wait_for_retry"
                };
            }

            // Route to appropriate level service
            switch (progression.CurrentReviewLevel)
            {
                case 1:
                    return await GetLevel1QuestionAsync(sessionId, atomId, context);

                case 2:
                    return await GetLevel2QuestionAsync(sessionId, atomId, context);

                case 3:
                    return await GetLevel3QuestionAsync(sessionId, atomId, userId, context);

                default:
                    throw new InvalidOperationException($"Invalid review level: {progression.CurrentReviewLevel}");
            }
        }

        /// <summary>
        /// Gets the next question for an atom with specific question type preference (Level 1 only)
        /// </summary>
        public async Task<UnifiedQuestionResponse> GetNextQuestionAsync(
            string sessionId,
            string atomId,
            string questionType,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedOrchestration] Getting next question for atom: {atomId} with question type: {questionType}");

            // Determine which level this atom should be reviewed at
            var progression = await _progressionService.DetermineReviewLevelAsync(atomId, context);

            if (progression.ProgressionStatus == AtomProgressionStatus.AllLevelsCompleted)
            {
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 3,
                    HasQuestion = false,
                    Message = "This atom has been mastered at all levels!",
                    NextAction = "atom_completed"
                };
            }

            if (progression.ProgressionStatus == AtomProgressionStatus.WaitingForRetry)
            {
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = progression.CurrentReviewLevel,
                    HasQuestion = false,
                    Message = $"This atom is waiting for retry at Level {progression.CurrentReviewLevel}. Please try again later.",
                    NextAction = "wait_for_retry"
                };
            }

            // Only Level 1 supports specific question types for now
            if (progression.CurrentReviewLevel == 1)
            {
                return await GetLevel1QuestionAsync(sessionId, atomId, questionType, context);
            }
            else
            {
                // For other levels, fall back to regular question generation
                context.Logger.LogWarning($"[UnifiedOrchestration] Question type preference not supported for Level {progression.CurrentReviewLevel}, using default generation");
                return await GetNextQuestionAsync(sessionId, atomId, context);
            }
        }

        /// <summary>
        /// Submits a response for an atom, routing to the appropriate level service
        /// </summary>
        public async Task<UnifiedSubmissionResponse> SubmitResponseAsync(
            string sessionId,
            UnifiedSubmissionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedOrchestration] Submitting response for atom: {request.AtomId} at level: {request.ReviewLevel}");

            // Route to appropriate level service based on the review level
            switch (request.ReviewLevel)
            {
                case 1:
                    return await SubmitLevel1ResponseAsync(sessionId, request, context);

                case 2:
                    return await SubmitLevel2ResponseAsync(sessionId, request, context);

                case 3:
                    return await SubmitLevel3ResponseAsync(sessionId, request, context);

                default:
                    throw new InvalidOperationException($"Invalid review level: {request.ReviewLevel}");
            }
        }

        /// <summary>
        /// Determines the next atom and level for review in a session
        /// </summary>
        public async Task<NextAtomRecommendation> GetNextAtomRecommendationAsync(
            string sessionId,
            string currentAtomId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedOrchestration] Getting next atom recommendation after: {currentAtomId}");

            try
            {
                // Get the unified session to find the next atom
                var session = await GetUnifiedSessionFromDbAsync(sessionId, context);
                if (session == null)
                {
                    return new NextAtomRecommendation
                    {
                        HasNextAtom = false,
                        NextAtomId = null,
                        NextReviewLevel = 1,
                        Message = "Session not found"
                    };
                }

                // Find current atom index
                var currentIndex = session.AtomsToReview.IndexOf(currentAtomId);
                if (currentIndex == -1)
                {
                    context.Logger.LogWarning($"[UnifiedOrchestration] Current atom {currentAtomId} not found in session");
                    currentIndex = session.CurrentAtomIndex;
                }

                // Get next atom
                var nextIndex = currentIndex + 1;
                if (nextIndex >= session.AtomsToReview.Count)
                {
                    return new NextAtomRecommendation
                    {
                        HasNextAtom = false,
                        NextAtomId = null,
                        NextReviewLevel = 1,
                        Message = "No more atoms in session"
                    };
                }

                var nextAtomId = session.AtomsToReview[nextIndex];

                // Determine the appropriate level for the next atom
                var progression = await _progressionService.DetermineReviewLevelAsync(nextAtomId, context);

                return new NextAtomRecommendation
                {
                    HasNextAtom = true,
                    NextAtomId = nextAtomId,
                    NextReviewLevel = progression.CurrentReviewLevel,
                    Message = $"Next atom ready for Level {progression.CurrentReviewLevel}"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedOrchestration] Error getting next atom recommendation: {ex.Message}");
                return new NextAtomRecommendation
                {
                    HasNextAtom = false,
                    NextAtomId = null,
                    NextReviewLevel = 1,
                    Message = "Error determining next atom"
                };
            }
        }

        private async Task<UnifiedQuestionResponse> GetLevel1QuestionAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedOrchestration] Generating Level 1 question for atom: {atomId} using Level1Service");

                // Use the existing Level 1 service to generate questions
                // Create preferences for question generation
                var preferences = new Level1QuestionPreferencesRequest
                {
                    SessionId = sessionId,
                    PreferredQuestionTypes = new List<string>(), // Let the service choose
                    ShowHints = true
                };

                // Call the Level 1 handler to generate the question
                var level1Question = await _level1Handler.GetLevel1QuestionAsync(sessionId, atomId, preferences, context);

                // Get current attempt count for this atom in this session
                var currentAttemptCount = await GetCurrentAttemptCountAsync(sessionId, atomId, context);

                // Convert Level1QuestionResponse to UnifiedQuestionResponse
                var questionData = new LevelQuestionData
                {
                    Level = 1,
                    AtomId = atomId,
                    QuestionType = level1Question.QuestionType,
                    Question = level1Question.QuestionText,
                    CorrectAnswer = level1Question.CorrectAnswer,
                    Options = level1Question.Options ?? new List<string>(),
                    Hint = level1Question.Hint,
                    Guidance = level1Question.Explanation,
                    Front = level1Question.QuestionType == "flashcard" ? level1Question.QuestionText : null,
                    Back = level1Question.QuestionType == "flashcard" ? level1Question.CorrectAnswer : null,
                    AttemptNumber = currentAttemptCount + 1,
                    MaxAttempts = 3
                };

                // Add pairs for matching questions
                if (level1Question.QuestionType == "matching" && level1Question.Pairs != null)
                {
                    questionData.Pairs = level1Question.Pairs;
                }

                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 1,
                    HasQuestion = true,
                    QuestionData = questionData,
                    Message = $"Level 1 {level1Question.QuestionType} question generated",
                    NextAction = "answer_question"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedOrchestration] Error getting Level 1 question: {ex.Message}");
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 1,
                    HasQuestion = false,
                    Message = "Error generating Level 1 question",
                    NextAction = "error"
                };
            }
        }

        private async Task<UnifiedQuestionResponse> GetLevel1QuestionAsync(string sessionId, string atomId, string questionType, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedOrchestration] Generating Level 1 question for atom: {atomId} with question type: {questionType} using Level1Service");

                // Store user's preferred question type for this atom in this session
                // This will be used for retry attempts to maintain consistency
                await _level1Service.StoreUserPreferredQuestionTypeAsync(sessionId, atomId, questionType, context);
                context.Logger.LogInformation($"[UnifiedOrchestration] Stored user preferred question type '{questionType}' for atom {atomId}");

                // Use the existing Level 1 service to generate questions with specific type preference
                // Create preferences for question generation with the specified question type
                var preferences = new Level1QuestionPreferencesRequest
                {
                    SessionId = sessionId,
                    PreferredQuestionTypes = new List<string> { questionType }, // Use the specified question type
                    ShowHints = true
                };

                // Call the Level 1 handler to generate the question
                var level1Question = await _level1Handler.GetLevel1QuestionAsync(sessionId, atomId, preferences, context);

                // Get current attempt count for this atom in this session
                var currentAttemptCount = await GetCurrentAttemptCountAsync(sessionId, atomId, context);

                // Convert Level1QuestionResponse to UnifiedQuestionResponse
                var questionData = new LevelQuestionData
                {
                    Level = 1,
                    AtomId = atomId,
                    QuestionType = level1Question.QuestionType,
                    Question = level1Question.QuestionText,
                    CorrectAnswer = level1Question.CorrectAnswer,
                    Options = level1Question.Options ?? new List<string>(),
                    Hint = level1Question.Hint,
                    Guidance = level1Question.Explanation,
                    Front = level1Question.QuestionType == "flashcard" ? level1Question.QuestionText : null,
                    Back = level1Question.QuestionType == "flashcard" ? level1Question.CorrectAnswer : null,
                    AttemptNumber = currentAttemptCount + 1,
                    MaxAttempts = 3
                };

                // Add pairs for matching questions
                if (level1Question.QuestionType == "matching" && level1Question.Pairs != null)
                {
                    questionData.Pairs = level1Question.Pairs;
                }

                // CRITICAL FIX: Store the question data for later evaluation to prevent question/answer mismatch
                try
                {
                    await _level1Service.StoreCurrentQuestionAsync(sessionId, atomId, questionData, context);
                    context.Logger.LogInformation($"[UnifiedOrchestration] Stored question data for atom {atomId} to prevent evaluation mismatch");
                }
                catch (Exception ex)
                {
                    context.Logger.LogError($"[UnifiedOrchestration] Failed to store question data for atom {atomId}: {ex.Message}");
                    // Continue anyway - this is not critical enough to fail the entire operation
                }

                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 1,
                    HasQuestion = true,
                    QuestionData = questionData,
                    Message = $"Level 1 {level1Question.QuestionType} question generated",
                    NextAction = "answer_question"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedOrchestration] Error getting Level 1 question with type {questionType}: {ex.Message}");
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 1,
                    HasQuestion = false,
                    Message = $"Error generating Level 1 {questionType} question",
                    NextAction = "error"
                };
            }
        }

        private async Task<UnifiedQuestionResponse> GetLevel2QuestionAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                var request = new NextLevel2QuestionRequest
                {
                    CurrentAtomId = atomId
                };

                var level2Response = await _level2Service.GetNextLevel2QuestionAsync(sessionId, request, context);

                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 2,
                    HasQuestion = true,
                    Level2Question = level2Response,
                    Message = "Level 2 question ready",
                    NextAction = "answer_question"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedOrchestration] Error getting Level 2 question: {ex.Message}");
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 2,
                    HasQuestion = false,
                    Message = "Error generating Level 2 question",
                    NextAction = "error"
                };
            }
        }

        private async Task<UnifiedQuestionResponse> GetLevel3QuestionAsync(string sessionId, string atomId, string userId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedOrchestration][Level3] START GetLevel3QuestionAsync | sessionId: {sessionId}, atomId: {atomId}, userId: {userId}");
            try
            {
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogInformation($"[UnifiedOrchestration][Level3] userId is null or empty, attempting to retrieve from session: {sessionId}");
                    var session = await GetUnifiedSessionFromDbAsync(sessionId, context);
                    if (session != null)
                    {
                        userId = session.UserId;
                        context.Logger.LogInformation($"[UnifiedOrchestration][Level3] Retrieved userId from session: {userId}");
                    }
                    else
                    {
                        context.Logger.LogError($"[UnifiedOrchestration][Level3] Could not find session {sessionId} to retrieve userId");
                        throw new InvalidOperationException($"Session {sessionId} not found");
                    }
                }
                else
                {
                    context.Logger.LogInformation($"[UnifiedOrchestration][Level3] userId provided directly: {userId}");
                }

                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogError($"[UnifiedOrchestration][Level3] UserId is still null or empty after lookup. sessionId: {sessionId}, atomId: {atomId}");
                    throw new ArgumentException("UserId is required for Level 3 question generation");
                }

                context.Logger.LogInformation($"[UnifiedOrchestration][Level3] Calling Level3Service.GetLevel3QuestionAsync with request: AtomId={atomId}, SessionId={sessionId}, UserId={userId}, QuestionType=application");
                var request = new GetLevel3QuestionRequest
                {
                    AtomId = atomId,
                    SessionId = sessionId,
                    UserId = userId,
                    QuestionType = "application"
                };

                var level3Response = await _level3Service.GetLevel3QuestionAsync(request, context);

                context.Logger.LogInformation($"[UnifiedOrchestration][Level3] Received response from Level3Service. AtomId={level3Response.AtomId}, AtomTitle={level3Response.AtomTitle}");

                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 3,
                    HasQuestion = true,
                    Level3Question = new Level3QuestionResponse
                    {
                        Question = level3Response.Question,
                        AtomId = level3Response.AtomId,
                        AtomTitle = level3Response.AtomTitle,
                        AtomContent = level3Response.AtomContent,
                        Context = level3Response.UsedContext
                    },
                    Message = "Level 3 question ready",
                    NextAction = "answer_question"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedOrchestration][Level3] ERROR in GetLevel3QuestionAsync: {ex.Message} | sessionId: {sessionId}, atomId: {atomId}, userId: {userId}");
                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 3,
                    HasQuestion = false,
                    Message = "Error generating Level 3 question",
                    NextAction = "error"
                };
            }
        }

        private async Task<UnifiedSubmissionResponse> SubmitLevel1ResponseAsync(
            string sessionId,
            UnifiedSubmissionRequest request,
            ILambdaContext context)
        {
            var level1Request = new SubmitLevel1ResponseRequest
            {
                SessionId = sessionId,
                AtomId = request.AtomId,
                UserAnswer = request.UserAnswer,
                ResponseTimeMs = request.ResponseTimeMs,
                RequestedHint = request.UsedHint
            };

            var level1Response = await _level1Service.SubmitLevel1ResponseAsync(sessionId, level1Request, context);

            // Determine next progression after Level 1 response
            var progression = await _progressionService.DetermineNextLevelAsync(
                request.AtomId, 1, level1Response.IsCorrect, context);

            // Determine next action based on Level 1 response and attempt tracking
            string nextAction = level1Response.NextAction;
            if (level1Response.AtomComplete)
            {
                if (level1Response.PassedLevel1)
                {
                    nextAction = "level_1_completed_move_to_level_2";
                }
                else
                {
                    nextAction = "level_1_failed_user_choice";
                }
            }
            else if (!level1Response.IsCorrect && level1Response.CurrentAttempt < level1Response.MaxAttempts)
            {
                nextAction = "continue_attempts";
            }

            return new UnifiedSubmissionResponse
            {
                AtomId = request.AtomId,
                ReviewLevel = 1,
                IsCorrect = level1Response.IsCorrect,
                Score = level1Response.IsCorrect ? 100 : 0,
                Feedback = level1Response.Feedback,
                Explanation = level1Response.Explanation,
                CorrectAnswer = level1Response.CorrectAnswer,
                NextAction = nextAction,
                NextReviewLevel = progression.CurrentReviewLevel,
                CanProgressToNextLevel = progression.CanProgress,
                ProgressionStatus = progression.ProgressionStatus.ToString(),
                // Add Level 1 attempt tracking information
                CurrentAttempt = level1Response.CurrentAttempt,
                MaxAttempts = level1Response.MaxAttempts,
                AtomComplete = level1Response.AtomComplete,
                PassedLevel = level1Response.PassedLevel1
            };
        }

        private async Task<UnifiedSubmissionResponse> SubmitLevel2ResponseAsync(
            string sessionId,
            UnifiedSubmissionRequest request,
            ILambdaContext context)
        {
            var level2Request = new SubmitLevel2ResponseRequest
            {
                AtomId = request.AtomId,
                UserAnswer = request.UserAnswer,
                ResponseTimeMs = request.ResponseTimeMs
            };

            var level2Response = await _level2Service.SubmitLevel2ResponseAsync(sessionId, level2Request, context);

            // Determine next progression after Level 2 response
            var progression = await _progressionService.DetermineNextLevelAsync(
                request.AtomId, 2, level2Response.IsCorrect, context);

            return new UnifiedSubmissionResponse
            {
                AtomId = request.AtomId,
                ReviewLevel = 2,
                IsCorrect = level2Response.IsCorrect,
                Score = level2Response.Score,
                Feedback = level2Response.Feedback,
                Explanation = level2Response.Explanation,
                CorrectAnswer = level2Response.CorrectAnswer,
                NextAction = progression.NextAction,
                NextReviewLevel = progression.CurrentReviewLevel,
                CanProgressToNextLevel = progression.CanProgress,
                ProgressionStatus = progression.ProgressionStatus.ToString(),
                // Include Level 2 specific feedback data
                Level2FeedbackData = new Level2FeedbackData
                {
                    SemanticSimilarity = level2Response.SemanticSimilarity,
                    ConceptCoverage = level2Response.ConceptCoverage,
                    IdentifiedConcepts = level2Response.IdentifiedConcepts,
                    MissingConcepts = level2Response.MissingConcepts,
                    DetailedFeedback = level2Response.DetailedFeedback,
                    EvaluationLevel = level2Response.EvaluationLevel.ToString(),
                    ShouldUnlockLevel3 = level2Response.ShouldUnlockLevel3,
                    Performance = level2Response.Performance
                }
            };
        }

        private async Task<UnifiedSubmissionResponse> SubmitLevel3ResponseAsync(
            string sessionId,
            UnifiedSubmissionRequest request,
            ILambdaContext context)
        {
            var level3Request = new SubmitLevel3ResponseRequest
            {
                AtomId = request.AtomId,
                UserAnswer = request.UserAnswer,
                ResponseTimeMs = request.ResponseTimeMs,
                SessionId = sessionId
            };

            var level3Response = await _level3Service.SubmitLevel3ResponseAsync(level3Request, context);

            // Determine next progression after Level 3 response
            var progression = await _progressionService.DetermineNextLevelAsync(
                request.AtomId, 3, level3Response.IsCorrect, context);

            return new UnifiedSubmissionResponse
            {
                AtomId = request.AtomId,
                ReviewLevel = 3,
                IsCorrect = level3Response.IsCorrect,
                Score = level3Response.Score,
                Feedback = level3Response.Feedback,
                NextAction = progression.NextAction,
                NextReviewLevel = progression.CurrentReviewLevel,
                CanProgressToNextLevel = progression.CanProgress,
                ProgressionStatus = progression.ProgressionStatus.ToString()
            };
        }

        /// <summary>
        /// Helper method to get atom data for question generation
        /// </summary>
        private async Task<Atom> GetAtomDataAsync(string atomId, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedOrchestration] Getting atom data for: {atomId}");

                // Use the AtomRepository directly to get complete atom data
                var atom = await _atomRepository.GetByIdAsync(atomId);

                if (atom == null)
                {
                    context.Logger.LogWarning($"[UnifiedOrchestration] Atom not found: {atomId}");
                    return null;
                }

                context.Logger.LogInformation($"[UnifiedOrchestration] Retrieved atom: {atom.AtomId}, Title: {atom.Title}, Content length: {atom.Content?.Length ?? 0}");
                return atom;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedOrchestration] Error getting atom data: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Helper method to get unified session from database
        /// </summary>
        private async Task<Common.Models.UnifiedReviewSession> GetUnifiedSessionFromDbAsync(string sessionId, ILambdaContext context)
        {
            try
            {
                var getRequest = new Amazon.DynamoDBv2.Model.GetItemRequest
                {
                    TableName = "UnifiedReviewSessions",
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
                // Defensive: handle null/empty AtomsToReview
                string atomsToReviewRaw = item.ContainsKey("AtomsToReview") ? item["AtomsToReview"].S : null;
                List<string> atomsToReviewList = new List<string>();
                if (!string.IsNullOrEmpty(atomsToReviewRaw)) {
                    try {
                        atomsToReviewList = JsonHelper.Deserialize<List<string>>(atomsToReviewRaw) ?? new List<string>();
                    } catch (Exception ex) {
                        context.Logger.LogError($"[UnifiedOrchestration] Error deserializing AtomsToReview: {ex.Message} | Raw: {atomsToReviewRaw}");
                        atomsToReviewList = new List<string>();
                    }
                } else {
                    context.Logger.LogWarning($"[UnifiedOrchestration] AtomsToReview is null or empty for session {sessionId}. Raw value: {atomsToReviewRaw}");
                }
                return new Common.Models.UnifiedReviewSession
                {
                    SessionId = item["SessionId"].S,
                    UserId = item["UserId"].S,
                    SessionType = item.ContainsKey("SessionType") ? item["SessionType"].S : "unified_mixed_levels",
                    Status = item.ContainsKey("Status") ? item["Status"].S : "active",
                    CreatedAt = DateTime.Parse(item["CreatedAt"].S),
                    EndedAt = item.ContainsKey("EndedAt") && !string.IsNullOrEmpty(item["EndedAt"].S) ? DateTime.Parse(item["EndedAt"].S) : null,
                    AtomsToReview = atomsToReviewList,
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
                context.Logger.LogError($"[UnifiedOrchestration] Error getting unified session from DB: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Get current attempt count for an atom in a session
        /// </summary>
        private async Task<int> GetCurrentAttemptCountAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                // Query the AtomAttempts table directly to get attempt count
                var scanRequest = new Amazon.DynamoDBv2.Model.ScanRequest
                {
                    TableName = "AtomAttempts",
                    FilterExpression = "SessionId = :sessionId AND AtomId = :atomId",
                    ExpressionAttributeValues = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
                    {
                        [":sessionId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = sessionId },
                        [":atomId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = atomId }
                    }
                };

                var response = await _dynamoDbClient.ScanAsync(scanRequest);
                return response.Items?.Count ?? 0;
            }
            catch (Exception ex)
            {
                context.Logger.LogWarning($"[UnifiedOrchestration] Could not get attempt count for atom {atomId}: {ex.Message}");
                return 0;
            }
        }

    }
}
