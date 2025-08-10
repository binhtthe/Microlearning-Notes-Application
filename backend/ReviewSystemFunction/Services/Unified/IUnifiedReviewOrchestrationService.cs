using Amazon.Lambda.Core;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Interface for the unified review orchestration service
    /// Handles all 3 levels (Recognition, Expression, Application) in one cohesive flow
    /// Replaces individual Level1/2/3 session services
    /// </summary>
    public interface IUnifiedReviewOrchestrationService
    {
        /// <summary>
        /// Start a new unified review session with atoms selected by IUnifiedAtomSelectionService
        /// Atoms will have different starting levels based on their progression history
        /// </summary>
        Task<UnifiedSessionResponse> StartUnifiedSessionAsync(
            StartUnifiedSessionRequest request,
            ILambdaContext context);

        /// <summary>
        /// Start a note-specific review session containing ALL atoms from a specific note
        /// Unlike daily review sessions, this creates a dedicated session for a single note
        /// </summary>
        Task<UnifiedSessionResponse> StartNoteSpecificSessionAsync(
            StartUnifiedSessionRequest request,
            ILambdaContext context);

        /// <summary>
        /// Restart a note-specific review session, clearing all progress but maintaining the same session ID
        /// This allows users to start over with the same note without creating a new session
        /// </summary>
        Task<UnifiedSessionResponse> RestartNoteSpecificSessionAsync(
            StartUnifiedSessionRequest request,
            ILambdaContext context);

        /// <summary>
        /// Get the current state of a unified session and the next question to present
        /// </summary>
        Task<UnifiedSessionResponse> GetUnifiedSessionStateAsync(
            string sessionId,
            ILambdaContext context);

        // GenerateLevel1QuestionWithTypeAsync removed - use GenerateAndStoreQuestionAsync instead

        /// <summary>
        /// Generate and store a question for any level in the session with uniqueness support
        /// Used by the GenerateQuestionHandler to ensure questions are persisted
        /// </summary>
        Task<UnifiedSessionResponse> GenerateAndStoreQuestionAsync(
            string sessionId,
            string atomId,
            int level,
            string questionType,
            string difficulty,
            ILambdaContext context,
            string previousQuestion = null,
            bool forceUnique = false,
            string variationSeed = null);

        /// <summary>
        /// Submit an answer for the current question and handle progression logic
        /// Automatically handles Level 1→2→3 progression and attempt limits
        /// </summary>
        Task<UnifiedSessionResponse> SubmitUnifiedAnswerAsync(
            SubmitUnifiedAnswerRequest request,
            ILambdaContext context);

        /// <summary>
        /// End a unified session and calculate final metrics
        /// </summary>
        Task<UnifiedSessionResponse> EndUnifiedSessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// Pause a unified session - simple status update
        /// </summary>
        Task<UnifiedSessionResponse> PauseSessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// Initialize atoms for unified review session
        /// Takes pre-prioritized atoms and sets their appropriate starting levels (1, 2, or 3)
        /// Priority calculation is handled by IUnifiedAtomPriorityService
        /// </summary>
        Task<List<UnifiedAtomForReview>> InitializeAtomsForSessionAsync(
            List<UnifiedAtomForReview> prioritizedAtoms,
            ILambdaContext context);

        /// <summary>
        /// Generate a question for Level 1 and 2 only - Level 3 must use Python function exclusively
        /// Embeds level-specific question generation logic for Level 1 and 2
        /// </summary>
        Task<UnifiedQuestionData> GenerateUnifiedQuestionAsync(
            string atomId,
            string atomContent,
            int level,
            string noteId,
            string lastQuestionType,
            UnifiedSessionSettings settings,
            ILambdaContext context);

        /// <summary>
        /// Evaluate an answer for any level (1, 2, or 3)
        /// Embeds all level-specific evaluation logic
        /// </summary>
        Task<UnifiedEvaluationResult> EvaluateUnifiedAnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            int attemptNumber,
            ILambdaContext context);

        /// <summary>
        /// Handle progression logic after an evaluation
        /// Determines if atom should progress to next level, retry, or complete
        /// </summary>
        Task<string> DetermineProgressionActionAsync(
            UnifiedAtomProgress atomProgress,
            UnifiedEvaluationResult evaluation,
            ILambdaContext context);

        /// <summary>
        /// Update atom progression state in the database
        /// Updates mastery levels and next review scheduling
        /// Priority updates are handled by IUnifiedAtomPriorityService
        /// </summary>
        Task UpdateAtomProgressionAsync(
            string atomId,
            string userId,
            UnifiedAtomProgress atomProgress,
            ILambdaContext context);

        /// <summary>
        /// Determine the starting level for an atom based on its progression history
        /// Returns 1, 2, or 3 based on what levels the atom has completed
        /// </summary>
        int DetermineStartingLevel(
            UnifiedAtomForReview atom,
            ILambdaContext context);

        /// <summary>
        /// Check if an atom has completed all required levels and achieved mastery
        /// </summary>
        bool HasAtomAchievedMastery(
            UnifiedAtomProgress atomProgress,
            ILambdaContext context);

        /// <summary>
        /// Generate session summary and achievements for completed session
        /// </summary>
        Task<Dictionary<string, object>> GenerateSessionSummaryAsync(
            UnifiedReviewSession session,
            ILambdaContext context);

        /// <summary>
        /// Find today's active session for a user (used for session detection)
        /// Returns null if no active session exists for today
        /// </summary>
        Task<UnifiedReviewSession> FindTodaysActiveSessionAsync(
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Find existing active note-specific session for a user and note
        /// Returns null if no active note-specific session exists
        /// </summary>
        Task<UnifiedReviewSession> FindActiveNoteSpecificSessionAsync(
            string userId,
            string noteId,
            ILambdaContext context);

        /// <summary>
        /// Get atoms for unified review using unified attempt data for priority calculation
        /// NEW VERSION - Uses data from UnifiedAttempts table instead of legacy Atoms table fields
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetAtomsForUnifiedReviewWithUnifiedDataAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Get today's complete atom list for display purposes without filtering out reviewed atoms
        /// This method returns all atoms that should be shown in the daily review list,
        /// regardless of whether they have been reviewed today or not.
        /// Used specifically for the daily atom list page to maintain consistency throughout the day.
        /// </summary>
        Task<List<UnifiedAtomForReview>> GetTodaysCompleteAtomListAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);
    }

    /// <summary>
    /// Interface for unified question generation that embeds all level-specific logic
    /// </summary>
    public interface IUnifiedQuestionGenerationService
    {
        /// <summary>
        /// Generate Level 1 question (Recognition) - embedded from Level1QuestionGenerationService
        /// </summary>
        Task<UnifiedQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredTypes,
            List<string> disabledTypes,
            ILambdaContext context);

        /// <summary>
        /// Generate Level 2 question (Expression) - embedded from Level2QuestionGenerationService
        /// </summary>
        Task<UnifiedQuestionData> GenerateLevel2QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionStyle,
            ILambdaContext context);

        /// <summary>
        /// Generate Level 3 question (Application) - calls Python Lambda function with uniqueness support
        /// </summary>
        Task<UnifiedQuestionData> GenerateLevel3QuestionAsync(
            string atomId,
            string atomContent,
            string noteId,
            string questionType,
            string difficultyLevel,
            bool includeRealWorld,
            ILambdaContext context,
            string previousQuestion = null,
            bool forceUnique = false,
            string variationSeed = null);

        // Level 3 questions must use Python function backend\Level3QuestionGenerationFunction exclusively
        // No fallback method provided - use PythonLambdaQuestionService directly
    }

    /// <summary>
    /// Interface for unified evaluation that embeds all level-specific logic
    /// </summary>
    public interface IUnifiedEvaluationService
    {
        /// <summary>
        /// Evaluate Level 1 answer (Recognition) - embedded from Level1EvaluationService
        /// </summary>
        Task<UnifiedEvaluationResult> EvaluateLevel1AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context);

        /// <summary>
        /// Evaluate Level 2 answer (Expression) - embedded from Level2EvaluationService
        /// </summary>
        Task<UnifiedEvaluationResult> EvaluateLevel2AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context);

        /// <summary>
        /// Evaluate Level 3 answer (Application) - embedded from Level3EvaluationService
        /// </summary>
        Task<UnifiedEvaluationResult> EvaluateLevel3AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context);
    }

    /// <summary>
    /// Interface for unified session data access
    /// </summary>
    public interface IUnifiedSessionDataService
    {
        /// <summary>
        /// Save unified session to database
        /// </summary>
        Task SaveUnifiedSessionAsync(
            UnifiedReviewSession session,
            ILambdaContext context);

        /// <summary>
        /// Load unified session from database
        /// </summary>
        Task<UnifiedReviewSession> LoadUnifiedSessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// Update unified session in database
        /// </summary>
        Task UpdateUnifiedSessionAsync(
            UnifiedReviewSession session,
            ILambdaContext context);

        /// <summary>
        /// Delete unified session from database
        /// </summary>
        Task DeleteUnifiedSessionAsync(
            string sessionId,
            ILambdaContext context);

        /// <summary>
        /// Find active sessions for a user within a date range
        /// Used to enforce "1 session per day" rule
        /// </summary>
        Task<List<UnifiedReviewSession>> FindUserSessionsByDateRangeAsync(
            string userId,
            DateTime startDate,
            DateTime endDate,
            ILambdaContext context);

        /// <summary>
        /// Check if an atom was reviewed today using UnifiedAttempts table
        /// Replaces the LastReviewedToday field from Atom model
        /// </summary>
        Task<bool> WasAtomReviewedTodayAsync(
            string atomId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Save atom attempt to database
        /// </summary>
        Task SaveAtomAttemptAsync(
            string sessionId,
            string atomId,
            UnifiedAttempt attempt,
            ILambdaContext context);

        /// <summary>
        /// Calculate current statistics from UnifiedAttempts table for priority calculation
        /// Calculates Level1AttemptCount, Level2Mastery, Level3Mastery, etc. from attempt history
        /// </summary>
        Task CalculateAtomStatisticsFromAttemptsAsync(
            UnifiedAtomForReview atom,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Load atoms for review with their current progression state
        /// </summary>
        Task<List<UnifiedAtomForReview>> LoadAtomsForReviewAsync(
            string userId,
            int maxAtoms,
            ILambdaContext context);

        /// <summary>
        /// Update atom progression in the main atoms table
        /// </summary>
        Task UpdateAtomProgressionInMainTableAsync(
            string atomId,
            string userId,
            UnifiedAtomProgress atomProgress,
            ILambdaContext context);

        /// <summary>
        /// Load ALL atoms from a specific note for note-specific review sessions
        /// Unlike the priority-based system, this loads every atom from the note
        /// </summary>
        Task<List<UnifiedAtomForReview>> LoadAllAtomsFromNoteAsync(
            string userId,
            string noteId,
            ILambdaContext context);

        /// <summary>
        /// Synchronize atom completion status between daily and note-specific sessions
        /// When an atom is completed in one session type, update its status in the other type
        /// </summary>
        Task SynchronizeAtomCompletionAsync(
            string userId,
            string atomId,
            UnifiedAtomProgress completedAtom,
            ILambdaContext context);

        /// <summary>
        /// Check if an atom is completed in any active session for the user
        /// Used for cross-session synchronization
        /// </summary>
        Task<bool> IsAtomCompletedInAnySessionAsync(
            string userId,
            string atomId,
            ILambdaContext context);

        /// <summary>
        /// Get the most recent completion status of an atom across all sessions
        /// Returns the atom progress from the session where it was most recently updated
        /// </summary>
        Task<UnifiedAtomProgress> GetMostRecentAtomProgressAsync(
            string userId,
            string atomId,
            ILambdaContext context);
    }
}