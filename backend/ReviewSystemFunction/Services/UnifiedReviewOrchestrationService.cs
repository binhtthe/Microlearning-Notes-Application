using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using ReviewSystemFunction.Services.Level1;
using ReviewSystemFunction.Services.Level2;
using ReviewSystemFunction.Services.Level3;
using System;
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

        public UnifiedReviewOrchestrationService(
            IAtomLevelProgressionService progressionService,
            ILevel1ReviewSessionService level1Service,
            ILevel2ReviewSessionService level2Service,
            ILevel3ReviewSessionService level3Service)
        {
            _progressionService = progressionService ?? throw new ArgumentNullException(nameof(progressionService));
            _level1Service = level1Service ?? throw new ArgumentNullException(nameof(level1Service));
            _level2Service = level2Service ?? throw new ArgumentNullException(nameof(level2Service));
            _level3Service = level3Service ?? throw new ArgumentNullException(nameof(level3Service));
        }

        /// <summary>
        /// Gets the next question for an atom, routing to the appropriate level service
        /// </summary>
        public async Task<UnifiedQuestionResponse> GetNextQuestionAsync(
            string sessionId, 
            string atomId, 
            ILambdaContext context)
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
                    return await GetLevel3QuestionAsync(sessionId, atomId, context);

                default:
                    throw new InvalidOperationException($"Invalid review level: {progression.CurrentReviewLevel}");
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

            // This would integrate with the session management to get the next atom
            // and determine its appropriate review level
            // Implementation would depend on session structure

            return new NextAtomRecommendation
            {
                HasNextAtom = false, // Placeholder
                NextAtomId = null,
                NextReviewLevel = 1,
                Message = "Session management integration needed"
            };
        }

        private async Task<UnifiedQuestionResponse> GetLevel1QuestionAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                // Level 1 doesn't have a separate GetNextQuestion method in the current implementation
                // This would need to be implemented or we'd need to use the session-based approach
                context.Logger.LogInformation($"[UnifiedOrchestration] Level 1 question generation not yet implemented in unified approach");

                return new UnifiedQuestionResponse
                {
                    AtomId = atomId,
                    ReviewLevel = 1,
                    HasQuestion = false,
                    Message = "Level 1 question generation needs session-based approach",
                    NextAction = "use_session_approach"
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

        private async Task<UnifiedQuestionResponse> GetLevel3QuestionAsync(string sessionId, string atomId, ILambdaContext context)
        {
            try
            {
                var request = new GetLevel3QuestionRequest
                {
                    AtomId = atomId,
                    SessionId = sessionId,
                    UserId = "placeholder", // This would need to be passed in
                    QuestionType = "application"
                };

                var level3Response = await _level3Service.GetLevel3QuestionAsync(request, context);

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
                context.Logger.LogError($"[UnifiedOrchestration] Error getting Level 3 question: {ex.Message}");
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

            return new UnifiedSubmissionResponse
            {
                AtomId = request.AtomId,
                ReviewLevel = 1,
                IsCorrect = level1Response.IsCorrect,
                Score = level1Response.IsCorrect ? 100 : 0,
                Feedback = level1Response.Feedback,
                NextAction = progression.NextAction,
                NextReviewLevel = progression.CurrentReviewLevel,
                CanProgressToNextLevel = progression.CanProgress,
                ProgressionStatus = progression.ProgressionStatus.ToString()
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
                NextAction = progression.NextAction,
                NextReviewLevel = progression.CurrentReviewLevel,
                CanProgressToNextLevel = progression.CanProgress,
                ProgressionStatus = progression.ProgressionStatus.ToString()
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
    }
}
