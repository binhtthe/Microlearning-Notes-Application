using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Responses;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers
{
    public class GetAtomTagsHandler
    {
        private readonly AtomService _atomService;

        public GetAtomTagsHandler(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Log the full request path for debugging
                context.Logger.LogInformation($"Full request path: {request.RequestContext.Http.Path}");
                context.Logger.LogInformation($"Raw path: {request.RawPath}");

                // Extract atomId from path parameters
                var atomId = ExtractAtomIdFromPath(request.RequestContext.Http.Path);

                // Log the extracted atom ID for debugging
                context.Logger.LogInformation($"Extracted atom ID: '{atomId}'");

                if (string.IsNullOrEmpty(atomId))
                {
                    context.Logger.LogWarning($"AtomId extraction failed from path: {request.RequestContext.Http.Path}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "AtomId path parameter is required",
                            Error = $"Invalid URL format. Expected: /atoms/{{atomId}}/tags. Received path: {request.RequestContext.Http.Path}"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Getting tags for atom ID: {atomId}");

                var response = await _atomService.GetAtomTagsAsync(atomId);

                if (response == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 500,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Internal server error",
                            Error = "Failed to retrieve atom tags"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Check if atom was found (empty tags with "Atom not found" message indicates atom doesn't exist)
                if (response.TagCount == 0 && response.Message == "Atom not found")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Atom not found",
                            Error = $"No atom found with ID: {atomId}"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<GetAtomTagsResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = response.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomTagsHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Internal server error",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }

        private string ExtractAtomIdFromPath(string path)
        {
            if (string.IsNullOrEmpty(path))
                return null;

            // Extract atomId from path like "/atoms/{atomId}/tags" or "atoms/{atomId}/tags"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

            // Find the "atoms" segment and get the next one, ensuring it's followed by "tags"
            for (int i = 0; i < segments.Length - 2; i++)
            {
                if (segments[i].Equals("atoms", StringComparison.OrdinalIgnoreCase) &&
                    segments[i + 2].Equals("tags", StringComparison.OrdinalIgnoreCase))
                {
                    var atomId = segments[i + 1];
                    // Validate that the atomId is not empty and not another known endpoint
                    if (!string.IsNullOrEmpty(atomId) &&
                        !atomId.Equals("user", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("extract", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("save-extracted", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("batch-archive", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("batch-delete", StringComparison.OrdinalIgnoreCase))
                    {
                        return atomId;
                    }
                }
            }

            return null;
        }
    }
}
