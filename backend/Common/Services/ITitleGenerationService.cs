using System.Threading.Tasks;

namespace Common.Services
{
    /// <summary>
    /// Interface for title generation services
    /// </summary>
    public interface ITitleGenerationService
    {
        /// <summary>
        /// Generate title using the best available method
        /// </summary>
        Task<string> GenerateTitleAsync(string content, TitleGenerationOptions options = null);

        /// <summary>
        /// Synchronous version for backward compatibility
        /// </summary>
        string GenerateTitle(string content, TitleGenerationOptions options = null);

        /// <summary>
        /// Check if a title is meaningful
        /// </summary>
        bool IsMeaningfulTitle(string title, string contentType = "general");
    }
}
