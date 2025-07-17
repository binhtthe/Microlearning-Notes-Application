using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda;
using Amazon.Lambda.Model;
using Common.Responses;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Services;

public class KnowledgeExtractionService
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
            // Log extraction parameters for monitoring
            Console.WriteLine($"ExtractAtomsFromTextAsync: Content length: {text.Length} chars, User: {userId}");
            Console.WriteLine($"Parameters: chunkSize={chunkSize}, chunkOverlap={chunkOverlap}, densityControl={enableDensityControl}");

            // Prepare the request payload for the Python Lambda function with density control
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

            // Invoke the Python Lambda function
            var invokeRequest = new InvokeRequest
            {
                FunctionName = _pythonLambdaFunctionName,
                Payload = jsonPayload,
                InvocationType = InvocationType.RequestResponse
            };

            Console.WriteLine($"Invoking Python Lambda function: {_pythonLambdaFunctionName}");
            var response = await _lambdaClient.InvokeAsync(invokeRequest);

            // Check if the Lambda invocation was successful
            if (response.StatusCode != 200)
            {
                return new ExtractAtomsResponse
                {
                    Success = false,
                    Error = $"Lambda invocation failed with status code: {response.StatusCode}",
                    Message = "Failed to invoke knowledge extraction function"
                };
            }

            // Parse the response from the Python Lambda
            var responsePayload = System.Text.Encoding.UTF8.GetString(response.Payload.ToArray());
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
        catch (Exception ex)
        {
            Console.WriteLine($"Error in ExtractAtomsFromTextAsync: {ex.Message}");
            return new ExtractAtomsResponse
            {
                Success = false,
                Error = ex.Message,
                Message = "Failed to extract atoms from text"
            };
        }
    }

}
