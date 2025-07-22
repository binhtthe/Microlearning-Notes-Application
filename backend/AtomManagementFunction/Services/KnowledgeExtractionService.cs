using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda;
using Amazon.Lambda.Model;
using Common.Responses;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Services;

public class KnowledgeExtractionService : IKnowledgeExtractionService
{
    private readonly IAmazonLambda _lambdaClient;
    private readonly string _pythonLambdaFunctionName;

    public KnowledgeExtractionService()
    {
        _lambdaClient = new AmazonLambdaClient();
        _pythonLambdaFunctionName = System.Environment.GetEnvironmentVariable("KNOWLEDGE_EXTRACTION_FUNCTION_NAME") ?? "KnowledgeExtractionFunction";
    }

    public KnowledgeExtractionService(IAmazonLambda lambdaClient, string functionName = null)
    {
        _lambdaClient = lambdaClient;
        _pythonLambdaFunctionName = functionName ?? "KnowledgeExtractionFunction";
    }

    public async Task<ExtractAtomsResponse> ExtractAtomsFromTextAsync(string text, string userId, string noteId = null, int chunkSize = 800, int chunkOverlap = 100, bool enableDensityControl = true)
    {
        try
        {
            // Ultra-aggressive performance logging
            var ultraConcurrency = CalculateUltraAggressiveConcurrency(text.Length);
            var optimalChunkSize = CalculateOptimalChunkSize(text.Length);
            var estimatedProcessingTime = CalculateEstimatedProcessingTime(text.Length);
            var timeoutSeconds = Math.Max(25, estimatedProcessingTime + 10); // Ultra-aggressive timeout

            // Determine ultra-aggressive performance tier
            string performanceTier;
            string targetTime;
            if (text.Length < 800)
            {
                performanceTier = "LIGHTNING FAST";
                targetTime = "< 2s";
            }
            else if (text.Length < 8000)
            {
                performanceTier = "ULTRA-AGGRESSIVE PARALLEL";
                targetTime = "< 6s";
            }
            else if (text.Length > 20000)
            {
                performanceTier = "ULTRA-EXTREME STREAMING";
                targetTime = "< 15s";
            }
            else
            {
                performanceTier = "ULTRA-OPTIMIZED STREAMING";
                targetTime = "< 12s";
            }

            Console.WriteLine($"🚀 ULTRA-AGGRESSIVE ATOM EXTRACTION");
            Console.WriteLine($"📝 Content: {text.Length:N0} chars ({performanceTier} tier), User: {userId}");
            Console.WriteLine($"⚡ Strategy: {(text.Length < 800 ? "Single API call" : $"{ultraConcurrency} ultra-concurrent requests")}");
            Console.WriteLine($"📦 Ultra-aggressive chunks: size={optimalChunkSize}, overlap={chunkOverlap}");
            Console.WriteLine($"🎯 Ultra target: {targetTime} (estimated: {estimatedProcessingTime}s)");
            Console.WriteLine($"⏱️ Ultra-aggressive timeout: {timeoutSeconds}s");
            Console.WriteLine($"🚀 Features: Streaming processing, 3000-char chunks, 25 max concurrency, 8s timeouts");

            var requestPayload = new
            {
                content = text,
                userId = userId,
                noteId = noteId,
                chunkSize = chunkSize,
                chunkOverlap = chunkOverlap,
                enableDensityControl = enableDensityControl
            };

            var jsonPayload = JsonSerializer.Serialize(requestPayload);

            var invokeRequest = new InvokeRequest
            {
                FunctionName = _pythonLambdaFunctionName,
                Payload = jsonPayload,
                InvocationType = InvocationType.RequestResponse
            };

            Console.WriteLine($"Invoking Python Lambda: {_pythonLambdaFunctionName} (timeout: {timeoutSeconds}s)");

            // Use CancellationToken for timeout control
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(timeoutSeconds));

            try
            {
                var response = await _lambdaClient.InvokeAsync(invokeRequest, cts.Token);

                if (response.StatusCode != 200)
                {
                    return new ExtractAtomsResponse
                    {
                        Success = false,
                        Error = $"Lambda invocation failed with status code: {response.StatusCode}",
                        Message = "Failed to invoke knowledge extraction function"
                    };
                }

                // Process response (existing logic)
                var responsePayload = System.Text.Encoding.UTF8.GetString(response.Payload.ToArray());
                Console.WriteLine($"Lambda response received: {responsePayload.Length} chars");

                var extractionResult = ProcessLambdaResponse(responsePayload);

                // Add performance metrics
                if (extractionResult.Success)
                {
                    Console.WriteLine($"✅ Extraction completed: {extractionResult.TotalConcepts} atoms extracted");
                    extractionResult.Message += $" (Processing time: {estimatedProcessingTime}s estimated)";
                }

                return extractionResult;
            }
            catch (OperationCanceledException)
            {
                Console.WriteLine($"❌ Lambda invocation timed out after {timeoutSeconds}s");
                return new ExtractAtomsResponse
                {
                    Success = false,
                    Error = $"Extraction timed out after {timeoutSeconds} seconds",
                    Message = "The content is too long to process within the time limit. Please try with shorter content or contact support."
                };
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"❌ ExtractAtomsFromTextAsync error: {ex.Message}");
            return new ExtractAtomsResponse
            {
                Success = false,
                Error = ex.Message,
                Message = "An error occurred during atom extraction"
            };
        }
    }

    private int CalculateEstimatedProcessingTime(int contentLength)
    {
        // LIGHTNING FAST PERFORMANCE: Ultra-aggressive time estimation
        var chunkSize = CalculateOptimalChunkSize(contentLength);
        var estimatedChunks = Math.Ceiling((double)contentLength / chunkSize);
        var safeConcurrency = CalculateUltraAggressiveConcurrency(contentLength);
        var parallelBatches = Math.Ceiling(estimatedChunks / safeConcurrency);

        // Ultra-aggressive performance tier-based timing
        double timePerBatch;
        if (contentLength < 800)
        {
            return 2; // Lightning fast: 2s for short content (single API call)
        }
        else if (contentLength < 8000)
        {
            timePerBatch = 1.5; // Lightning parallel: 1.5s per batch
        }
        else if (contentLength > 30000)
        {
            timePerBatch = 2.5; // Ultra-optimized extreme: 2.5s per batch
        }
        else
        {
            timePerBatch = 2.0; // Ultra-optimized: 2.0s per batch
        }

        var estimatedTime = (int)(parallelBatches * timePerBatch);

        // Ultra-aggressive performance targets
        if (contentLength < 800)
        {
            return 2; // Lightning fast for short content
        }
        else if (contentLength < 8000)
        {
            estimatedTime = Math.Max(3, Math.Min(8, estimatedTime)); // 3-8s for medium content
        }
        else if (contentLength > 30000)
        {
            estimatedTime = Math.Max(10, Math.Min(20, estimatedTime)); // 10-20s for extreme content
        }
        else
        {
            estimatedTime = Math.Max(6, Math.Min(15, estimatedTime)); // 6-15s for long content
        }

        return estimatedTime;
    }

    private int CalculateOptimalChunkSize(int contentLength)
    {
        // Ultra-aggressive chunking to minimize API calls for sub-15s target
        if (contentLength < 800) return contentLength; // Single chunk for short content
        if (contentLength > 30000) return 3000; // Ultra-maximum chunks for extreme content
        if (contentLength > 20000) return 3000; // Ultra-large chunks for very long content
        if (contentLength > 8000) return 2500;  // Large chunks for long content
        if (contentLength > 4000) return 2000;  // Medium-large chunks
        return 1500; // Large chunks for medium content
    }

    private int CalculateUltraAggressiveConcurrency(int contentLength)
    {
        // Ultra-aggressive concurrency for sub-15-second processing
        const int MIN_CONCURRENT = 8;  // Increased from 6
        const int MAX_CONCURRENT = 25; // Increased from 20 for ultra-aggressive processing

        if (contentLength < 1000)
        {
            var scaleFactor = (double)contentLength / 1000;
            return Math.Max(MIN_CONCURRENT, Math.Min(10, (int)(MIN_CONCURRENT + (2 * scaleFactor))));
        }
        else if (contentLength < 4000)
        {
            var scaleFactor = (double)(contentLength - 1000) / 3000;
            return Math.Max(10, Math.Min(14, (int)(10 + (4 * scaleFactor))));
        }
        else if (contentLength < 8000)
        {
            var scaleFactor = (double)(contentLength - 4000) / 4000;
            return Math.Max(12, Math.Min(16, (int)(12 + (4 * scaleFactor))));
        }
        else if (contentLength < 30000)
        {
            var scaleFactor = (double)(contentLength - 8000) / 22000;
            return Math.Max(15, Math.Min(20, (int)(15 + (5 * scaleFactor))));
        }
        else
        {
            var scaleFactor = Math.Min(1.0, (double)(contentLength - 30000) / 30000);
            return Math.Max(18, Math.Min(MAX_CONCURRENT, (int)(18 + (7 * scaleFactor))));
        }
    }

    private ExtractAtomsResponse ProcessLambdaResponse(string responsePayload)
    {
        var lambdaResponse = JsonSerializer.Deserialize<JsonElement>(responsePayload);

        // Check if the Lambda function returned an error
        if (lambdaResponse.TryGetProperty("statusCode", out var statusCode) && statusCode.GetInt32() != 200)
        {
            var errorBody = lambdaResponse.GetProperty("body").GetString();
            var errorResponse = JsonSerializer.Deserialize<ExtractAtomsResponse>(errorBody);
            return errorResponse;
        }

        // Parse the successful response
        string bodyJson;
        if (lambdaResponse.TryGetProperty("body", out var bodyElement))
        {
            bodyJson = bodyElement.GetString();
        }
        else
        {
            bodyJson = responsePayload; // Direct response without API Gateway wrapper
        }

        if (string.IsNullOrEmpty(bodyJson))
        {
            return new ExtractAtomsResponse
            {
                Success = false,
                Error = "Empty response body from knowledge extraction function",
                Message = "The AI service returned an empty response"
            };
        }

        var extractionResult = JsonSerializer.Deserialize<ExtractAtomsResponse>(bodyJson, new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        if (extractionResult == null)
        {
            return new ExtractAtomsResponse
            {
                Success = false,
                Error = "Failed to parse response from knowledge extraction function",
                Message = "Could not deserialize the AI service response"
            };
        }

        // Log extraction results with improvements
        Console.WriteLine($"Successfully extracted {extractionResult.TotalConcepts} concepts");
        Console.WriteLine($"Language detected: {extractionResult.Language}");
        Console.WriteLine($"Chunks processed: {extractionResult.ChunksProcessed}");

        if (extractionResult.Improvements != null)
        {
            Console.WriteLine($"Improvements applied:");
            Console.WriteLine($"  - Deduplication: {extractionResult.Improvements.DeduplicationEnabled} (removed {extractionResult.Improvements.DuplicatesRemoved})");
            Console.WriteLine($"  - Density Control: {extractionResult.Improvements.DensityControlEnabled} (target: {extractionResult.Improvements.TargetAtoms})");
            Console.WriteLine($"  - Score Validation: {extractionResult.Improvements.ScoreValidationEnabled}");
            Console.WriteLine($"  - Language Consistency: {extractionResult.Improvements.LanguageConsistencyEnabled}");
        }

        return extractionResult;
    }

}
