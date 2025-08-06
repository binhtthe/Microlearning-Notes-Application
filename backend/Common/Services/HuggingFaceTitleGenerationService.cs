using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Python.Runtime;
using System.IO;

namespace Common.Services
{
    /// <summary>
    /// Hugging Face-powered local AI title generation service
    /// </summary>
    public class HuggingFaceTitleGenerationService : IDisposable
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<HuggingFaceTitleGenerationService> _logger;
        private readonly EnhancedTitleGenerationService _fallbackService;
        private readonly SemaphoreSlim _modelSemaphore;
        
        private readonly bool _isEnabled;
        private readonly string _englishModel;
        private readonly string _vietnameseModel;
        private readonly int _maxTokens;
        private readonly int _minTokens;
        private readonly bool _useGpu;
        
        // Python objects for models
        private dynamic _englishPipeline;
        private dynamic _vietnamesePipeline;
        private dynamic _languageDetector;
        private bool _modelsInitialized = false;
        private readonly object _initLock = new object();

        public HuggingFaceTitleGenerationService(
            IConfiguration configuration,
            ILogger<HuggingFaceTitleGenerationService> logger,
            EnhancedTitleGenerationService fallbackService)
        {
            _configuration = configuration ?? throw new ArgumentNullException(nameof(configuration));
            _logger = logger ?? throw new ArgumentNullException(nameof(logger));
            _fallbackService = fallbackService ?? throw new ArgumentNullException(nameof(fallbackService));

            // Load configuration
            _isEnabled = _configuration.GetValue<bool>("HuggingFace:EnableTitleGeneration", false);
            _englishModel = _configuration["HuggingFace:EnglishModel"] ?? "sshleifer/distilbart-cnn-12-6";
            _vietnameseModel = _configuration["HuggingFace:VietnameseModel"] ?? "vinai/bartpho-word";
            _maxTokens = _configuration.GetValue<int>("HuggingFace:MaxTokens", 15);
            _minTokens = _configuration.GetValue<int>("HuggingFace:MinTokens", 3);
            _useGpu = _configuration.GetValue<bool>("HuggingFace:UseGPU", false);

            // Initialize semaphore for model access control
            _modelSemaphore = new SemaphoreSlim(1, 1);

            // Initialize Python runtime if enabled
            if (_isEnabled)
            {
                InitializePythonRuntime();
            }
        }

        /// <summary>
        /// Generate title using Hugging Face models with intelligent fallback
        /// </summary>
        public async Task<string> GenerateTitleAsync(string content, string contentType = "general", CancellationToken cancellationToken = default)
        {
            // Always have a fallback ready
            var fallbackTitle = _fallbackService.GenerateTitleFromContent(content, contentType);

            // Check if Hugging Face is enabled
            if (!_isEnabled)
            {
                _logger.LogDebug("Hugging Face title generation disabled, using fallback");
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
                // Ensure models are initialized
                await EnsureModelsInitialized();

                // Generate title using appropriate model
                var aiTitle = await GenerateHuggingFaceTitle(content, contentType, cancellationToken);
                
                // Validate AI-generated title
                if (IsValidAITitle(aiTitle, content))
                {
                    _logger.LogInformation("Successfully generated Hugging Face title: '{Title}'", aiTitle);
                    return aiTitle;
                }
                else
                {
                    _logger.LogWarning("Hugging Face title failed validation, using fallback");
                    return fallbackTitle;
                }
            }
            catch (OperationCanceledException)
            {
                _logger.LogInformation("Hugging Face request cancelled, using fallback");
                return fallbackTitle;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error generating Hugging Face title, using fallback");
                return fallbackTitle;
            }
        }

        /// <summary>
        /// Initialize Python runtime and import required libraries
        /// </summary>
        private void InitializePythonRuntime()
        {
            try
            {
                if (!PythonEngine.IsInitialized)
                {
                    PythonEngine.Initialize();
                    PythonEngine.BeginAllowThreads();
                }
                _logger.LogInformation("Python runtime initialized for Hugging Face models");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to initialize Python runtime");
                throw;
            }
        }

