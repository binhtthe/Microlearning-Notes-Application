using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Requests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers;

public class ExtractAtomsHandler
{
    private readonly KnowledgeExtractionService _knowledgeExtractionService;

    public ExtractAtomsHandler(KnowledgeExtractionService knowledgeExtractionService)
    {
        _knowledgeExtractionService = knowledgeExtractionService;
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        context.Logger.LogInformation($"Starting handler at {DateTime.UtcNow}");

        var requestJson = System.Text.Json.JsonSerializer.Serialize(request, new JsonSerializerOptions
        {
            WriteIndented = true
        });
        context.Logger.LogInformation($"Request ExtractAtoms: {requestJson}");

        try
        {
            context.Logger.LogInformation("ExtractAtomsHandler: Starting atom extraction");

            // Parse the request body
            if (string.IsNullOrEmpty(request.Body))
            {
                context.Logger.LogError("ExtractAtomsHandler: Request body is empty");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonSerializer.Serialize(new { Message = "Request body is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            var extractRequest = JsonSerializer.Deserialize<AtomRequests.ExtractAtomsRequest>(request.Body, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });

            if (extractRequest == null)
            {
                context.Logger.LogError("ExtractAtomsHandler: Failed to deserialize request");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonSerializer.Serialize(new { Message = "Invalid request format" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Validate required fields
            if (string.IsNullOrEmpty(extractRequest.UserId))
            {
                context.Logger.LogError("ExtractAtomsHandler: UserId is required");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonSerializer.Serialize(new { Message = "UserId is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            if (string.IsNullOrEmpty(extractRequest.Content))
            {
                context.Logger.LogError("ExtractAtomsHandler: Content is required");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonSerializer.Serialize(new { Message = "Content is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            context.Logger.LogInformation($"ExtractAtomsHandler: Processing extraction for user {extractRequest.UserId}");
            context.Logger.LogInformation($"ExtractAtomsHandler: Content length: {extractRequest.Content.Length} characters");

            // Extract atoms from the content
            var result = await _knowledgeExtractionService.ExtractAtomsFromTextAsync(
                extractRequest.Content,
                extractRequest.UserId,
                extractRequest.NoteId,
                extractRequest.ChunkSize,
                extractRequest.ChunkOverlap
            );

            if (result.Success)
            {
                context.Logger.LogInformation($"ExtractAtomsHandler: Successfully extracted {result.TotalConcepts} concepts");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonSerializer.Serialize(result),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            else
            {
                context.Logger.LogError($"ExtractAtomsHandler: Extraction failed: {result.Error}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonSerializer.Serialize(result),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"ExtractAtomsHandler: Unexpected error: {ex.Message}");
            context.Logger.LogError($"ExtractAtomsHandler: Stack trace: {ex.StackTrace}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 500,
                Body = JsonSerializer.Serialize(new ExtractAtomsResponse
                {
                    Success = false,
                    Error = ex.Message,
                    Message = "Internal server error during atom extraction"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
