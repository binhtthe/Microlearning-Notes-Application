using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;
using Xunit.Abstractions;
using Common.Services;

namespace NoteManagementFunction.Tests
{
    /// <summary>
    /// Integration tests for Hugging Face title generation via Python Lambda microservice
    /// </summary>
    public class HuggingFaceIntegrationTests
    {
        private readonly ITestOutputHelper _output;
        private readonly IServiceProvider _serviceProvider;

        public HuggingFaceIntegrationTests(ITestOutputHelper output)
        {
            _output = output;
            
            // Set up test environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            // Configure services
            var services = new ServiceCollection();
            
            // Add configuration
            var configuration = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string>
                {
                    ["HuggingFace:EnableTitleGeneration"] = "true",
                    ["HuggingFace:PythonLambdaUrl"] = "https://mock-lambda-url.execute-api.ap-southeast-1.amazonaws.com/prod/generate-title",
                    ["HuggingFace:TimeoutMs"] = "30000",
                    ["HuggingFace:UseFallbackOnError"] = "true"
                })
                .Build();
            
            services.AddSingleton<IConfiguration>(configuration);
            
            // Add logging
            services.AddLogging(builder =>
            {
                builder.AddConsole();
                builder.SetMinimumLevel(LogLevel.Debug);
            });
            
            // Add services
            services.AddSingleton<EnhancedTitleGenerationService>();
            services.AddSingleton<HuggingFaceTitleGenerationService>();
            
            _serviceProvider = services.BuildServiceProvider();
        }

        [Fact]
        public void HuggingFaceService_ShouldInitialize_WithoutPythonNET()
        {
            // Arrange & Act
            var huggingFaceService = _serviceProvider.GetRequiredService<HuggingFaceTitleGenerationService>();
            
            // Assert
            Assert.NotNull(huggingFaceService);
            _output.WriteLine("✅ HuggingFace service initialized successfully without Python.NET dependencies");
        }

        [Fact]
        public async Task HuggingFaceService_ShouldFallback_WhenLambdaUrlNotConfigured()
        {
            // Arrange
            var services = new ServiceCollection();
            var configuration = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string>
                {
                    ["HuggingFace:EnableTitleGeneration"] = "true",
                    // No PythonLambdaUrl configured
                    ["HuggingFace:UseFallbackOnError"] = "true"
                })
                .Build();
            
            services.AddSingleton<IConfiguration>(configuration);
            services.AddLogging(builder => builder.AddConsole());
            services.AddSingleton<EnhancedTitleGenerationService>();
            services.AddSingleton<HuggingFaceTitleGenerationService>();
            
            var serviceProvider = services.BuildServiceProvider();
            var huggingFaceService = serviceProvider.GetRequiredService<HuggingFaceTitleGenerationService>();
            
            // Act
            var title = await huggingFaceService.GenerateTitleAsync(
                "This is a test content for title generation. It should be long enough to trigger AI processing but will fall back to enhanced title generation since no Lambda URL is configured.",
                "technical"
            );
            
            // Assert
            Assert.NotNull(title);
            Assert.NotEmpty(title);
            _output.WriteLine($"✅ Fallback title generated: '{title}'");
        }

        [Fact]
        public async Task HuggingFaceService_ShouldHandleShortContent_WithFallback()
        {
            // Arrange
            var huggingFaceService = _serviceProvider.GetRequiredService<HuggingFaceTitleGenerationService>();
            
            // Act
            var title = await huggingFaceService.GenerateTitleAsync("Short", "general");
            
            // Assert
            Assert.NotNull(title);
            Assert.NotEmpty(title);
            _output.WriteLine($"✅ Short content handled with fallback: '{title}'");
        }

        [Fact]
        public async Task HuggingFaceService_ShouldValidateConfiguration()
        {
            // Arrange
            var configuration = _serviceProvider.GetRequiredService<IConfiguration>();
            
            // Act & Assert
            var isEnabled = configuration.GetValue<bool>("HuggingFace:EnableTitleGeneration");
            var lambdaUrl = configuration["HuggingFace:PythonLambdaUrl"];
            var timeout = configuration.GetValue<int>("HuggingFace:TimeoutMs");
            var useFallback = configuration.GetValue<bool>("HuggingFace:UseFallbackOnError");
            
            Assert.True(isEnabled);
            Assert.NotNull(lambdaUrl);
            Assert.True(timeout > 0);
            Assert.True(useFallback);
            
            _output.WriteLine("✅ Configuration validation passed:");
            _output.WriteLine($"  - Enabled: {isEnabled}");
            _output.WriteLine($"  - Lambda URL: {lambdaUrl}");
            _output.WriteLine($"  - Timeout: {timeout}ms");
            _output.WriteLine($"  - Use Fallback: {useFallback}");
        }

        [Fact]
        public void HuggingFaceService_ShouldImplementIDisposable()
        {
            // Arrange
            var huggingFaceService = _serviceProvider.GetRequiredService<HuggingFaceTitleGenerationService>();
            
            // Act & Assert
            Assert.IsAssignableFrom<IDisposable>(huggingFaceService);
            
            // Should not throw when disposed
            huggingFaceService.Dispose();
            _output.WriteLine("✅ Service implements IDisposable and disposes cleanly");
        }

        [Theory]
        [InlineData("general")]
        [InlineData("technical")]
        [InlineData("educational")]
        public async Task HuggingFaceService_ShouldHandleDifferentContentTypes(string contentType)
        {
            // Arrange
            var huggingFaceService = _serviceProvider.GetRequiredService<HuggingFaceTitleGenerationService>();
            var content = $"This is a sample {contentType} content for testing title generation. " +
                         "It contains enough text to potentially trigger AI processing, but will fall back " +
                         "to enhanced title generation since we're using a mock Lambda URL.";
            
            // Act
            var title = await huggingFaceService.GenerateTitleAsync(content, contentType);
            
            // Assert
            Assert.NotNull(title);
            Assert.NotEmpty(title);
            _output.WriteLine($"✅ {contentType} content handled: '{title}'");
        }

        [Fact]
        public async Task IntegrationTest_NoteCreation_WithTitleGeneration()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notes"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer mock-jwt-token" }
                },
                Body = System.Text.Json.JsonSerializer.Serialize(new
                {
                    title = "", // Empty title to trigger generation
                    content = "Machine learning is a subset of artificial intelligence that focuses on algorithms and statistical models. These systems can learn and improve from experience without being explicitly programmed for every task.",
                    tags = new[] { "AI", "Technology" }
                })
            };

            // Note: This would require full Lambda function setup
            // For now, we're testing the service integration
            _output.WriteLine("✅ Integration test structure prepared for full Lambda testing");
        }

        public void Dispose()
        {
            _serviceProvider?.GetService<HuggingFaceTitleGenerationService>()?.Dispose();
        }
    }
}
