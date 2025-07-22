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
            // Enhanced logging
            Console.WriteLine($"ExtractAtomsFromTextAsync: Content length: {text.Length} chars, User: {userId}");
            Console.WriteLine($"Parameters: chunkSize={chunkSize}, chunkOverlap={chunkOverlap}, densityControl={enableDensityControl}");

            // Calculate timeout based on content length
            var estimatedProcessingTime = CalculateEstimatedProcessingTime(text.Length);
            var timeoutSeconds = Math.Max(60, estimatedProcessingTime + 30); // Minimum 60s, plus buffer

            Console.WriteLine($"Estimated processing time: {estimatedProcessingTime}s, Setting timeout: {timeoutSeconds}s");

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
        // Estimate processing time based on content length and parallel processing
        var estimatedChunks = Math.Ceiling((double)contentLength / 800);
        var parallelBatches = Math.Ceiling(estimatedChunks / 5); // Max 5 concurrent requests
        var timePerBatch = 8; // Seconds per batch (including API calls)

        return (int)(parallelBatches * timePerBatch);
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
