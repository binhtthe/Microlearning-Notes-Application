using Amazon.Lambda.Core;
using Common.Enums;
using Common.Models;
using Common.Repositories;
using System;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service responsible for determining which level an atom should be reviewed at
    /// and managing progression between levels 1, 2, and 3
    /// </summary>
    public class AtomLevelProgressionService : IAtomLevelProgressionService
    {
        private readonly IAtomRepository _atomRepository;

        public AtomLevelProgressionService(IAtomRepository atomRepository)
        {
            _atomRepository = atomRepository ?? throw new ArgumentNullException(nameof(atomRepository));
        }

        /// <summary>
        /// Determines which level an atom should be reviewed at based on its current status
        /// </summary>
        public async Task<AtomLevelProgression> DetermineReviewLevelAsync(string atomId, ILambdaContext context)
        {
            context.Logger.LogInformation($"[AtomProgression] Determining review level for atom: {atomId}");

            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null)
            {
                throw new ArgumentException($"Atom not found: {atomId}");
            }

            var progression = AnalyzeAtomProgression(atom, context);
            
            context.Logger.LogInformation($"[AtomProgression] Atom {atomId} should be reviewed at Level {progression.CurrentReviewLevel} (Status: {progression.ProgressionStatus})");
            
            return progression;
        }

        /// <summary>
        /// Determines the next level an atom should progress to after completing current level
        /// </summary>
        public async Task<AtomLevelProgression> DetermineNextLevelAsync(string atomId, int currentLevel, bool passed, ILambdaContext context)
        {
            context.Logger.LogInformation($"[AtomProgression] Determining next level for atom: {atomId}, current: {currentLevel}, passed: {passed}");

            var atom = await _atomRepository.GetByIdAsync(atomId);
            if (atom == null)
            {
                throw new ArgumentException($"Atom not found: {atomId}");
            }

            var progression = CalculateNextProgression(atom, currentLevel, passed, context);
            
            context.Logger.LogInformation($"[AtomProgression] Atom {atomId} next progression: Level {progression.CurrentReviewLevel} (Action: {progression.NextAction})");
            
            return progression;
        }

        /// <summary>
        /// Checks if an atom is ready for review at any level
        /// </summary>
        public async Task<bool> IsAtomReadyForReviewAsync(string atomId, ILambdaContext context)
        {
            var progression = await DetermineReviewLevelAsync(atomId, context);
            return progression.ProgressionStatus != AtomProgressionStatus.AllLevelsCompleted &&
                   progression.ProgressionStatus != AtomProgressionStatus.WaitingForRetry;
        }

        /// <summary>
        /// Gets the appropriate service interface for the atom's current review level
        /// </summary>
        public string GetServiceTypeForLevel(int level)
        {
            return level switch
            {
                1 => "Level1ReviewSessionService",
                2 => "Level2ReviewSessionService", 
                3 => "Level3ReviewSessionService",
                _ => throw new ArgumentException($"Invalid level: {level}")
            };
        }

        private AtomLevelProgression AnalyzeAtomProgression(Atom atom, ILambdaContext context)
        {
            // Check Level 1 status first
            if (atom.Level1Status != AtomLevelStatus.Completed)
            {
                return new AtomLevelProgression
                {
                    AtomId = atom.AtomId,
                    CurrentReviewLevel = 1,
                    ProgressionStatus = GetLevel1ProgressionStatus(atom.Level1Status),
                    NextAction = GetLevel1NextAction(atom.Level1Status),
                    CanProgress = false,
                    Level1Status = atom.Level1Status,
                    Level2Status = atom.Level2Status,
                    Level3Status = atom.Level3Status,
                    ReasonForLevel = "Level 1 not completed"
                };
            }

            // Level 1 is completed, check Level 2
            if (atom.Level2Status != AtomLevelStatus.Completed)
            {
                return new AtomLevelProgression
                {
                    AtomId = atom.AtomId,
                    CurrentReviewLevel = 2,
                    ProgressionStatus = GetLevel2ProgressionStatus(atom.Level2Status),
                    NextAction = GetLevel2NextAction(atom.Level2Status),
                    CanProgress = atom.Level1Status == AtomLevelStatus.Completed &&
                                  atom.Level2Status != AtomLevelStatus.Failed,
                    Level1Status = atom.Level1Status,
                    Level2Status = atom.Level2Status,
                    Level3Status = atom.Level3Status,
                    ReasonForLevel = "Level 1 completed, Level 2 ready"
                };
            }

            // Level 1 and 2 are completed, check Level 3
            if (atom.Level3Status != AtomLevelStatus.Completed)
            {
                return new AtomLevelProgression
                {
                    AtomId = atom.AtomId,
                    CurrentReviewLevel = 3,
                    ProgressionStatus = GetLevel3ProgressionStatus(atom.Level3Status),
                    NextAction = GetLevel3NextAction(atom.Level3Status),
                    CanProgress = atom.Level2Status == AtomLevelStatus.Completed,
                    Level1Status = atom.Level1Status,
                    Level2Status = atom.Level2Status,
                    Level3Status = atom.Level3Status,
                    ReasonForLevel = "Level 1 and 2 completed, Level 3 ready"
                };
            }

            // All levels completed
            return new AtomLevelProgression
            {
                AtomId = atom.AtomId,
                CurrentReviewLevel = 3, // Keep at Level 3 for maintenance reviews
                ProgressionStatus = AtomProgressionStatus.AllLevelsCompleted,
                NextAction = "maintenance_review",
                CanProgress = false,
                Level1Status = atom.Level1Status,
                Level2Status = atom.Level2Status,
                Level3Status = atom.Level3Status,
                ReasonForLevel = "All levels completed - maintenance review only"
            };
        }

        private AtomLevelProgression CalculateNextProgression(Atom atom, int currentLevel, bool passed, ILambdaContext context)
        {
            switch (currentLevel)
            {
                case 1:
                    if (passed)
                    {
                        // Move to Level 2
                        return new AtomLevelProgression
                        {
                            AtomId = atom.AtomId,
                            CurrentReviewLevel = 2,
                            ProgressionStatus = AtomProgressionStatus.ReadyForReview,
                            NextAction = "move_to_level_2",
                            CanProgress = true,
                            Level1Status = AtomLevelStatus.Completed,
                            Level2Status = AtomLevelStatus.Active,
                            Level3Status = atom.Level3Status,
                            ReasonForLevel = "Level 1 passed - progressing to Level 2"
                        };
                    }
                    else
                    {
                        // Stay at Level 1 for retry or give up
                        return new AtomLevelProgression
                        {
                            AtomId = atom.AtomId,
                            CurrentReviewLevel = 1,
                            ProgressionStatus = AtomProgressionStatus.NeedsRetry,
                            NextAction = "retry_level_1_or_skip",
                            CanProgress = false,
                            Level1Status = AtomLevelStatus.Failed,
                            Level2Status = atom.Level2Status,
                            Level3Status = atom.Level3Status,
                            ReasonForLevel = "Level 1 failed - retry needed"
                        };
                    }

                case 2:
                    if (passed)
                    {
                        // Move to Level 3
                        return new AtomLevelProgression
                        {
                            AtomId = atom.AtomId,
                            CurrentReviewLevel = 3,
                            ProgressionStatus = AtomProgressionStatus.ReadyForReview,
                            NextAction = "move_to_level_3",
                            CanProgress = true,
                            Level1Status = atom.Level1Status,
                            Level2Status = AtomLevelStatus.Completed,
                            Level3Status = AtomLevelStatus.Active,
                            ReasonForLevel = "Level 2 passed - progressing to Level 3"
                        };
                    }
                    else
                    {
                        // Level 2 failed - single attempt only, but can retry later
                        return new AtomLevelProgression
                        {
                            AtomId = atom.AtomId,
                            CurrentReviewLevel = 2,
                            ProgressionStatus = AtomProgressionStatus.WaitingForRetry,
                            NextAction = "level_2_failed_wait_for_retry",
                            CanProgress = false,
                            Level1Status = atom.Level1Status,
                            Level2Status = AtomLevelStatus.Failed,
                            Level3Status = atom.Level3Status,
                            ReasonForLevel = "Level 2 failed - single attempt used"
                        };
                    }

                case 3:
                    if (passed)
                    {
                        // All levels completed
                        return new AtomLevelProgression
                        {
                            AtomId = atom.AtomId,
                            CurrentReviewLevel = 3,
                            ProgressionStatus = AtomProgressionStatus.AllLevelsCompleted,
                            NextAction = "atom_mastered",
                            CanProgress = false,
                            Level1Status = atom.Level1Status,
                            Level2Status = atom.Level2Status,
                            Level3Status = AtomLevelStatus.Completed,
                            ReasonForLevel = "All levels completed - atom mastered"
                        };
                    }
                    else
                    {
                        // Level 3 failed - single attempt only, but can retry later
                        return new AtomLevelProgression
                        {
                            AtomId = atom.AtomId,
                            CurrentReviewLevel = 3,
                            ProgressionStatus = AtomProgressionStatus.WaitingForRetry,
                            NextAction = "level_3_failed_wait_for_retry",
                            CanProgress = false,
                            Level1Status = atom.Level1Status,
                            Level2Status = atom.Level2Status,
                            Level3Status = AtomLevelStatus.Failed,
                            ReasonForLevel = "Level 3 failed - single attempt used"
                        };
                    }

                default:
                    throw new ArgumentException($"Invalid level: {currentLevel}");
            }
        }

        private AtomProgressionStatus GetLevel1ProgressionStatus(AtomLevelStatus status)
        {
            return status switch
            {
                AtomLevelStatus.Active => AtomProgressionStatus.ReadyForReview,
                AtomLevelStatus.Failed => AtomProgressionStatus.NeedsRetry,
                AtomLevelStatus.Completed => AtomProgressionStatus.ReadyForNextLevel,
                AtomLevelStatus.GaveUp => AtomProgressionStatus.WaitingForRetry,
                _ => AtomProgressionStatus.ReadyForReview
            };
        }

        private AtomProgressionStatus GetLevel2ProgressionStatus(AtomLevelStatus status)
        {
            return status switch
            {
                AtomLevelStatus.Locked => AtomProgressionStatus.WaitingForPreviousLevel,
                AtomLevelStatus.Active => AtomProgressionStatus.ReadyForReview,
                AtomLevelStatus.Failed => AtomProgressionStatus.WaitingForRetry, // Single attempt only
                AtomLevelStatus.Completed => AtomProgressionStatus.ReadyForNextLevel,
                _ => AtomProgressionStatus.ReadyForReview
            };
        }

        private AtomProgressionStatus GetLevel3ProgressionStatus(AtomLevelStatus status)
        {
            return status switch
            {
                AtomLevelStatus.Locked => AtomProgressionStatus.WaitingForPreviousLevel,
                AtomLevelStatus.Active => AtomProgressionStatus.ReadyForReview,
                AtomLevelStatus.Failed => AtomProgressionStatus.WaitingForRetry, // Single attempt only
                AtomLevelStatus.Completed => AtomProgressionStatus.AllLevelsCompleted,
                _ => AtomProgressionStatus.ReadyForReview
            };
        }

        private string GetLevel1NextAction(AtomLevelStatus status)
        {
            return status switch
            {
                AtomLevelStatus.Active => "start_level_1",
                AtomLevelStatus.Failed => "retry_level_1",
                AtomLevelStatus.Completed => "move_to_level_2",
                AtomLevelStatus.GaveUp => "retry_level_1_later",
                _ => "start_level_1"
            };
        }

        private string GetLevel2NextAction(AtomLevelStatus status)
        {
            return status switch
            {
                AtomLevelStatus.Locked => "complete_level_1_first",
                AtomLevelStatus.Active => "start_level_2",
                AtomLevelStatus.Failed => "wait_for_level_2_retry",
                AtomLevelStatus.Completed => "move_to_level_3",
                _ => "start_level_2"
            };
        }

        private string GetLevel3NextAction(AtomLevelStatus status)
        {
            return status switch
            {
                AtomLevelStatus.Locked => "complete_level_2_first",
                AtomLevelStatus.Active => "start_level_3",
                AtomLevelStatus.Failed => "wait_for_level_3_retry",
                AtomLevelStatus.Completed => "atom_mastered",
                _ => "start_level_3"
            };
        }
    }
}
