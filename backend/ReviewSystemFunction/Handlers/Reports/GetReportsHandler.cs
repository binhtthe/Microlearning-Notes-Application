using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Enums;
using Common.Requests;
using Common.Responses;
using Newtonsoft.Json;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.Net;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Reports
{
    /// <summary>
    /// Handler for retrieving reports for a user
    /// Endpoint: GET /reports
    /// </summary>
    public class GetReportsHandler
    {
        private readonly IReportService _reportService;

        public GetReportsHandler(IReportService reportService)
        {
            _reportService = reportService;
        }

        /// <summary>
        /// Handle get reports request
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("[GetReports] Processing get reports request");

                // Extract user ID from request
                var userId = ExtractUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogWarning("[GetReports] User authentication required");
                    return CreateErrorResponse(HttpStatusCode.Unauthorized, "User authentication required");
                }

                // Parse query parameters
                var getRequest = ParseQueryParameters(request);

                // Get reports
                var response = await _reportService.GetReportsAsync(getRequest, userId, context);

                context.Logger.LogInformation($"[GetReports] Retrieved {response.Reports.Count} reports for user: {userId}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.OK,
                    Headers = GetCorsHeaders(),
                    Body = JsonConvert.SerializeObject(response)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[GetReports] Error handling get reports request: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Failed to retrieve reports");
            }
        }

        /// <summary>
        /// Parse query parameters into GetReportsRequest
        /// </summary>
        private GetReportsRequest ParseQueryParameters(APIGatewayHttpApiV2ProxyRequest request)
        {
            var getRequest = new GetReportsRequest();

            if (request.QueryStringParameters != null)
            {
                if (request.QueryStringParameters.ContainsKey("status"))
                    getRequest.Status = request.QueryStringParameters["status"];

                if (request.QueryStringParameters.ContainsKey("entityType"))
                    getRequest.EntityType = request.QueryStringParameters["entityType"];

                if (request.QueryStringParameters.ContainsKey("limit") && int.TryParse(request.QueryStringParameters["limit"], out var limit))
                    getRequest.Limit = Math.Min(limit, 100); // Cap at 100

                if (request.QueryStringParameters.ContainsKey("nextToken"))
                    getRequest.NextToken = request.QueryStringParameters["nextToken"];

                if (request.QueryStringParameters.ContainsKey("reason") && Enum.TryParse<ReportReason>(request.QueryStringParameters["reason"], out var reason))
                    getRequest.Reason = reason;

                if (request.QueryStringParameters.ContainsKey("startDate") && DateTime.TryParse(request.QueryStringParameters["startDate"], out var startDate))
                    getRequest.StartDate = startDate;

                if (request.QueryStringParameters.ContainsKey("endDate") && DateTime.TryParse(request.QueryStringParameters["endDate"], out var endDate))
                    getRequest.EndDate = endDate;
            }

            return getRequest;
        }

        /// <summary>
        /// Extract user ID from JWT token in request context
        /// </summary>
        private string ExtractUserIdFromRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            // Try to get user ID from JWT claims in the authorizer context
            if (request.RequestContext?.Authorizer?.Jwt?.Claims != null)
            {
                var claims = request.RequestContext.Authorizer.Jwt.Claims;

                // Check for standard JWT subject claim
                if (claims.ContainsKey("sub") && !string.IsNullOrEmpty(claims["sub"]))
                {
                    return claims["sub"];
                }

                // Check for custom userid claim
                if (claims.ContainsKey("userid") && !string.IsNullOrEmpty(claims["userid"]))
                {
                    return claims["userid"];
                }
            }

            // Try to get user ID from headers (fallback for testing)
            if (request.Headers?.ContainsKey("x-user-id") == true)
            {
                return request.Headers["x-user-id"];
            }

            // Try to get from query parameters (fallback for testing)
            if (request.QueryStringParameters?.ContainsKey("userId") == true)
            {
                return request.QueryStringParameters["userId"];
            }

            // Return null if no user ID found - this should trigger authentication error
            return null;
        }

        /// <summary>
        /// Create standardized error response
        /// </summary>
        private APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(HttpStatusCode statusCode, string message)
        {
            var errorResponse = new
            {
                error = message,
                statusCode = (int)statusCode,
                timestamp = DateTime.UtcNow.ToString("O")
            };

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)statusCode,
                Headers = GetCorsHeaders(),
                Body = JsonConvert.SerializeObject(errorResponse)
            };
        }

        /// <summary>
        /// Get CORS headers
        /// </summary>
        private Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                ["Content-Type"] = "application/json",
                ["Access-Control-Allow-Origin"] = "*",
                ["Access-Control-Allow-Methods"] = "POST, GET, OPTIONS",
                ["Access-Control-Allow-Headers"] = "Content-Type, Authorization, x-user-id"
            };
        }
    }
}
