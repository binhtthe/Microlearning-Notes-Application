using Amazon.DynamoDBv2;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Level2
{
    /// <summary>
    /// Implementation of Level 2 (Rephrasing Feedback) review session service
    /// Based on Level2Idea: Keyword-based evaluation and understanding assessment
    /// </summary>
    public class Level2ReviewSessionService : ILevel2ReviewSessionService
    {
        private readonly IAmazonDynamoDB _dynamoDbClient;
        private readonly ILevel2EvaluationService _level2EvaluationService;
        private readonly ILevel2QuestionGenerationService _level2QuestionGenerationService;
        private readonly IAtomRepository _atomRepository;
        private readonly IReviewSessionRepository _reviewSessionRepository;
        private readonly string _atomsTableName;
        private readonly string _reviewSessionsTableName;
        private readonly string _level2ResponsesTableName;

        public Level2ReviewSessionService(
            IAmazonDynamoDB dynamoDbClient,
            ILevel2EvaluationService level2EvaluationService,
            ILevel2QuestionGenerationService level2QuestionGenerationService,
            IAtomRepository atomRepository,
            IReviewSessionRepository reviewSessionRepository)
        {
            _dynamoDbClient = dynamoDbClient ?? throw new ArgumentNullException(nameof(dynamoDbClient));
            _level2EvaluationService = level2EvaluationService ?? throw new ArgumentNullException(nameof(level2EvaluationService));
            _level2QuestionGenerationService = level2QuestionGenerationService ?? throw new ArgumentNullException(nameof(level2QuestionGenerationService));
            _atomRepository = atomRepository ?? throw new ArgumentNullException(nameof(atomRepository));
            _reviewSessionRepository = reviewSessionRepository ?? throw new ArgumentNullException(nameof(reviewSessionRepository));

            _atomsTableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
            _reviewSessionsTableName = Environment.GetEnvironmentVariable("REVIEW_SESSIONS_TABLE_NAME") ?? "ReviewSessions";
            _level2ResponsesTableName = Environment.GetEnvironmentVariable("LEVEL2_RESPONSES_TABLE_NAME") ?? "Level2Responses";
        }

        public async Task<StartLevel2ReviewSessionResponse> StartLevel2SessionAsync(
            StartLevel2ReviewSessionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Starting Level 2 session for user: {request.UserId}");

            try
            {
                // Get atoms that are ready for Level 2 (completed Level 1)
                var atomsForReview = await GetAtomsReadyForLevel2(request.UserId, request.MaxAtoms, context);

                if (atomsForReview.Length == 0)
                {
                    return new StartLevel2ReviewSessionResponse
                    {
                        SessionId = null,
                        Message = "No atoms are ready for Level 2 review. Complete Level 1 first.",
                        TotalAtoms = 0
                    };
                }

                // Create new Level 2 session
                var sessionId = Guid.NewGuid().ToString();
                var session = new Level2ReviewSession
                {
                    SessionId = sessionId,
                    UserId = request.UserId,
                    SessionType = "level2_review",
                    Status = "active",
                    CreatedAt = DateTime.UtcNow,
                    AtomsToReview = atomsForReview.Select(a => a.AtomId).ToList(),
                    TotalAtoms = atomsForReview.Length,
                    CurrentAtomIndex = 0,
                    CompletedAtoms = 0,
                    Settings = new Level2SessionSettings
                    {
                        ShowHints = request.ShowHints,
                        MaxCharacters = 1000,
                        MinWords = 50,
                        UseAIEvaluation = true
                    }
                };

                // Store session in repository
                await _reviewSessionRepository.CreateLevel2SessionAsync(session, context);

                // Generate first Level 2 question
                LevelQuestionData currentQuestion = null;
                var firstAtom = atomsForReview.FirstOrDefault();
                if (firstAtom != null)
                {
                    var preferences = new Level2QuestionPreferences
                    {
                        ShowHints = request.ShowHints
                    };

                    // Get note paragraph for the atom
                    var noteParagraph = await GetNoteParagraphForAtom(firstAtom.AtomId, context);

                    var level2Question = await _level2QuestionGenerationService.GenerateLevel2QuestionAsync(
                        firstAtom.AtomId,
                        noteParagraph,
                        preferences,
                        context);

                    currentQuestion = ConvertToLevelQuestionData(level2Question);
                }

                return new StartLevel2ReviewSessionResponse
                {
                    SessionId = sessionId,
                    AtomsToReview = atomsForReview.Select(a => new AtomForLevelReview
                    {
                        AtomId = a.AtomId,
                        Title = a.Title,
                        Content = a.Content,
                        CurrentLevel = 2,
                        Level1Status = Common.Enums.AtomLevelStatus.Completed,
                        Level2Status = ParseLevel2Status(a.Level2Status),
                        Level3Status = a.Level3Unlocked ? Common.Enums.AtomLevelStatus.Active : Common.Enums.AtomLevelStatus.Locked
                    }).ToList(),
                    TotalAtoms = atomsForReview.Length,
                    EstimatedTimeMinutes = atomsForReview.Length * 5, // 5 minutes per atom for Level 2
                    CurrentAtomId = firstAtom?.AtomId,
                    CurrentQuestion = currentQuestion,
                    Message = $"Level 2 review session started with {atomsForReview.Length} atoms",
                    Progress = new Level2SessionProgress
                    {
                        CurrentAtomIndex = 0,
                        TotalAtoms = atomsForReview.Length,
                        CompletedAtoms = 0,
                        CorrectAnswers = 0,
                        PartialAnswers = 0,
                        IncorrectAnswers = 0,
                        TotalAnswers = 0,
                        AtomsUnlockedForLevel3 = 0
                    },
                    Settings = new Level2SessionSettings
                    {
                        ShowHints = request.ShowHints,
                        MaxCharacters = 1000,
                        MinWords = 50,
                        UseAIEvaluation = true
                    }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error starting Level 2 session: {ex.Message}");
                throw;
            }
        }

        public async Task<SubmitLevel2ResponseResponse> SubmitLevel2ResponseAsync(
            string sessionId,
            SubmitLevel2ResponseRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Submitting Level 2 response for session: {sessionId}, atom: {request.AtomId}");

            try
            {
                // Get the current question for evaluation
                var currentQuestion = await GetCurrentLevel2Question(sessionId, request.AtomId, context);
                if (currentQuestion == null)
                {
                    throw new InvalidOperationException($"No current question found for atom {request.AtomId}");
                }

                // Evaluate the response
                var evaluation = await _level2EvaluationService.EvaluateLevel2ResponseAsync(
                    currentQuestion, 
                    request.UserAnswer, 
                    context);

                // Save the response
                await SaveLevel2Response(sessionId, request, evaluation, context);

                // Update session progress
                var progress = await UpdateSessionProgress(sessionId, evaluation, context);

                // Update atom level status if Level 3 should be unlocked
                if (evaluation.ShouldUnlockLevel3)
                {
                    await UpdateAtomLevel3Status(request.AtomId, true, context);
                }

                // Calculate next review date
                var nextReviewDate = DateTime.UtcNow.AddDays(evaluation.ReviewIntervalDays);

                return new SubmitLevel2ResponseResponse
                {
                    IsCorrect = evaluation.IsCorrect,
                    Feedback = evaluation.Feedback,
                    Score = evaluation.Score,
                    CorrectAnswer = "See detailed feedback for guidance",
                    Explanation = "Level 2 uses AI evaluation to assess understanding",
                    SemanticSimilarity = evaluation.SemanticSimilarity,
                    ConceptCoverage = evaluation.ConceptCoverage,
                    IdentifiedConcepts = evaluation.IdentifiedConcepts,
                    MissingConcepts = evaluation.MissingConcepts,
                    DetailedFeedback = evaluation.DetailedFeedback,
                    EvaluationLevel = evaluation.EvaluationLevel,
                    NextAction = evaluation.NextAction,
                    HasNextQuestion = true, // Will be determined by session logic
                    ShouldUnlockLevel3 = evaluation.ShouldUnlockLevel3,
                    Performance = new Level2PerformanceMetrics
                    {
                        TotalQuestions = progress.TotalAnswers,
                        CorrectAnswers = progress.CorrectAnswers,
                        PartialAnswers = progress.PartialAnswers,
                        IncorrectAnswers = progress.IncorrectAnswers,
                        AccuracyRate = progress.TotalAnswers > 0 ? (double)progress.CorrectAnswers / progress.TotalAnswers * 100 : 0,
                        AverageScore = progress.AverageScore
                    },
                    // NextReviewDate removed - using priority-based system
                    ReviewInterval = evaluation.ReviewIntervalDescription,
                    Progress = progress
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error submitting Level 2 response: {ex.Message}");
                throw;
            }
        }

        public async Task<Level2QuestionResponse> GetNextLevel2QuestionAsync(
            string sessionId,
            NextLevel2QuestionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting next Level 2 question for session: {sessionId}");

            // Implementation would get next atom from session and generate question
            // For now, return null to indicate session completion
            return null;
        }

        public async Task<Level2QuestionResponse> RegenerateLevel2QuestionAsync(
            string sessionId,
            RegenerateLevel2QuestionRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Regenerating Level 2 question for atom: {request.AtomId}");

            var noteParagraph = await GetNoteParagraphForAtom(request.AtomId, context);
            var preferences = new Level2QuestionPreferences
            {
                LastQuestionStyle = request.AvoidQuestionStyle
            };

            return await _level2QuestionGenerationService.GenerateLevel2QuestionAsync(
                request.AtomId, noteParagraph, preferences, context);
        }

        public async Task<EndLevel2SessionResponse> EndLevel2SessionAsync(
            string sessionId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Ending Level 2 session: {sessionId}");

            // Implementation would calculate final metrics and results
            return new EndLevel2SessionResponse
            {
                SessionId = sessionId,
                SessionSummary = "Level 2 session completed successfully",
                NextLevelReadiness = "ready"
            };
        }

        public async Task<Level2SessionAnalyticsResponse> GetLevel2SessionAnalyticsAsync(
            string sessionId,
            Level2SessionAnalyticsRequest request,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting Level 2 analytics for session: {sessionId}");

            // Implementation would gather comprehensive analytics
            return new Level2SessionAnalyticsResponse
            {
                SessionId = sessionId,
                OverallAssessment = "Session in progress"
            };
        }

        public async Task<StartLevel2ReviewSessionResponse> GetLevel2SessionStatusAsync(
            string sessionId,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[Level2] Getting Level 2 session status: {sessionId}");

            // Implementation would get current session state
            throw new NotImplementedException("GetLevel2SessionStatusAsync not yet implemented");
        }

        // Helper methods
        private async Task<AtomForLevel2Review[]> GetAtomsReadyForLevel2(string userId, int maxAtoms, ILambdaContext context)
        {
            // Get atoms that have completed Level 1 and are ready for Level 2
            // This is a simplified implementation
            var allAtoms = await _atomRepository.GetByUserIdAsync(userId);
            
            return allAtoms
                .Where(a => a.Level1Status == Common.Enums.AtomLevelStatus.Completed && a.Level2Status != Common.Enums.AtomLevelStatus.Completed)
                .Take(maxAtoms)
                .Select(a => new AtomForLevel2Review
                {
                    AtomId = a.AtomId,
                    Title = a.Title,
                    Content = a.Content,
                    Level2Status = ConvertLevel2StatusToString(a.Level2Status)
                })
                .ToArray();
        }

        private async Task<string> GetAtomContent(string atomId, ILambdaContext context)
        {
            var atom = await _atomRepository.GetByIdAsync(atomId);
            return atom?.Content ?? "Default content for question generation";
        }

        private async Task<string> GetNoteParagraphForAtom(string atomId, ILambdaContext context)
        {
            try
            {
                // TODO: Implement proper note paragraph retrieval
                // For now, use atom content as fallback
                var atom = await _atomRepository.GetByIdAsync(atomId);
                if (atom != null)
                {
                    // In a real implementation, this would get the source note paragraph
                    // that the atom was extracted from
                    return atom.Content;
                }

                context.Logger.LogWarning($"[Level2] Could not find note paragraph for atom {atomId}");
                return "Default note content for Level 2 question generation.";
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[Level2] Error getting note paragraph: {ex.Message}");
                return "Default note content for Level 2 question generation.";
            }
        }

        private Common.Enums.AtomLevelStatus ParseLevel2Status(string status)
        {
            return status switch
            {
                "completed" => Common.Enums.AtomLevelStatus.Completed,
                "in_progress" => Common.Enums.AtomLevelStatus.Active,
                _ => Common.Enums.AtomLevelStatus.Locked
            };
        }

        private string ConvertLevel2StatusToString(Common.Enums.AtomLevelStatus status)
        {
            return status switch
            {
                Common.Enums.AtomLevelStatus.Completed => "completed",
                Common.Enums.AtomLevelStatus.Active => "in_progress",
                Common.Enums.AtomLevelStatus.Failed => "failed",
                Common.Enums.AtomLevelStatus.PartiallyCompleted => "partial",
                _ => "not_started"
            };
        }

        private LevelQuestionData ConvertToLevelQuestionData(Level2QuestionResponse level2Question)
        {
            return new LevelQuestionData
            {
                Level = 2,
                AtomId = level2Question.AtomId,
                Question = level2Question.QuestionText,
                QuestionType = level2Question.QuestionType,
                CorrectAnswer = level2Question.ExampleAnswer,
                Options = new List<string>(), // Level 2 doesn't use multiple choice
                Hint = level2Question.Hint,
                Guidance = level2Question.Guidance
            };
        }

        private async Task<Level2QuestionResponse> GetCurrentLevel2Question(string sessionId, string atomId, ILambdaContext context)
        {
            // Implementation would retrieve the current question for the atom
            // For now, generate a new one
            var atomContent = await GetAtomContent(atomId, context);
            var preferences = new Level2QuestionPreferences();
            
            return await _level2QuestionGenerationService.GenerateLevel2QuestionAsync(
                atomId, atomContent, preferences, context);
        }

        private async Task SaveLevel2Response(string sessionId, SubmitLevel2ResponseRequest request, Level2EvaluationResult evaluation, ILambdaContext context)
        {
            // Implementation would save the response to database
            context.Logger.LogInformation($"[Level2] Saving response for atom {request.AtomId} with score {evaluation.Score}%");
        }

        private async Task<Level2SessionProgress> UpdateSessionProgress(string sessionId, Level2EvaluationResult evaluation, ILambdaContext context)
        {
            // Implementation would update and return session progress
            return new Level2SessionProgress
            {
                TotalAnswers = 1,
                CorrectAnswers = evaluation.EvaluationLevel == Level2EvaluationLevel.Excellent || evaluation.EvaluationLevel == Level2EvaluationLevel.Good ? 1 : 0,
                PartialAnswers = evaluation.EvaluationLevel == Level2EvaluationLevel.NeedsImprovement ? 1 : 0,
                IncorrectAnswers = evaluation.EvaluationLevel == Level2EvaluationLevel.Inadequate ? 1 : 0,
                AverageScore = evaluation.Score,
                AtomsUnlockedForLevel3 = evaluation.ShouldUnlockLevel3 ? 1 : 0
            };
        }

        private async Task UpdateAtomLevel3Status(string atomId, bool unlocked, ILambdaContext context)
        {
            // Implementation would update atom to unlock Level 3
            context.Logger.LogInformation($"[Level2] Unlocking Level 3 for atom {atomId}");
        }
    }

    // Supporting classes
    public class Level2ReviewSession
    {
        public string SessionId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string SessionType { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public List<string> AtomsToReview { get; set; } = new List<string>();
        public int TotalAtoms { get; set; }
        public int CurrentAtomIndex { get; set; }
        public int CompletedAtoms { get; set; }
        public Level2SessionSettings Settings { get; set; } = new Level2SessionSettings();
    }
}
