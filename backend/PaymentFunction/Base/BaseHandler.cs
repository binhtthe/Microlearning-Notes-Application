using Amazon.Lambda.APIGatewayEvents;
using System.Collections.Generic;
using System.Net;
using System.Text.Json;

namespace PaymentFunction.Base
{
    public abstract class BaseHandler
    {
        protected APIGatewayHttpApiV2ProxyResponse CreateSuccessResponse<T>(T data)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)HttpStatusCode.OK,
                Body = JsonSerializer.Serialize(data, new JsonSerializerOptions
                {
                    PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                }),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                    { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                }
            };
        }

        protected APIGatewayHttpApiV2ProxyResponse CreateErrorResponse(HttpStatusCode statusCode, string message)
        {
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = (int)statusCode,
                Body = JsonSerializer.Serialize(new { error = message }),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Access-Control-Allow-Origin", "*" },
                    { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                    { "Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS" }
                }
            };
        }

        protected string GetClientIpAddress(APIGatewayHttpApiV2ProxyRequest request)
        {
            return request.Headers?.ContainsKey("x-forwarded-for") == true
                ? request.Headers["x-forwarded-for"].Split(',')[0].Trim()
                : request.RequestContext?.Http?.SourceIp ?? "127.0.0.1";
        }
    }
}