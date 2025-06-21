using Common.Models;
using Amazon.Lambda.Core;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for updating atoms with new priority-based review logic
    /// Replaces the old NextReviewDate-based updates with LastReviewDate and performance tracking
    /// </summary>
    public interface IAtomUpdateService
    {
        /// <summary>
        /// Update atom after Level 1 completion using new priority-based logic
        /// </summary>
        /// <param name="atomId">Atom ID</param>
        /// <param name="attemptsUsed">Number of attempts used to complete Level 1</param>
        /// <param name="isCorrect">Whether the level was completed successfully</param>
        /// <param name="context">Lambda context</param>
        Task UpdateAtomAfterLevel1CompletionAsync(string atomId, int attemptsUsed, bool isCorrect, ILambdaContext context);

        /// <summary>
        /// Update atom after Level 2 completion using new priority-based logic
        /// </summary>
        /// <param name="atomId">Atom ID</param>
        /// <param name="masteryScore">Mastery score achieved (0-100)</param>
        /// <param name="isCorrect">Whether the level was completed successfully</param>
        /// <param name="context">Lambda context</param>
        Task UpdateAtomAfterLevel2CompletionAsync(string atomId, double masteryScore, bool isCorrect, ILambdaContext context);

        /// <summary>
        /// Update atom after Level 3 completion using new priority-based logic
        /// </summary>
        /// <param name="atomId">Atom ID</param>
        /// <param name="masteryScore">Mastery score achieved (0-100)</param>
        /// <param name="isCorrect">Whether the level was completed successfully</param>
        /// <param name="context">Lambda context</param>
        Task UpdateAtomAfterLevel3CompletionAsync(string atomId, double masteryScore, bool isCorrect, ILambdaContext context);

        /// <summary>
        /// Update atom's LastReviewDate and recalculate priority
        /// </summary>
        /// <param name="atomId">Atom ID</param>
        /// <param name="context">Lambda context</param>
        Task UpdateAtomLastReviewDateAsync(string atomId, ILambdaContext context);
    }
}
