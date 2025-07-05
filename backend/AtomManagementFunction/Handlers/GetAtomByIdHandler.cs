using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Handlers
{
    public class GetAtomByIdHandler
    {
        private readonly AtomService _atomService;

        public GetAtomByIdHandler(AtomService atomService)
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
                        Body = JsonHelper.Serialize(new { Message = "AtomId path parameter is required", Path = request.RequestContext.Http.Path }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Getting atom by ID: {atomId}");

                var response = await _atomService.GetAtomByIdAsync(atomId);

                if (response == null)
                {
                    context.Logger.LogWarning($"Atom not found for ID: {atomId}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { Message = "Atom not found" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Successfully retrieved atom: {response.AtomId}, Title: {response.Title}");
                var serializedResponse = JsonHelper.Serialize(response);
                context.Logger.LogInformation($"Serialized response: {serializedResponse}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = serializedResponse,
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomByIdHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }

        private string ExtractAtomIdFromPath(string path)
        {
            if (string.IsNullOrEmpty(path))
                return null;

            // Extract atomId from path like "/atoms/{atomId}" or "atoms/{atomId}"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

            // Find the "atoms" segment and get the next one
            for (int i = 0; i < segments.Length - 1; i++)
            {
                if (segments[i].Equals("atoms", StringComparison.OrdinalIgnoreCase))
                {
                    var atomId = segments[i + 1];
                    // Validate that the atomId is not empty and not another known endpoint
                    if (!string.IsNullOrEmpty(atomId) &&
                        !atomId.Equals("user", StringComparison.OrdinalIgnoreCase))
                    {
                        return atomId;
                    }
                }
            }

            return null;
        }
    }
}