        /// <summary>
        /// Ensure models are loaded and ready
        /// </summary>
        private async Task EnsureModelsInitialized()
        {
            if (_modelsInitialized)
                return;

            await _modelSemaphore.WaitAsync();
            try
            {
                if (_modelsInitialized)
                    return;

                await Task.Run(() =>
                {
                    lock (_initLock)
                    {
                        if (_modelsInitialized)
                            return;

                        using (Py.GIL())
                        {
                            _logger.LogInformation("Loading Hugging Face models...");

                            // Import required libraries
                            dynamic transformers = Py.Import("transformers");
                            dynamic torch = Py.Import("torch");
                            dynamic langdetect = Py.Import("langdetect");

                            // Set device
                            string device = _useGpu && torch.cuda.is_available() ? "cuda" : "cpu";
                            _logger.LogInformation("Using device: {Device}", device);

                            // Initialize English model
                            _logger.LogInformation("Loading English model: {Model}", _englishModel);
                            _englishPipeline = transformers.pipeline(
                                "summarization",
                                model: _englishModel,
                                device: device == "cuda" ? 0 : -1,
                                torch_dtype: _useGpu ? torch.float16 : torch.float32
                            );

                            // Initialize Vietnamese model
                            _logger.LogInformation("Loading Vietnamese model: {Model}", _vietnameseModel);
                            _vietnamesePipeline = transformers.pipeline(
                                "summarization",
                                model: _vietnameseModel,
                                device: device == "cuda" ? 0 : -1,
                                torch_dtype: _useGpu ? torch.float16 : torch.float32
                            );

                            // Initialize language detector
                            _languageDetector = langdetect;

                            _modelsInitialized = true;
                            _logger.LogInformation("Hugging Face models loaded successfully");
                        }
                    }
                });
            }
            finally
            {
                _modelSemaphore.Release();
            }
        }

        /// <summary>
        /// Generate title using Hugging Face models
        /// </summary>
        private async Task<string> GenerateHuggingFaceTitle(string content, string contentType, CancellationToken cancellationToken)
        {
            return await Task.Run(() =>
            {
                using (Py.GIL())
                {
                    try
                    {
                        // Detect language
                        var language = DetectLanguage(content);
                        _logger.LogDebug("Detected language: {Language}", language);

                        // Choose appropriate model
                        dynamic pipeline = language == "vi" ? _vietnamesePipeline : _englishPipeline;

                        // Prepare content for summarization
                        var processedContent = PrepareContentForSummarization(content, language);

                        // Generate summary/title
                        var result = pipeline(
                            processedContent,
                            max_length: _maxTokens,
                            min_length: _minTokens,
                            do_sample: false,
                            early_stopping: true,
                            num_beams: 4,
                            length_penalty: 2.0,
                            no_repeat_ngram_size: 3
                        );

                        // Extract generated text
                        var generatedTitle = result[0]["summary_text"].ToString();
                        return CleanAITitle(generatedTitle, language);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error in Hugging Face model inference");
                        throw;
                    }
                }
            }, cancellationToken);
        }

