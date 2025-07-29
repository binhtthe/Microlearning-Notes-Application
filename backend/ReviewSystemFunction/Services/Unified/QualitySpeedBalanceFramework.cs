using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Diagnostics;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Quality-Speed Balance Framework for optimizing educational effectiveness
    /// Ensures optimal balance between processing speed and educational quality
    /// </summary>
    public class QualitySpeedBalanceFramework
    {
        private readonly QualityAssuranceService _qualityService;
        private readonly Dictionary<string, BalanceConfiguration> _configurations;
        private readonly List<PerformanceMetric> _performanceHistory;

        public QualitySpeedBalanceFramework(QualityAssuranceService qualityService)
        {
            _qualityService = qualityService ?? throw new ArgumentNullException(nameof(qualityService));
            _configurations = InitializeBalanceConfigurations();
            _performanceHistory = new List<PerformanceMetric>();
        }

        /// <summary>
        /// Initialize predefined balance configurations
        /// </summary>
        private Dictionary<string, BalanceConfiguration> InitializeBalanceConfigurations()
        {
            return new Dictionary<string, BalanceConfiguration>
            {
                ["conservative"] = new BalanceConfiguration
                {
                    Name = "Conservative",
                    Description = "Prioritizes quality over speed - ideal for complex educational content",
                    RAGTimeout = 20,
                    QuestionGenerationTimeout = 25,
                    MaxConcurrentRequests = 5,
                    QualityThreshold = 0.90,
                    ExpectedSpeedMultiplier = 2.0,
                    UseCase = "Complex technical content, high-stakes assessments"
                },
                ["balanced"] = new BalanceConfiguration
                {
                    Name = "Balanced",
                    Description = "Optimal balance between quality and speed - recommended for most use cases",
                    RAGTimeout = 15,
                    QuestionGenerationTimeout = 20,
                    MaxConcurrentRequests = 8,
                    QualityThreshold = 0.85,
                    ExpectedSpeedMultiplier = 4.0,
                    UseCase = "General educational content, regular assessments"
                },
                ["aggressive"] = new BalanceConfiguration
                {
                    Name = "Aggressive",
                    Description = "Prioritizes speed while maintaining acceptable quality - for high-volume processing",
                    RAGTimeout = 10,
                    QuestionGenerationTimeout = 15,
                    MaxConcurrentRequests = 12,
                    QualityThreshold = 0.80,
                    ExpectedSpeedMultiplier = 6.0,
                    UseCase = "Simple content, practice questions, high-volume scenarios"
                },
                ["adaptive"] = new BalanceConfiguration
                {
                    Name = "Adaptive",
                    Description = "Dynamically adjusts based on content complexity and system load",
                    RAGTimeout = 15, // Base values, adjusted dynamically
                    QuestionGenerationTimeout = 20,
                    MaxConcurrentRequests = 10,
                    QualityThreshold = 0.85,
                    ExpectedSpeedMultiplier = 5.0,
                    UseCase = "Mixed content types, variable system loads"
                }
            };
        }

        /// <summary>
        /// Select optimal configuration based on context and requirements
        /// </summary>
        public async Task<BalanceConfiguration> SelectOptimalConfigurationAsync(
            List<QuestionGenerationRequest> requests,
            SystemLoadContext loadContext,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"🎯 Selecting optimal configuration for {requests.Count} requests");

                // Analyze content complexity
                var complexityAnalysis = AnalyzeContentComplexity(requests);
                
                // Analyze system load
                var loadAnalysis = AnalyzeSystemLoad(loadContext);
                
                // Determine optimal configuration
                var optimalConfig = DetermineOptimalConfiguration(complexityAnalysis, loadAnalysis, requests.Count);
                
                // Apply adaptive adjustments if using adaptive configuration
                if (optimalConfig.Name == "Adaptive")
                {
                    optimalConfig = ApplyAdaptiveAdjustments(optimalConfig, complexityAnalysis, loadAnalysis);
                }

                context.Logger.LogInformation($"✅ Selected configuration: {optimalConfig.Name} - {optimalConfig.Description}");
                
                return optimalConfig;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error selecting optimal configuration: {ex.Message}");
                return _configurations["balanced"]; // Safe fallback
            }
        }

        /// <summary>
        /// Monitor and validate quality-speed balance during processing
        /// </summary>
        public async Task<BalanceValidationResult> ValidateBalanceAsync(
            BalanceConfiguration config,
            List<UnifiedQuestionData> generatedQuestions,
            List<RAGContextResult> ragContexts,
            double processingTimeSeconds,
            ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"🔍 Validating quality-speed balance for {config.Name} configuration");

                var stopwatch = Stopwatch.StartNew();

                // Assess quality metrics
                var qualityMetrics = await AssessQualityMetricsAsync(generatedQuestions, ragContexts, context);
                
                // Assess speed metrics
                var speedMetrics = AssessSpeedMetrics(processingTimeSeconds, generatedQuestions.Count, config);
                
                // Calculate balance score
                var balanceScore = CalculateBalanceScore(qualityMetrics, speedMetrics, config);
                
                stopwatch.Stop();

                var validationResult = new BalanceValidationResult
                {
                    ValidationId = Guid.NewGuid().ToString(),
                    Configuration = config,
                    QualityMetrics = qualityMetrics,
                    SpeedMetrics = speedMetrics,
                    BalanceScore = balanceScore,
                    ValidationTimeMs = stopwatch.ElapsedMilliseconds,
                    Timestamp = DateTime.UtcNow,
                    IsOptimal = balanceScore >= 0.85,
                    Recommendations = GenerateBalanceRecommendations(qualityMetrics, speedMetrics, config)
                };

                // Record performance metric
                RecordPerformanceMetric(validationResult);

                context.Logger.LogInformation($"⚖️ Balance validation complete: Score {balanceScore:F3}, Optimal: {validationResult.IsOptimal}");

                return validationResult;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error validating balance: {ex.Message}");
                return CreateFallbackValidationResult(config);
            }
        }

        /// <summary>
        /// Analyze content complexity to inform configuration selection
        /// </summary>
        private ContentComplexityAnalysis AnalyzeContentComplexity(List<QuestionGenerationRequest> requests)
        {
            var totalLength = requests.Sum(r => r.Content?.Length ?? 0);
            var averageLength = requests.Count > 0 ? totalLength / requests.Count : 0;
            
            var technicalContentCount = requests.Count(r => 
                ContainsTechnicalTerms(r.Content) || r.Level >= 3);
            
            var multilingualCount = requests.Count(r => 
                ContainsVietnameseCharacters(r.Content));

            var complexityScore = CalculateComplexityScore(averageLength, technicalContentCount, multilingualCount, requests.Count);

            return new ContentComplexityAnalysis
            {
                TotalRequests = requests.Count,
                AverageContentLength = averageLength,
                TechnicalContentPercentage = (double)technicalContentCount / requests.Count * 100,
                MultilingualContentPercentage = (double)multilingualCount / requests.Count * 100,
                ComplexityScore = complexityScore,
                ComplexityLevel = GetComplexityLevel(complexityScore)
            };
        }

        /// <summary>
        /// Analyze system load context
        /// </summary>
        private SystemLoadAnalysis AnalyzeSystemLoad(SystemLoadContext loadContext)
        {
            var loadScore = CalculateLoadScore(loadContext);
            
            return new SystemLoadAnalysis
            {
                CurrentConcurrentRequests = loadContext.ConcurrentRequests,
                AvailableMemoryMB = loadContext.AvailableMemoryMB,
                CPUUtilizationPercent = loadContext.CPUUtilizationPercent,
                LoadScore = loadScore,
                LoadLevel = GetLoadLevel(loadScore),
                RecommendedMaxConcurrency = CalculateRecommendedConcurrency(loadContext)
            };
        }

        /// <summary>
        /// Determine optimal configuration based on analysis
        /// </summary>
        private BalanceConfiguration DetermineOptimalConfiguration(
            ContentComplexityAnalysis complexity,
            SystemLoadAnalysis load,
            int requestCount)
        {
            // High complexity or high load -> Conservative
            if (complexity.ComplexityLevel == "High" || load.LoadLevel == "High")
            {
                return _configurations["conservative"];
            }
            
            // Low complexity and low load -> Aggressive
            if (complexity.ComplexityLevel == "Low" && load.LoadLevel == "Low" && requestCount <= 5)
            {
                return _configurations["aggressive"];
            }
            
            // Mixed scenarios -> Adaptive
            if (complexity.ComplexityLevel == "Mixed" || load.LoadLevel == "Variable")
            {
                return _configurations["adaptive"];
            }
            
            // Default -> Balanced
            return _configurations["balanced"];
        }

        /// <summary>
        /// Apply adaptive adjustments to configuration
        /// </summary>
        private BalanceConfiguration ApplyAdaptiveAdjustments(
            BalanceConfiguration baseConfig,
            ContentComplexityAnalysis complexity,
            SystemLoadAnalysis load)
        {
            var adaptedConfig = new BalanceConfiguration
            {
                Name = baseConfig.Name,
                Description = baseConfig.Description + " (Adapted)",
                RAGTimeout = baseConfig.RAGTimeout,
                QuestionGenerationTimeout = baseConfig.QuestionGenerationTimeout,
                MaxConcurrentRequests = baseConfig.MaxConcurrentRequests,
                QualityThreshold = baseConfig.QualityThreshold,
                ExpectedSpeedMultiplier = baseConfig.ExpectedSpeedMultiplier,
                UseCase = baseConfig.UseCase
            };

            // Adjust timeouts based on complexity
            if (complexity.ComplexityScore > 0.8)
            {
                adaptedConfig.RAGTimeout += 5;
                adaptedConfig.QuestionGenerationTimeout += 5;
                adaptedConfig.QualityThreshold += 0.05;
            }
            else if (complexity.ComplexityScore < 0.4)
            {
                adaptedConfig.RAGTimeout -= 3;
                adaptedConfig.QuestionGenerationTimeout -= 3;
                adaptedConfig.ExpectedSpeedMultiplier += 1.0;
            }

            // Adjust concurrency based on load
            if (load.LoadScore > 0.8)
            {
                adaptedConfig.MaxConcurrentRequests = Math.Max(3, adaptedConfig.MaxConcurrentRequests - 3);
            }
            else if (load.LoadScore < 0.4)
            {
                adaptedConfig.MaxConcurrentRequests = Math.Min(15, adaptedConfig.MaxConcurrentRequests + 2);
            }

            return adaptedConfig;
        }

        /// <summary>
        /// Assess quality metrics for generated content
        /// </summary>
        private async Task<QualityMetrics> AssessQualityMetricsAsync(
            List<UnifiedQuestionData> questions,
            List<RAGContextResult> ragContexts,
            ILambdaContext context)
        {
            var qualityAssessments = new List<QualityAssessment>();

            // Assess each question's quality
            foreach (var question in questions)
            {
                var assessment = _qualityService.AssessQuestionQuality(
                    question,
                    question.AtomId, // Using AtomId as content placeholder
                    "english", // Default language
                    question.Metadata?.ContainsKey("difficulty") == true ? question.Metadata["difficulty"]?.ToString() ?? "medium" : "medium",
                    context
                );
                qualityAssessments.Add(assessment);
            }

            // Calculate aggregate metrics
            var overallQualities = qualityAssessments.Select(a => a.OverallQuality).ToList();
            var thresholdMetCount = qualityAssessments.Count(a => a.MeetsQualityThreshold);

            return new QualityMetrics
            {
                AverageQuality = overallQualities.Any() ? overallQualities.Average() : 0,
                MinimumQuality = overallQualities.Any() ? overallQualities.Min() : 0,
                MaximumQuality = overallQualities.Any() ? overallQualities.Max() : 0,
                QualityConsistency = CalculateConsistency(overallQualities),
                ThresholdComplianceRate = questions.Count > 0 ? (double)thresholdMetCount / questions.Count * 100 : 0,
                EducationalValueScore = qualityAssessments.Any() ? qualityAssessments.Average(a => a.EducationalValue) : 0
            };
        }

        /// <summary>
        /// Assess speed metrics for processing performance
        /// </summary>
        private SpeedMetrics AssessSpeedMetrics(double processingTimeSeconds, int itemCount, BalanceConfiguration config)
        {
            var expectedSequentialTime = itemCount * 5.0; // 5 seconds per item baseline
            var actualSpeedMultiplier = expectedSequentialTime / processingTimeSeconds;
            var targetAchieved = actualSpeedMultiplier >= config.ExpectedSpeedMultiplier * 0.8; // 80% of target

            return new SpeedMetrics
            {
                ProcessingTimeSeconds = processingTimeSeconds,
                ItemsProcessed = itemCount,
                ItemsPerSecond = processingTimeSeconds > 0 ? itemCount / processingTimeSeconds : 0,
                SpeedMultiplier = actualSpeedMultiplier,
                TargetSpeedMultiplier = config.ExpectedSpeedMultiplier,
                SpeedTargetAchieved = targetAchieved,
                EfficiencyScore = Math.Min(1.0, actualSpeedMultiplier / config.ExpectedSpeedMultiplier)
            };
        }

        /// <summary>
        /// Calculate balance score combining quality and speed metrics
        /// </summary>
        private double CalculateBalanceScore(QualityMetrics quality, SpeedMetrics speed, BalanceConfiguration config)
        {
            // Weighted combination of quality and speed
            var qualityWeight = 0.6; // Quality is more important
            var speedWeight = 0.4;

            var qualityScore = quality.AverageQuality;
            var speedScore = speed.EfficiencyScore;

            // Bonus for meeting thresholds
            var qualityBonus = quality.AverageQuality >= config.QualityThreshold ? 0.05 : 0;
            var speedBonus = speed.SpeedTargetAchieved ? 0.05 : 0;

            return (qualityScore * qualityWeight) + (speedScore * speedWeight) + qualityBonus + speedBonus;
        }

        /// <summary>
        /// Generate balance recommendations
        /// </summary>
        private List<string> GenerateBalanceRecommendations(
            QualityMetrics quality,
            SpeedMetrics speed,
            BalanceConfiguration config)
        {
            var recommendations = new List<string>();

            if (quality.AverageQuality < config.QualityThreshold)
            {
                recommendations.Add($"Quality below threshold ({config.QualityThreshold:F2}) - consider conservative configuration");
            }

            if (!speed.SpeedTargetAchieved)
            {
                recommendations.Add($"Speed target not met - consider aggressive configuration or system optimization");
            }

            if (quality.QualityConsistency < 0.9)
            {
                recommendations.Add("Quality consistency low - review content processing pipeline");
            }

            if (speed.EfficiencyScore > 1.2)
            {
                recommendations.Add("Excellent speed performance - consider increasing quality thresholds");
            }

            if (quality.AverageQuality >= config.QualityThreshold && speed.SpeedTargetAchieved)
            {
                recommendations.Add("Optimal balance achieved - configuration is well-tuned");
            }

            return recommendations;
        }

        /// <summary>
        /// Helper methods for analysis
        /// </summary>
        private double CalculateComplexityScore(int avgLength, int technicalCount, int multilingualCount, int totalCount)
        {
            var lengthScore = Math.Min(1.0, avgLength / 1000.0); // Normalize to 1000 chars
            var technicalScore = totalCount > 0 ? (double)technicalCount / totalCount : 0;
            var multilingualScore = totalCount > 0 ? (double)multilingualCount / totalCount : 0;

            return (lengthScore * 0.4) + (technicalScore * 0.4) + (multilingualScore * 0.2);
        }

        private string GetComplexityLevel(double score)
        {
            if (score >= 0.7) return "High";
            if (score >= 0.4) return "Medium";
            if (score >= 0.2) return "Low";
            return "Mixed";
        }

        private double CalculateLoadScore(SystemLoadContext context)
        {
            var concurrencyScore = Math.Min(1.0, context.ConcurrentRequests / 20.0);
            var memoryScore = Math.Max(0, 1.0 - (context.AvailableMemoryMB / 1000.0));
            var cpuScore = context.CPUUtilizationPercent / 100.0;

            return (concurrencyScore * 0.4) + (memoryScore * 0.3) + (cpuScore * 0.3);
        }

        private string GetLoadLevel(double score)
        {
            if (score >= 0.8) return "High";
            if (score >= 0.5) return "Medium";
            if (score >= 0.2) return "Low";
            return "Variable";
        }

        private int CalculateRecommendedConcurrency(SystemLoadContext context)
        {
            var baseConcurrency = 10;

            if (context.CPUUtilizationPercent > 80) baseConcurrency -= 3;
            if (context.AvailableMemoryMB < 500) baseConcurrency -= 2;
            if (context.ConcurrentRequests > 15) baseConcurrency -= 2;

            return Math.Max(3, Math.Min(15, baseConcurrency));
        }

        private bool ContainsTechnicalTerms(string content)
        {
            if (string.IsNullOrEmpty(content)) return false;

            var technicalTerms = new[] { "algorithm", "neural", "machine learning", "api", "database", "optimization", "gradient" };
            return technicalTerms.Any(term => content.ToLower().Contains(term));
        }

        private bool ContainsVietnameseCharacters(string content)
        {
            if (string.IsNullOrEmpty(content)) return false;

            var vietnameseChars = "àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ";
            return content.Any(c => vietnameseChars.Contains(c));
        }

        private double CalculateConsistency(List<double> values)
        {
            if (values.Count <= 1) return 1.0;

            var mean = values.Average();
            var variance = values.Sum(v => Math.Pow(v - mean, 2)) / values.Count;
            var standardDeviation = Math.Sqrt(variance);

            return Math.Max(0, 1.0 - standardDeviation);
        }

        private void RecordPerformanceMetric(BalanceValidationResult result)
        {
            _performanceHistory.Add(new PerformanceMetric
            {
                Timestamp = result.Timestamp,
                Configuration = result.Configuration.Name,
                QualityScore = result.QualityMetrics.AverageQuality,
                SpeedScore = result.SpeedMetrics.EfficiencyScore,
                BalanceScore = result.BalanceScore,
                IsOptimal = result.IsOptimal
            });

            // Keep only last 100 metrics
            if (_performanceHistory.Count > 100)
            {
                _performanceHistory.RemoveAt(0);
            }
        }

        private BalanceValidationResult CreateFallbackValidationResult(BalanceConfiguration config)
        {
            return new BalanceValidationResult
            {
                ValidationId = Guid.NewGuid().ToString(),
                Configuration = config,
                QualityMetrics = new QualityMetrics { AverageQuality = 0.7 },
                SpeedMetrics = new SpeedMetrics { EfficiencyScore = 0.7 },
                BalanceScore = 0.7,
                ValidationTimeMs = 0,
                Timestamp = DateTime.UtcNow,
                IsOptimal = false,
                Recommendations = new List<string> { "Validation failed - using fallback values" }
            };
        }

        /// <summary>
        /// Get performance statistics
        /// </summary>
        public PerformanceStatistics GetPerformanceStatistics()
        {
            if (!_performanceHistory.Any())
            {
                return new PerformanceStatistics
                {
                    TotalValidations = 0,
                    AverageBalanceScore = 0,
                    OptimalRate = 0,
                    Trend = "No data"
                };
            }

            return new PerformanceStatistics
            {
                TotalValidations = _performanceHistory.Count,
                AverageBalanceScore = _performanceHistory.Average(p => p.BalanceScore),
                OptimalRate = _performanceHistory.Count(p => p.IsOptimal) / (double)_performanceHistory.Count * 100,
                Trend = CalculatePerformanceTrend(),
                ConfigurationUsage = _performanceHistory.GroupBy(p => p.Configuration)
                    .ToDictionary(g => g.Key, g => g.Count())
            };
        }

        private string CalculatePerformanceTrend()
        {
            if (_performanceHistory.Count < 10) return "Insufficient data";

            var recent = _performanceHistory.TakeLast(10).Average(p => p.BalanceScore);
            var older = _performanceHistory.Take(_performanceHistory.Count - 10).Average(p => p.BalanceScore);

            if (recent > older + 0.05) return "Improving";
            if (recent < older - 0.05) return "Declining";
            return "Stable";
        }
    }

    // Model classes for the framework
    public class BalanceConfiguration
    {
        public string Name { get; set; }
        public string Description { get; set; }
        public int RAGTimeout { get; set; }
        public int QuestionGenerationTimeout { get; set; }
        public int MaxConcurrentRequests { get; set; }
        public double QualityThreshold { get; set; }
        public double ExpectedSpeedMultiplier { get; set; }
        public string UseCase { get; set; }
    }

    public class SystemLoadContext
    {
        public int ConcurrentRequests { get; set; }
        public int AvailableMemoryMB { get; set; }
        public double CPUUtilizationPercent { get; set; }
    }

    public class ContentComplexityAnalysis
    {
        public int TotalRequests { get; set; }
        public int AverageContentLength { get; set; }
        public double TechnicalContentPercentage { get; set; }
        public double MultilingualContentPercentage { get; set; }
        public double ComplexityScore { get; set; }
        public string ComplexityLevel { get; set; }
    }

    public class SystemLoadAnalysis
    {
        public int CurrentConcurrentRequests { get; set; }
        public int AvailableMemoryMB { get; set; }
        public double CPUUtilizationPercent { get; set; }
        public double LoadScore { get; set; }
        public string LoadLevel { get; set; }
        public int RecommendedMaxConcurrency { get; set; }
    }

    public class QualityMetrics
    {
        public double AverageQuality { get; set; }
        public double MinimumQuality { get; set; }
        public double MaximumQuality { get; set; }
        public double QualityConsistency { get; set; }
        public double ThresholdComplianceRate { get; set; }
        public double EducationalValueScore { get; set; }
    }

    public class SpeedMetrics
    {
        public double ProcessingTimeSeconds { get; set; }
        public int ItemsProcessed { get; set; }
        public double ItemsPerSecond { get; set; }
        public double SpeedMultiplier { get; set; }
        public double TargetSpeedMultiplier { get; set; }
        public bool SpeedTargetAchieved { get; set; }
        public double EfficiencyScore { get; set; }
    }

    public class BalanceValidationResult
    {
        public string ValidationId { get; set; }
        public BalanceConfiguration Configuration { get; set; }
        public QualityMetrics QualityMetrics { get; set; }
        public SpeedMetrics SpeedMetrics { get; set; }
        public double BalanceScore { get; set; }
        public long ValidationTimeMs { get; set; }
        public DateTime Timestamp { get; set; }
        public bool IsOptimal { get; set; }
        public List<string> Recommendations { get; set; }
    }

    public class PerformanceMetric
    {
        public DateTime Timestamp { get; set; }
        public string Configuration { get; set; }
        public double QualityScore { get; set; }
        public double SpeedScore { get; set; }
        public double BalanceScore { get; set; }
        public bool IsOptimal { get; set; }
    }

    public class PerformanceStatistics
    {
        public int TotalValidations { get; set; }
        public double AverageBalanceScore { get; set; }
        public double OptimalRate { get; set; }
        public string Trend { get; set; }
        public Dictionary<string, int> ConfigurationUsage { get; set; }
    }
}
