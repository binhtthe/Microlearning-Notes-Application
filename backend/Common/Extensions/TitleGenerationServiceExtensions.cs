using Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using System;

namespace Common.Extensions
{
    /// <summary>
    /// Extension methods for configuring title generation services
    /// </summary>
    public static class TitleGenerationServiceExtensions
    {
        /// <summary>
        /// Add title generation services to the service collection
        /// </summary>
        public static IServiceCollection AddTitleGenerationServices(this IServiceCollection services, IConfiguration configuration)
        {
            // Register base services
            services.AddSingleton<EnhancedTitleGenerationService>();

            // Register Hugging Face service
            services.AddSingleton<HuggingFaceTitleGenerationService>();

            // Register hybrid service as the main interface
            services.AddSingleton<HybridTitleGenerationService>();

            // Register legacy interface for backward compatibility
            services.AddSingleton<ITitleGenerationService>(provider =>
                new TitleGenerationServiceAdapter(provider.GetRequiredService<HybridTitleGenerationService>()));

            return services;
        }

        /// <summary>
        /// Add title generation services with custom configuration
        /// </summary>
        public static IServiceCollection AddTitleGenerationServices(
            this IServiceCollection services, 
            IConfiguration configuration,
            Action<TitleGenerationConfig> configureOptions)
        {
            // Configure options
            var config = new TitleGenerationConfig();
            configureOptions(config);
            services.AddSingleton(config);

            return services.AddTitleGenerationServices(configuration);
        }
    }

    /// <summary>
    /// Configuration options for title generation
    /// </summary>
    public class TitleGenerationConfig
    {
        /// <summary>
        /// Enable Hugging Face integration
        /// </summary>
        public bool EnableHuggingFace { get; set; } = false;

        /// <summary>
        /// English model for Hugging Face
        /// </summary>
        public string EnglishModel { get; set; } = "sshleifer/distilbart-cnn-12-6";

        /// <summary>
        /// Vietnamese model for Hugging Face
        /// </summary>
        public string VietnameseModel { get; set; } = "vinai/bartpho-word";

        /// <summary>
        /// Use GPU for inference
        /// </summary>
        public bool UseGPU { get; set; } = false;

        /// <summary>
        /// Maximum tokens for generated titles
        /// </summary>
        public int MaxTokens { get; set; } = 15;

        /// <summary>
        /// Minimum tokens for generated titles
        /// </summary>
        public int MinTokens { get; set; } = 3;

        /// <summary>
        /// Timeout for AI requests in milliseconds
        /// </summary>
        public int AITimeoutMs { get; set; } = 10000;

        /// <summary>
        /// Enable analytics tracking
        /// </summary>
        public bool EnableAnalytics { get; set; } = true;

        /// <summary>
        /// Default to hybrid approach
        /// </summary>
        public bool UseHybridByDefault { get; set; } = true;
    }

    /// <summary>
    /// Legacy interface for backward compatibility
    /// </summary>
    public interface ITitleGenerationService
    {
        string GenerateTitleFromContent(string content, string contentType = "general");
        bool IsMeaningfulTitle(string title, string contentType = "general");
    }

    /// <summary>
    /// Adapter to maintain backward compatibility with existing code
    /// </summary>
    public class TitleGenerationServiceAdapter : ITitleGenerationService
    {
        private readonly HybridTitleGenerationService _hybridService;

        public TitleGenerationServiceAdapter(HybridTitleGenerationService hybridService)
        {
            _hybridService = hybridService ?? throw new ArgumentNullException(nameof(hybridService));
        }

        public string GenerateTitleFromContent(string content, string contentType = "general")
        {
            var options = new TitleGenerationOptions
            {
                ContentType = contentType,
                AllowAI = true,
                UseHybridApproach = true
            };

            return _hybridService.GenerateTitle(content, options);
        }

        public bool IsMeaningfulTitle(string title, string contentType = "general")
        {
            return _hybridService.IsMeaningfulTitle(title, contentType);
        }
    }
}
