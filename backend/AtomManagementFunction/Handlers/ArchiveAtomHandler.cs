using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Requests;
using Common.Responses;
using Common.Helpers;
using System.Text.Json;
using System.Linq;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers
{
    public class ArchiveAtomHandler
    {
        private readonly AtomService _atomService;

        public ArchiveAtomHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract atomId from path parameters
                var pathSegments = request.RequestContext.Http.Path.Split('/');
                if (pathSegments.Length < 3 || string.IsNullOrEmpty(pathSegments[2]))
                {
                    context.Logger.LogWarning("Invalid path - missing atomId");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "AtomId is required in path" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var atomId = pathSegments[2];
                context.Logger.LogInformation($"ArchiveAtomHandler - Processing atomId: {atomId}");
                context.Logger.LogInformation($"ArchiveAtomHandler - Raw Request Body: {request.Body ?? "Body is null"}");

                ArchiveAtomRequest archiveRequest;

                try
                {
                    archiveRequest = JsonHelper.Deserialize<ArchiveAtomRequest>(request.Body);
                }
                catch (Exception jsonEx)
                {
                    context.Logger.LogError($"JSON Deserialization error: {jsonEx.Message}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid JSON format", Error = jsonEx.Message }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                if (archiveRequest == null)
                {
                    context.Logger.LogWarning("Invalid request - missing request body");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid request body. Archive property is required." }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Archiving atom {atomId}. Archive = {archiveRequest.Archive}");

                // Use the existing batch archive service method with a single atom
                var response = await _atomService.BatchArchiveAtomsAsync(new List<string> { atomId }, archiveRequest.Archive);

                if (response.Success && response.UpdatedAtoms.Count > 0)
                {
                    var archiveResponse = new ArchiveAtomResponse
                    {
                        UpdatedAtom = response.UpdatedAtoms[0],
                        Success = true,
                        Message = archiveRequest.Archive ? "Atom archived successfully" : "Atom unarchived successfully"
                    };

                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(archiveResponse),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else
                {
                    var errorMessage = response.Errors.Count > 0 ? string.Join(", ", response.Errors) : "Unknown error occurred";

                    // Determine appropriate status code based on error type
                    var statusCode = 400; // Default to bad request
                    if (response.Errors.Any(e => e.Contains("not found")))
                    {
                        statusCode = 404; // Not found
                    }

                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = statusCode,
                        Body = JsonHelper.Serialize(new { Message = errorMessage, Success = false }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in ArchiveAtomHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
}
