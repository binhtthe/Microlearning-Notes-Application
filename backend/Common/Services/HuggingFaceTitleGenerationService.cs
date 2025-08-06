using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Common.Services
{
    /// <summary>
    /// Response model for Python Lambda title generation
    /// </summary>
    public class TitleGenerationResponse
    {
        public string Title { get; set; }
        public string ContentType { get; set; }
        public string Language { get; set; }
        public int ProcessingTimeMs { get; set; }
        public string Error { get; set; }
        public string FallbackTitle { get; set; }
    }
    /// <summary>
    /// Hugging Face-powered title generation service via Python Lambda microservice
    /// </summary>
    public class HuggingFaceTitleGenerationService : IDisposable
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<HuggingFaceTitleGenerationService> _logger;
        private readonly EnhancedTitleGenerationService _fallbackService;
        private readonly HttpClient _httpClient;

        private readonly bool _isEnabled;
        private readonly string _pythonLambdaUrl;
        private readonly int _timeoutMs;
        private readonly bool _useFallbackOnError;

        public HuggingFaceTitleGenerationService(
            IConfiguration configuration,
            ILogger<HuggingFaceTitleGenerationService> logger,
            EnhancedTitleGenerationService fallbackService)
        {
            _configuration = configuration ?? throw new ArgumentNullException(nameof(configuration));
            _logger = logger ?? throw new ArgumentNullException(nameof(logger));
            _fallbackService = fallbackService ?? throw new ArgumentNullException(nameof(fallbackService));

            // Initialize HTTP client
            _httpClient = new HttpClient();

            // Load configuration
            _isEnabled = _configuration.GetValue<bool>("HuggingFace:EnableTitleGeneration", false);
            _pythonLambdaUrl = _configuration["HuggingFace:PythonLambdaUrl"];
            _timeoutMs = _configuration.GetValue<int>("HuggingFace:TimeoutMs", 30000); // 30 seconds for Lambda calls
            _useFallbackOnError = _configuration.GetValue<bool>("HuggingFace:UseFallbackOnError", true);

            // Configure HTTP client
            _httpClient.Timeout = TimeSpan.FromMilliseconds(_timeoutMs);
            _httpClient.DefaultRequestHeaders.Add("User-Agent", "MicrolearningApp-DotNet/1.0");

            _logger.LogInformation($"HuggingFace service initialized. Enabled: {_isEnabled}, Lambda URL: {!string.IsNullOrEmpty(_pythonLambdaUrl)}");
        }

        /// <summary>
        /// Generate title using Python Lambda microservice with intelligent fallback
        /// </summary>
        public async Task<string> GenerateTitleAsync(string content, string contentType = "general", CancellationToken cancellationToken = default)
        {
            // Always have a fallback ready
            var fallbackTitle = _fallbackService.GenerateTitleFromContent(content, contentType);

            // Check if Hugging Face is enabled and configured
            if (!_isEnabled || string.IsNullOrEmpty(_pythonLambdaUrl))
            {
                _logger.LogDebug("Hugging Face title generation disabled or not configured, using fallback");
                return fallbackTitle;
            }

            // Check if content is suitable for AI processing
            if (!ShouldUseAI(content))
            {
                _logger.LogDebug("Content not suitable for AI processing, using fallback");
                return fallbackTitle;
            }

            try
            {
                // Call Python Lambda microservice
                var aiTitle = await CallPythonLambda(content, contentType, cancellationToken);

                // Validate AI-generated title
                if (IsValidAITitle(aiTitle, content))
                {
                    _logger.LogInformation("Successfully generated Hugging Face title via Python Lambda: '{Title}'", aiTitle);
                    return aiTitle;
                }
                else
                {
                    _logger.LogWarning("Python Lambda title failed validation, using fallback");
                    return _useFallbackOnError ? fallbackTitle : aiTitle ?? fallbackTitle;
                }
            }
            catch (OperationCanceledException)
            {
                _logger.LogInformation("Python Lambda request cancelled, using fallback");
                return _useFallbackOnError ? fallbackTitle : "Untitled";
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error calling Python Lambda for title generation, using fallback");
                return _useFallbackOnError ? fallbackTitle : "Untitled";
            }
        }

        /// <summary>
        /// Call Python Lambda microservice for title generation
        /// </summary>
        private async Task<string> CallPythonLambda(string content, string contentType, CancellationToken cancellationToken)
        {
            var requestPayload = new
            {
                content = content,
                contentType = contentType,
                language = "auto"
            };

            var jsonContent = JsonSerializer.Serialize(requestPayload);
            var httpContent = new StringContent(jsonContent, Encoding.UTF8, "application/json");

            _logger.LogDebug("Calling Python Lambda for title generation. Content length: {Length}, Type: {Type}",
                content.Length, contentType);

            var response = await _httpClient.PostAsync(_pythonLambdaUrl, httpContent, cancellationToken);

            if (response.IsSuccessStatusCode)
            {
                var responseContent = await response.Content.ReadAsStringAsync();
                var result = JsonSerializer.Deserialize<TitleGenerationResponse>(responseContent);

                _logger.LogDebug("Python Lambda response: Title='{Title}', ProcessingTime={Time}ms",
                    result?.Title, result?.ProcessingTimeMs);

                return result?.Title;
            }
            else
            {
                var errorContent = await response.Content.ReadAsStringAsync();
                _logger.LogWarning("Python Lambda returned error {StatusCode}: {Error}",
                    response.StatusCode, errorContent);
                return null;
            }
        }

        /// <summary>
        /// Check if content is suitable for AI processing
        /// </summary>
        private bool ShouldUseAI(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return false;

            // Content should be substantial enough for AI processing
            var cleanContent = content.Trim();

            // Minimum length check
            if (cleanContent.Length < 20)
                return false;

            // Should contain meaningful words (not just numbers/symbols)
            var wordCount = cleanContent.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries).Length;
            if (wordCount < 3)
                return false;

            // Avoid processing content that's already a title-like format
            if (cleanContent.Length < 100 && !cleanContent.Contains('.') && !cleanContent.Contains('\n'))
                return false;

            return true;
        }

        /// <summary>
        /// Validate AI-generated title quality
        /// </summary>
        private bool IsValidAITitle(string aiTitle, string originalContent)
        {
            if (string.IsNullOrWhiteSpace(aiTitle))
                return false;

            var title = aiTitle.Trim();

            // Length checks
            if (title.Length < 3 || title.Length > 200)
                return false;

            // Should not be identical to original content (truncated)
            if (originalContent.StartsWith(title, StringComparison.OrdinalIgnoreCase))
                return false;

            // Should contain meaningful words
            var words = title.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
            if (words.Length == 0)
                return false;

            // Avoid titles that are just numbers or symbols
            if (title.All(c => char.IsDigit(c) || char.IsPunctuation(c) || char.IsWhiteSpace(c)))
                return false;

            return true;
        }
        /// <summary>
        /// Dispose resources
        /// </summary>
        public void Dispose()
        {
            try
            {
                _httpClient?.Dispose();
                _logger.LogDebug("HuggingFace service disposed");
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Error disposing HuggingFace service");
            }
        }
    }
}
