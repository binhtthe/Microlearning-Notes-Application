using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Common.Requests;
using Common.Responses;
using Newtonsoft.Json;
using ReviewSystemFunction.Services;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Net;
using System.Threading.Tasks;

namespace ReviewSystemFunction.Handlers.Reports
{
    /// <summary>
    /// Handler for submitting reports about AI question generation and evaluation issues
    /// Endpoint: POST /reports
    /// </summary>
    public class SubmitReportHandler
    {
        private readonly IReportService _reportService;

        public SubmitReportHandler(IReportService reportService)
        {
            _reportService = reportService;
        }

        /// <summary>
        /// Handle report submission request
        /// </summary>
        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("[SubmitReport] Processing report submission request");

                // Extract user ID from request
                var userId = ExtractUserIdFromRequest(request);
                if (string.IsNullOrEmpty(userId))
                {
                    context.Logger.LogWarning("[SubmitReport] User authentication required");
                    return CreateErrorResponse(HttpStatusCode.Unauthorized, "User authentication required");
                }

                // Validate request body
                if (string.IsNullOrEmpty(request.Body))
                {
                    context.Logger.LogWarning("[SubmitReport] Request body is required");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Request body is required");
                }

                // Deserialize request
                SubmitReportRequest submitRequest;
                try
                {
                    submitRequest = JsonConvert.DeserializeObject<SubmitReportRequest>(request.Body);
                    if (submitRequest == null)
                    {
                        context.Logger.LogWarning("[SubmitReport] Invalid request format");
                        return CreateErrorResponse(HttpStatusCode.BadRequest, "Invalid request format");
                    }
                }
                catch (JsonException ex)
                {
                    context.Logger.LogError($"[SubmitReport] JSON deserialization error: {ex.Message}");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, "Invalid JSON format");
                }

                // Validate the request
                var validationResults = ValidateRequest(submitRequest);
                if (validationResults.Any())
                {
                    var errors = string.Join("; ", validationResults.Select(v => v.ErrorMessage));
                    context.Logger.LogWarning($"[SubmitReport] Validation errors: {errors}");
                    return CreateErrorResponse(HttpStatusCode.BadRequest, $"Validation errors: {errors}");
                }

                // Submit the report
                var response = await _reportService.SubmitReportAsync(submitRequest, userId, context);

                context.Logger.LogInformation($"[SubmitReport] Successfully submitted report: {response.ReportId}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = (int)HttpStatusCode.Created,
                    Headers = GetCorsHeaders(),
                    Body = JsonConvert.SerializeObject(response)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[SubmitReport] Error handling report submission: {ex.Message}");
                return CreateErrorResponse(HttpStatusCode.InternalServerError, "Failed to submit report");
            }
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
        /// Validate request using data annotations
        /// </summary>
        private ValidationResult[] ValidateRequest(SubmitReportRequest request)
        {
            var validationResults = new List<ValidationResult>();
            var validationContext = new ValidationContext(request);
            Validator.TryValidateObject(request, validationContext, validationResults, true);
            return validationResults.ToArray();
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