        /// <summary>
        /// Detect content language
        /// </summary>
        private string DetectLanguage(string content)
        {
            try
            {
                using (Py.GIL())
                {
                    var cleanContent = StripHtmlAndClean(content);
                    if (cleanContent.Length < 10)
                        return "en"; // Default to English for short content

                    var detectedLang = _languageDetector.detect(cleanContent).ToString();
                    
                    // Map detected languages to supported models
                    return detectedLang switch
                    {
                        "vi" => "vi",
                        _ => "en"
                    };
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Language detection failed, defaulting to English");
                return "en";
            }
        }

        /// <summary>
        /// Prepare content for summarization
        /// </summary>
        private string PrepareContentForSummarization(string content, string language)
        {
            var cleanContent = StripHtmlAndClean(content);
            
            // Truncate if too long (models have token limits)
            var maxLength = language == "vi" ? 800 : 1000; // Vietnamese tokens are typically longer
            if (cleanContent.Length > maxLength)
            {
                cleanContent = cleanContent.Substring(0, maxLength);
                // Try to end at sentence boundary
                var lastSentenceEnd = Math.Max(
                    cleanContent.LastIndexOf('.'),
                    Math.Max(cleanContent.LastIndexOf('!'), cleanContent.LastIndexOf('?'))
                );
                if (lastSentenceEnd > maxLength * 0.7)
                {
                    cleanContent = cleanContent.Substring(0, lastSentenceEnd + 1);
                }
            }

            // Add context for better title generation
            var prompt = language == "vi" 
                ? $"Tạo tiêu đề ngắn gọn cho nội dung sau: {cleanContent}"
                : $"Generate a concise title for the following content: {cleanContent}";

            return prompt;
        }

        /// <summary>
        /// Clean and validate AI-generated title
        /// </summary>
        private string CleanAITitle(string title, string language)
        {
            if (string.IsNullOrWhiteSpace(title))
                return title;

            // Remove common prefixes
            var prefixes = language == "vi" 
                ? new[] { "tiêu đề:", "tạo tiêu đề", "nội dung:", "chủ đề:" }
                : new[] { "title:", "generate", "content:", "topic:", "summary:" };

            var lowerTitle = title.ToLowerInvariant();
            foreach (var prefix in prefixes)
            {
                if (lowerTitle.StartsWith(prefix))
                {
                    title = title.Substring(prefix.Length).Trim();
                    break;
                }
            }

            // Remove quotes using string replacement (avoids character literal issues)
            title = title.Trim('"', '\'');
            title = title.Replace(""", "").Replace(""", ""); // Smart double quotes
            title = title.Replace("'", "").Replace("'", ""); // Smart single quotes
            title = title.Trim();
            // Ensure proper length
            if (title.Length > 50)
            {
                var truncated = title.Substring(0, 47);
                var lastSpace = truncated.LastIndexOf(' ');
                if (lastSpace > 25)
                    title = truncated.Substring(0, lastSpace) + "...";
                else
                    title = truncated + "...";
            }

            // Capitalize appropriately
            return CapitalizeTitle(title, language);
        }

        /// <summary>
        /// Capitalize title based on language
        /// </summary>
        private string CapitalizeTitle(string title, string language)
        {
            if (string.IsNullOrEmpty(title))
                return title;

            if (language == "vi")
            {
                // Vietnamese: capitalize first letter only
                return char.ToUpper(title[0]) + title.Substring(1).ToLower();
            }
            else
            {
                // English: title case
                var words = title.Split(' ');
                var capitalizedWords = words.Select((word, index) =>
                {
                    if (string.IsNullOrEmpty(word)) return word;
                    
                    // Always capitalize first and last word
                    if (index == 0 || index == words.Length - 1)
                        return char.ToUpper(word[0]) + word.Substring(1).ToLower();
                    
                    // Don't capitalize small words
                    var lowerWord = word.ToLower();
                    if (new[] { "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by" }.Contains(lowerWord))
                        return lowerWord;
                    
                    return char.ToUpper(word[0]) + word.Substring(1).ToLower();
                });

                return string.Join(" ", capitalizedWords);
            }
        }

        /// <summary>
        /// Strip HTML and clean content
        /// </summary>
        private string StripHtmlAndClean(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return content;

            // Remove HTML tags
            var htmlTagPattern = @"<[^>]*>";
            var strippedContent = Regex.Replace(content, htmlTagPattern, "");
            
            // Clean up whitespace
            strippedContent = Regex.Replace(strippedContent, @"\s+", " ");
            
            return strippedContent.Trim();
        }

        /// <summary>
        /// Determine if content should use AI processing
        /// </summary>
        private bool ShouldUseAI(string content)
        {
            if (string.IsNullOrWhiteSpace(content))
                return false;

            var cleanContent = content.Trim();

            // Use AI for content that would benefit from summarization
            return cleanContent.Length > 50 && // Minimum length for meaningful analysis
                   cleanContent.Length < 2000 && // Maximum length to avoid memory issues
                   (ContainsMultipleSentences(cleanContent) || 
                    ContainsTechnicalTerms(cleanContent));
        }

        /// <summary>
        /// Check if content contains multiple sentences
        /// </summary>
        private bool ContainsMultipleSentences(string content)
        {
            var sentences = content.Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
            return sentences.Length >= 2;
        }

        /// <summary>
        /// Check if content contains technical terms
        /// </summary>
        private bool ContainsTechnicalTerms(string content)
        {
            var technicalTerms = new[] 
            { 
                "algorithm", "implementation", "methodology", "framework", "architecture",
                "analysis", "optimization", "integration", "configuration", "deployment",
                "thuật toán", "phương pháp", "kiến trúc", "phân tích", "tối ưu" // Vietnamese terms
            };
            var lowerContent = content.ToLowerInvariant();
            return technicalTerms.Any(term => lowerContent.Contains(term));
        }

        /// <summary>
        /// Validate AI-generated title quality
        /// </summary>
        private bool IsValidAITitle(string aiTitle, string content)
        {
            if (string.IsNullOrWhiteSpace(aiTitle))
                return false;

            // Check minimum length
            if (aiTitle.Length < 3)
                return false;

            // Check for generic/placeholder titles
            var genericTitles = new[] { "title", "untitled", "content", "text", "document", "note", "atom", "tiêu đề", "nội dung" };
            if (genericTitles.Contains(aiTitle.ToLowerInvariant().Trim()))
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
                _modelSemaphore?.Dispose();
                
                if (PythonEngine.IsInitialized)
                {
                    using (Py.GIL())
                    {
                        _englishPipeline?.Dispose();
                        _vietnamesePipeline?.Dispose();
                        _languageDetector?.Dispose();
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Error disposing Hugging Face service");
            }
        }
    }
}
