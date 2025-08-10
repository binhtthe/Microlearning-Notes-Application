using Common.Models;
using Amazon.Lambda.Core;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Common.Services
{
    /// <summary>
    /// Service to enrich atoms with level statistics and next review level information
    /// Note: This is a simplified version that creates default statistics.
    /// For full functionality, use the UnifiedAtomSelectionService which has access to repositories.
    /// </summary>
    public class AtomLevelStatisticsService
    {
        public AtomLevelStatisticsService()
        {
            // Simplified constructor without repository dependencies
        }

        /// <summary>
        /// Enriches a list of atoms with default level statistics
        /// Note: This creates default statistics. For real statistics, use UnifiedAtomSelectionService.
        /// </summary>
        public async Task<List<UnifiedAtomForReview>> EnrichAtomsWithLevelStatisticsAsync(
            List<Atom> atoms,
            string userId,
            ILambdaContext context = null)
        {
            if (atoms == null || !atoms.Any())
            {
                return new List<UnifiedAtomForReview>();
            }

            var enrichedAtoms = new List<UnifiedAtomForReview>();

            foreach (var atom in atoms)
            {
                try
                {
                    // Create default statistics for now
                    var enrichedAtom = CreateDefaultUnifiedAtomForReview(atom);
                    enrichedAtoms.Add(enrichedAtom);
                }
                catch (Exception ex)
                {
                    context?.Logger?.LogError($"Error enriching atom {atom.AtomId}: {ex.Message}");

                    // Add atom with default statistics if enrichment fails
                    var defaultAtom = CreateDefaultUnifiedAtomForReview(atom);
                    enrichedAtoms.Add(defaultAtom);
                }
            }

            return enrichedAtoms;
        }



        /// <summary>
        /// Creates a default UnifiedAtomForReview for atoms without attempt data
        /// </summary>
        private UnifiedAtomForReview CreateDefaultUnifiedAtomForReview(Atom atom)
        {
            return new UnifiedAtomForReview
            {
                AtomId = atom.AtomId,
                UserId = atom.UserId,
                Title = atom.Title,
                Content = atom.Content,
                NoteId = atom.NoteId,
                Type = atom.Type ?? "concept",
                Tags = atom.Tags?.ToList() ?? new List<string>(),
                DifficultyScore = (double)(atom.DifficultyScore ?? 0.5m),
                ImportanceScore = (double)(atom.ImportanceScore ?? 0.5m),
                CurrentLevel = 1, // Default to Level 1 for new atoms
                MaxLevel = 3,

                // Default level statistics (never reviewed)
                Level1Status = "not_started",
                Level2Status = "locked",
                Level3Status = "locked",
                Level1AttemptCount = 0,
                Level1CorrectCount = 0,
                LastLevel1QuestionType = "",
                LastLevel1Date = "",
                BestLevel1Score = 0,
                LastLevel2QuestionType = "",
                LastLevel2Date = "",
                BestLevel2Score = 0,
                Level3Unlocked = false,
                LastLevel3QuestionType = "",
                LastLevel3Date = "",
                LastLevel3Score = 0,
                Level3Mastered = false,
                Level1Mastery = 0.0,
                Level2Mastery = 0.0,
                Level3Mastery = 0.0,
                HasAchievedFullMastery = false,
                LastReviewDate = ""
            };
        }



    }
}
