using Common.Responses;
using Common.Models;
using Amazon.Lambda.Core;
using System.Threading.Tasks;
using System.Collections.Generic;

namespace ReviewSystemFunction.Services.Level3
{
    /// <summary>
    /// Interface for Level 3 question generation service
    /// Uses RAG-based context retrieval and dynamic question generation
    /// </summary>
    public interface ILevel3QuestionGenerationService
    {
        /// <summary>
        /// Generate a Level 3 application question using RAG context
        /// </summary>
        Task<Level3QuestionData> GenerateLevel3QuestionAsync(
            string atomId,
            string atomContent,
            string noteId,
            Level3QuestionPreferences preferences,
            ILambdaContext context);

        /// <summary>
        /// Retrieve relevant context from notes using RAG techniques
        /// </summary>
        Task<RAGContextResult> RetrieveContextAsync(
            string atomContent,
            string noteId,
            string userId,
            ILambdaContext context);

        /// <summary>
        /// Generate question based on retrieved context and atom
        /// </summary>
        Task<Level3QuestionData> GenerateQuestionFromContextAsync(
            string atomContent,
            RAGContextResult ragContext,
            Level3QuestionPreferences preferences,
            ILambdaContext lambdaContext);
    }




}
