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
        /// Extract user ID from request headers or query parameters
        /// </summary>
        private string ExtractUserIdFromRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            // Try to get user ID from headers
            if (request.Headers?.ContainsKey("x-user-id") == true)
            {
                return request.Headers["x-user-id"];
            }

            // Try to get from query parameters
            if (request.QueryStringParameters?.ContainsKey("userId") == true)
            {
                return request.QueryStringParameters["userId"];
            }

            // Default user ID for testing/development
            return "anonymous-user";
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
