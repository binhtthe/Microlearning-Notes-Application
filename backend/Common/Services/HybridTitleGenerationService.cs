using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Common.Services
{
    /// <summary>
    /// Hybrid title generation service that intelligently chooses between enhanced text processing and AI
    /// </summary>
    public class HybridTitleGenerationService : ITitleGenerationService
    {
        private readonly EnhancedTitleGenerationService _enhancedTextService;
        private readonly HuggingFaceTitleGenerationService _huggingFaceService;
        private readonly IConfiguration _configuration;
        private readonly ILogger<HybridTitleGenerationService> _logger;

        // Configuration options
        private readonly bool _enableHuggingFace;
        private readonly bool _enableAnalytics;
        private readonly int _aiTimeoutMs;

        public HybridTitleGenerationService(
            EnhancedTitleGenerationService enhancedTextService,
            HuggingFaceTitleGenerationService huggingFaceService,
            IConfiguration configuration,
            ILogger<HybridTitleGenerationService> logger)
        {
            _enhancedTextService = enhancedTextService ?? throw new ArgumentNullException(nameof(enhancedTextService));
            _huggingFaceService = huggingFaceService ?? throw new ArgumentNullException(nameof(huggingFaceService));
            _configuration = configuration ?? throw new ArgumentNullException(nameof(configuration));
            _logger = logger ?? throw new ArgumentNullException(nameof(logger));

            // Load configuration with explicit logging
            _enableHuggingFace = _configuration.GetValue<bool>("TitleGeneration:EnableHuggingFace", false);
            _enableAnalytics = _configuration.GetValue<bool>("TitleGeneration:EnableAnalytics", true);
            _aiTimeoutMs = _configuration.GetValue<int>("TitleGeneration:AITimeoutMs", 60000); // Longer timeout for Lambda calls

            // Force minimum timeout for Lambda cold starts
            if (_aiTimeoutMs < 60000)
            {
                _logger.LogWarning($"AI timeout was {_aiTimeoutMs}ms, forcing to 60000ms for Lambda cold starts");
                _aiTimeoutMs = 60000;
            }

            _logger.LogInformation($"HybridTitleGenerationService initialized. EnableHuggingFace: {_enableHuggingFace}, EnableAnalytics: {_enableAnalytics}, AITimeout: {_aiTimeoutMs}ms");
        }

        /// <summary>
        /// Generate title using the best available method
        /// </summary>
        public async Task<string> GenerateTitleAsync(string content, TitleGenerationOptions options = null)
        {
            options ??= new TitleGenerationOptions();

            _logger.LogInformation($"[HYBRID DEBUG] Starting title generation. Content length: {content?.Length ?? 0}");
            _logger.LogInformation($"[HYBRID DEBUG] Options: ContentType={options.ContentType}, AllowAI={options.AllowAI}, UseHybridApproach={options.UseHybridApproach}");

            var startTime = DateTime.UtcNow;
            var strategy = DetermineStrategy(content, options);

            _logger.LogInformation($"[HYBRID DEBUG] Using title generation strategy: {strategy} for content length: {content?.Length ?? 0}");

            try
            {
                string title;

                // Force Hugging Face usage only
                if (strategy != TitleGenerationStrategy.HuggingFace)
                {
                    throw new InvalidOperationException($"Only Hugging Face strategy is allowed, but got: {strategy}");
                }

                title = await GenerateWithHuggingFace(content, options);

                // Track analytics if enabled
                if (_enableAnalytics)
                {
                    var duration = DateTime.UtcNow - startTime;
                    await TrackTitleGeneration(strategy, title, content, options, duration, success: true);
                }

                return title;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in hybrid title generation, falling back to enhanced text");
                
                var fallbackTitle = GenerateWithEnhancedText(content, options);
                
                if (_enableAnalytics)
                {
                    var duration = DateTime.UtcNow - startTime;
                    await TrackTitleGeneration(strategy, fallbackTitle, content, options, duration, success: false, error: ex.Message);
                }
                
                return fallbackTitle;
            }
        }

        /// <summary>
        /// Synchronous version for backward compatibility
        /// </summary>
        public string GenerateTitle(string content, TitleGenerationOptions options = null)
        {
            return GenerateTitleAsync(content, options).GetAwaiter().GetResult();
        }

        /// <summary>
        /// Determine the best strategy for the given content
        /// </summary>
        private TitleGenerationStrategy DetermineStrategy(string content, TitleGenerationOptions options)
        {
            // FORCE Hugging Face usage for ALL content
            _logger.LogInformation("Forcing Hugging Face strategy for all content");

            // Validate that Hugging Face is enabled
            if (!_enableHuggingFace)
            {
                throw new InvalidOperationException("Hugging Face is disabled but required for title generation");
            }

            // Always use Hugging Face - no fallbacks
            return TitleGenerationStrategy.HuggingFace;
        }

        /// <summary>
        /// Check if content would benefit from AI analysis
        /// </summary>
        private bool WouldBenefitFromAI(string content)
        {
            var lowerContent = content.ToLowerInvariant();
            
            // Technical content with multiple concepts
            var technicalTerms = new[] { "algorithm", "implementation", "methodology", "framework", "analysis", "optimization" };
            var technicalScore = technicalTerms.Count(term => lowerContent.Contains(term));
            
            // Complex sentence structure
            var sentences = content.Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
            var hasComplexStructure = sentences.Length >= 3 && content.Contains(':') && content.Contains(';');
            
            // Multiple topics/concepts
            var conceptConnectors = new[] { " and ", " also ", " furthermore ", " however ", " although " };
            var conceptScore = conceptConnectors.Count(connector => lowerContent.Contains(connector));
            
            return technicalScore >= 2 || hasComplexStructure || conceptScore >= 2;
        }

        /// <summary>
        /// Generate title using Hugging Face with timeout
        /// </summary>
        private async Task<string> GenerateWithHuggingFace(string content, TitleGenerationOptions options)
        {
            _logger.LogInformation($"[HYBRID DEBUG] Calling HuggingFace service (letting it handle its own {_aiTimeoutMs}ms timeout)...");
            // Let the HuggingFaceTitleGenerationService handle its own timeout (60 seconds)
            // instead of creating a separate CancellationTokenSource that might override it
            return await _huggingFaceService.GenerateTitleAsync(content, options.ContentType, CancellationToken.None);
        }

        /// <summary>
        /// Generate title using enhanced text processing
        /// </summary>
        private string GenerateWithEnhancedText(string content, TitleGenerationOptions options)
        {
            return _enhancedTextService.GenerateTitleFromContent(content, options.ContentType);
        }

        /// <summary>
        /// Generate title using hybrid approach (try Hugging Face first, fallback to enhanced text)
        /// </summary>
        private async Task<string> GenerateWithHybridApproach(string content, TitleGenerationOptions options)
        {
            try
            {
                // Try Hugging Face first with shorter timeout for hybrid mode
                using var cts = new CancellationTokenSource(TimeSpan.FromMilliseconds(_aiTimeoutMs / 2));
                var aiTitle = await _huggingFaceService.GenerateTitleAsync(content, options.ContentType, cts.Token);

                // Validate AI result
                if (!string.IsNullOrWhiteSpace(aiTitle) && aiTitle.Length >= 3)
                {
                    _logger.LogDebug("Hybrid approach: Hugging Face title successful");
                    return aiTitle;
                }
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Hybrid approach: Hugging Face failed, using enhanced text");
            }

            // Fallback to enhanced text processing
            return GenerateWithEnhancedText(content, options);
        }

        /// <summary>
        /// Track title generation analytics
        /// </summary>
        private async Task TrackTitleGeneration(
            TitleGenerationStrategy strategy, 
            string title, 
            string content, 
            TitleGenerationOptions options, 
            TimeSpan duration, 
            bool success, 
            string error = null)
        {
            try
            {
                var analytics = new TitleGenerationAnalytics
                {
                    Strategy = strategy.ToString(),
                    ContentType = options.ContentType,
                    ContentLength = content?.Length ?? 0,
                    TitleLength = title?.Length ?? 0,
                    Duration = duration,
                    Success = success,
                    Error = error,
                    Timestamp = DateTime.UtcNow
                };

                // Log analytics (could be sent to analytics service)
                _logger.LogInformation("Title generation: {Strategy} | {Duration}ms | Success: {Success} | Title: '{Title}'",
                    analytics.Strategy, analytics.Duration.TotalMilliseconds, analytics.Success, title);

                // TODO: Send to analytics service if needed
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to track title generation analytics");
            }
        }

        /// <summary>
        /// Check if a title is meaningful
        /// </summary>
        public bool IsMeaningfulTitle(string title, string contentType = "general")
        {
            return _enhancedTextService.IsMeaningfulTitle(title, contentType);
        }
    }

    /// <summary>
    /// Title generation strategy options
    /// </summary>
    public enum TitleGenerationStrategy
    {
        EnhancedText,
        HuggingFace,
        Hybrid
    }

    /// <summary>
    /// Options for title generation
    /// </summary>
    public class TitleGenerationOptions
    {
        /// <summary>
        /// Content type (note, atom, concept, etc.)
        /// </summary>
        public string ContentType { get; set; } = "general";

        /// <summary>
        /// Allow AI-powered generation
        /// </summary>
        public bool AllowAI { get; set; } = true;

        /// <summary>
        /// Prefer AI over enhanced text processing
        /// </summary>
        public bool PreferAI { get; set; } = false;

        /// <summary>
        /// Use hybrid approach (try AI first, fallback to enhanced text)
        /// </summary>
        public bool UseHybridApproach { get; set; } = true;

        /// <summary>
        /// User ID for personalization (future use)
        /// </summary>
        public string UserId { get; set; }
    }

    /// <summary>
    /// Analytics data for title generation
    /// </summary>
    public class TitleGenerationAnalytics
    {
        public string Strategy { get; set; }
        public string ContentType { get; set; }
        public int ContentLength { get; set; }
        public int TitleLength { get; set; }
        public TimeSpan Duration { get; set; }
        public bool Success { get; set; }
        public string Error { get; set; }
        public DateTime Timestamp { get; set; }
    }
}
