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
            // Extreme performance logging
            var extremeConcurrency = CalculateExtremeConcurrency(text.Length);
            var optimalChunkSize = CalculateOptimalChunkSize(text.Length);
            var estimatedProcessingTime = CalculateEstimatedProcessingTime(text.Length);
            var timeoutSeconds = Math.Max(30, estimatedProcessingTime + 15); // Aggressive timeout

            // Determine performance tier
            string performanceTier;
            string targetTime;
            if (text.Length > 30000)
            {
                performanceTier = "EXTREME ULTRA";
                targetTime = "< 3s";
            }
            else if (text.Length > 8000)
            {
                performanceTier = "EXTREME";
                targetTime = "< 4s";
            }
            else
            {
                performanceTier = "ENHANCED";
                targetTime = "< 6s";
            }

            Console.WriteLine($"🚀 EXTREME STREAMING PARALLEL PROCESSING");
            Console.WriteLine($"📝 Content: {text.Length:N0} chars ({performanceTier} tier), User: {userId}");
            Console.WriteLine($"⚡ Extreme concurrency: {extremeConcurrency} simultaneous requests");
            Console.WriteLine($"📦 Ultra-micro chunks: size={optimalChunkSize}, overlap={chunkOverlap}");
            Console.WriteLine($"🎯 Performance target: {targetTime} (estimated: {estimatedProcessingTime}s)");
            Console.WriteLine($"⏱️ Aggressive timeout: {timeoutSeconds}s");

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
        // EXTREME PERFORMANCE: Ultra-aggressive time estimation for sub-3-second processing
        var chunkSize = CalculateOptimalChunkSize(contentLength);
        var estimatedChunks = Math.Ceiling((double)contentLength / chunkSize);
        var extremeConcurrency = CalculateExtremeConcurrency(contentLength);
        var parallelBatches = Math.Ceiling(estimatedChunks / extremeConcurrency);

        // Performance tier-based timing
        double timePerBatch;
        if (contentLength > 30000)
        {
            timePerBatch = 1.8; // Extreme ultra: 1.8s per batch
        }
        else if (contentLength > 8000)
        {
            timePerBatch = 2.0; // Extreme: 2.0s per batch
        }
        else
        {
            timePerBatch = 2.2; // Enhanced: 2.2s per batch
        }

        var estimatedTime = (int)(parallelBatches * timePerBatch);

        // Extreme performance targets
        if (contentLength > 30000)
        {
            estimatedTime = Math.Max(3, Math.Min(15, estimatedTime)); // 3-15s for extreme content
        }
        else if (contentLength > 8000)
        {
            estimatedTime = Math.Max(4, Math.Min(20, estimatedTime)); // 4-20s for very long content
        }
        else
        {
            estimatedTime = Math.Max(5, Math.Min(30, estimatedTime)); // 5-30s for standard content
        }

        return estimatedTime;
    }

    private int CalculateOptimalChunkSize(int contentLength)
    {
        // Ultra-micro chunking for extreme performance
        if (contentLength > 30000) return 200; // Ultra-micro chunks for extreme content
        if (contentLength > 8000) return 250;  // Micro chunks for very long content
        if (contentLength > 4000) return 300;  // Small chunks for long content
        return 350; // Standard chunks for shorter content
    }

    private int CalculateExtremeConcurrency(int contentLength)
    {
        // Mirror the Python extreme concurrency calculation
        const int MIN_CONCURRENT = 6;
        const int MAX_CONCURRENT = 50; // Increased from 25 to 50

        if (contentLength < 1000)
        {
            var scaleFactor = (double)contentLength / 1000;
            return Math.Max(MIN_CONCURRENT, Math.Min(10, (int)(MIN_CONCURRENT + (4 * scaleFactor))));
        }
        else if (contentLength < 4000)
        {
            var scaleFactor = (double)(contentLength - 1000) / 3000;
            return Math.Max(12, Math.Min(15, (int)(12 + (3 * scaleFactor))));
        }
        else if (contentLength < 8000)
        {
            var scaleFactor = (double)(contentLength - 4000) / 4000;
            return Math.Max(18, Math.Min(25, (int)(18 + (7 * scaleFactor))));
        }
        else if (contentLength < 30000)
        {
            var scaleFactor = (double)(contentLength - 8000) / 22000;
            return Math.Max(25, Math.Min(35, (int)(25 + (10 * scaleFactor))));
        }
        else
        {
            var scaleFactor = Math.Min(1.0, (double)(contentLength - 30000) / 30000);
            return Math.Max(35, Math.Min(MAX_CONCURRENT, (int)(35 + (15 * scaleFactor))));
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
