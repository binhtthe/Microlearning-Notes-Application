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
            _timeoutMs = _configuration.GetValue<int>("HuggingFace:TimeoutMs", 60000); // 60 seconds for Lambda calls
            _useFallbackOnError = _configuration.GetValue<bool>("HuggingFace:UseFallbackOnError", true);

            // Configure HTTP client
            _httpClient.Timeout = TimeSpan.FromMilliseconds(_timeoutMs);
            _httpClient.DefaultRequestHeaders.Add("User-Agent", "MicrolearningApp-DotNet/1.0");

            _logger.LogInformation($"HuggingFace service initialized. Enabled: {_isEnabled}, Lambda URL: '{_pythonLambdaUrl}', Timeout: {_timeoutMs}ms, UseFallback: {_useFallbackOnError}");
        }

        /// <summary>
        /// Generate title using Python Lambda microservice with specialized title generation model
        /// </summary>
        public async Task<string> GenerateTitleAsync(string content, string contentType = "general", CancellationToken cancellationToken = default)
        {
            // Check configuration
            if (!_isEnabled || string.IsNullOrEmpty(_pythonLambdaUrl))
            {
                throw new InvalidOperationException("Hugging Face title generation is not properly configured. Python Lambda URL is required.");
            }

            // Log the attempt
            _logger.LogInformation("Starting Hugging Face title generation via Python Lambda (specialized model)");
            _logger.LogDebug("Content length: {Length}, Content type: {Type}", content?.Length ?? 0, contentType);
            _logger.LogInformation($"[HUGGINGFACE DEBUG] HTTP Client timeout: {_httpClient.Timeout.TotalMilliseconds}ms, CancellationToken timeout: {(cancellationToken.CanBeCanceled ? "provided" : "none")}");

            var startTime = DateTime.UtcNow;

            try
            {
                // Call Python Lambda microservice
                var aiTitle = await CallPythonLambda(content, contentType, cancellationToken);

                var duration = DateTime.UtcNow - startTime;
                _logger.LogInformation("Python Lambda call completed in {Duration}ms", duration.TotalMilliseconds);

                // Validate AI-generated title
                if (IsValidAITitle(aiTitle, content))
                {
                    _logger.LogInformation("Successfully generated Hugging Face title: '{Title}' (took {Duration}ms)",
                        aiTitle, duration.TotalMilliseconds);
                    return aiTitle;
                }
                else
                {
                    _logger.LogWarning("Python Lambda generated invalid title: '{Title}' - using fallback", aiTitle);
                    throw new InvalidOperationException($"Python Lambda generated invalid title: '{aiTitle}'");
                }
            }
            catch (OperationCanceledException)
            {
                var duration = DateTime.UtcNow - startTime;
                _logger.LogError("Python Lambda request timed out after {Duration}ms", duration.TotalMilliseconds);
                throw new TimeoutException($"Python Lambda request timed out after {duration.TotalMilliseconds}ms. Consider increasing timeout or optimizing Lambda cold start.");
            }
            catch (Exception ex) when (!(ex is InvalidOperationException || ex is TimeoutException))
            {
                var duration = DateTime.UtcNow - startTime;
                _logger.LogError(ex, "Python Lambda error after {Duration}ms: {Message}", duration.TotalMilliseconds, ex.Message);
                throw new InvalidOperationException($"Python Lambda error: {ex.Message}", ex);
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

            _logger.LogDebug("Calling Python Lambda for title generation. URL: {Url}, Content length: {Length}, Type: {Type}",
                _pythonLambdaUrl, content.Length, contentType);

            try
            {
                _logger.LogInformation($"[HUGGINGFACE DEBUG] Making HTTP POST to {_pythonLambdaUrl}...");
                var response = await _httpClient.PostAsync(_pythonLambdaUrl, httpContent, cancellationToken);

                if (response.IsSuccessStatusCode)
                {
                    var responseContent = await response.Content.ReadAsStringAsync();
                    _logger.LogDebug("Raw Lambda response: {Response}", responseContent);

                    try
                    {
                        var result = JsonSerializer.Deserialize<TitleGenerationResponse>(responseContent, new JsonSerializerOptions
                        {
                            PropertyNameCaseInsensitive = true
                        });

                        _logger.LogDebug("Parsed Lambda response: Title='{Title}', ProcessingTime={Time}ms, Error='{Error}'",
                            result?.Title, result?.ProcessingTimeMs, result?.Error);

                        if (!string.IsNullOrEmpty(result?.Error))
                        {
                            _logger.LogWarning("Python Lambda reported error: {Error}", result.Error);
                        }

                        return result?.Title;
                    }
                    catch (JsonException ex)
                    {
                        _logger.LogError(ex, "Failed to parse Lambda response JSON: {Response}", responseContent);
                        return null;
                    }
                }
                else
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    _logger.LogError("Python Lambda returned error {StatusCode}: {Error}",
                        response.StatusCode, errorContent);
                    return null;
                }
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(ex, "HTTP request to Python Lambda failed: {Message}", ex.Message);
                throw;
            }
            catch (TaskCanceledException ex) when (ex.InnerException is TimeoutException)
            {
                _logger.LogError("Python Lambda request timed out: {Message}", ex.Message);
                throw new OperationCanceledException("Lambda request timed out", ex);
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
