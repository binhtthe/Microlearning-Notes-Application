using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers;

public class SaveExtractedAtomsHandler
{
    private readonly AtomService _atomService;

    public SaveExtractedAtomsHandler(AtomService atomService)
    {
        _atomService = atomService;
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
    {
        try
        {
            context.Logger.LogInformation("SaveExtractedAtomsHandler: Starting to save extracted atoms");

            // Parse the request body
            if (string.IsNullOrEmpty(request.Body))
            {
                context.Logger.LogError("SaveExtractedAtomsHandler: Request body is empty");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { Message = "Request body is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Log the raw request body for debugging
            context.Logger.LogInformation($"SaveExtractedAtomsHandler: Raw request body: {request.Body}");
            context.Logger.LogInformation($"SaveExtractedAtomsHandler: Request body length: {request.Body.Length}");
            context.Logger.LogInformation($"SaveExtractedAtomsHandler: First 100 chars: {request.Body.Substring(0, Math.Min(100, request.Body.Length))}");

            var saveRequest = JsonHelper.Deserialize<AtomRequests.SaveExtractedAtomsRequest>(request.Body);

            if (saveRequest == null)
            {
                context.Logger.LogError("SaveExtractedAtomsHandler: Failed to deserialize request");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { Message = "Invalid request format" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            // Log the deserialized request
            context.Logger.LogInformation($"SaveExtractedAtomsHandler: Deserialized request - UserId: {saveRequest.UserId}, NoteId: {saveRequest.NoteId}, Atom count: {saveRequest.Atoms?.Count ?? 0}");

            // Validate required fields
            if (string.IsNullOrEmpty(saveRequest.UserId))
            {
                context.Logger.LogError("SaveExtractedAtomsHandler: UserId is required");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { Message = "UserId is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            if (saveRequest.Atoms == null || saveRequest.Atoms.Count == 0)
            {
                context.Logger.LogError("SaveExtractedAtomsHandler: No atoms to save");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { Message = "At least one atom is required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }

            context.Logger.LogInformation($"SaveExtractedAtomsHandler: Saving {saveRequest.Atoms.Count} atoms for user {saveRequest.UserId}");

            var savedAtoms = new List<AtomResponse>();
            var failedAtoms = new List<string>();

            // Save each atom
            foreach (var atomData in saveRequest.Atoms)
            {
                context.Logger.LogInformation($"SaveExtractedAtomsHandler: Processing atom: {atomData.AtomId}, NoteId: {atomData.NoteId}");
                try
                {
                    var createRequest = new AtomRequests.CreateAtomRequest
                    {
                        UserId = saveRequest.UserId,
                        NoteId = atomData.NoteId,
                        Title = atomData.Title,
                        Content = atomData.Content,
                        Type = atomData.Type ?? "concept",
                        ImportanceScore = atomData.ImportanceScore ?? 0.5m,
                        DifficultyScore = atomData.DifficultyScore ?? 0.5m,
                        Tags = atomData.Tags ?? new List<string>()
                    };

                    context.Logger.LogInformation($"SaveExtractedAtomsHandler: Created CreateAtomRequest - NoteId: {createRequest.NoteId}");

                    var createResponse = await _atomService.CreateAtomAsync(createRequest);

                    if (createResponse?.Atom != null)
                    {
                        context.Logger.LogInformation($"SaveExtractedAtomsHandler: Successfully saved atom: {createResponse.Atom.AtomId}, NoteId: {createResponse.Atom.NoteId}");
                        savedAtoms.Add(createResponse.Atom);
                    }
                    else
                    {
                        failedAtoms.Add($"Failed to save atom: {createResponse?.Message ?? "Unknown error"}");
                        context.Logger.LogError($"SaveExtractedAtomsHandler: Failed to save atom: {createResponse?.Message ?? "Unknown error"}");
                    }
                }
                catch (Exception ex)
                {
                    failedAtoms.Add($"Exception saving atom: {ex.Message}");
                    context.Logger.LogError($"SaveExtractedAtomsHandler: Exception saving atom: {ex.Message}");
                }
            }

            // Prepare response
            var response = new SaveExtractedAtomsResponse
            {
                Success = savedAtoms.Count > 0,
                SavedAtoms = savedAtoms,
                TotalRequested = saveRequest.Atoms.Count,
                TotalSaved = savedAtoms.Count,
                TotalFailed = failedAtoms.Count,
                FailedReasons = failedAtoms,
                Message = $"Successfully saved {savedAtoms.Count} out of {saveRequest.Atoms.Count} atoms"
            };

            if (failedAtoms.Count > 0)
            {
                response.Message += $". {failedAtoms.Count} atoms failed to save.";
            }

            context.Logger.LogInformation($"SaveExtractedAtomsHandler: Completed. Saved: {savedAtoms.Count}, Failed: {failedAtoms.Count}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = savedAtoms.Count > 0 ? 200 : 500,
                Body = JsonHelper.Serialize(response),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
        catch (Exception ex)
        {
            context.Logger.LogError($"SaveExtractedAtomsHandler: Unexpected error: {ex.Message}");
            context.Logger.LogError($"SaveExtractedAtomsHandler: Stack trace: {ex.StackTrace}");

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 500,
                Body = JsonHelper.Serialize(new SaveExtractedAtomsResponse
                {
                    Success = false,
                    Message = "Internal server error while saving atoms",
                    FailedReasons = new List<string> { ex.Message }
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
