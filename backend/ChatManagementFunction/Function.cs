using Amazon.Lambda.Core;
using Amazon.Lambda.APIGatewayEvents;
using ChatManagementFunction.Handlers;
using System.Threading.Tasks;
using System.Collections.Generic;

[assembly: LambdaSerializer(typeof(Amazon.Lambda.Serialization.SystemTextJson.DefaultLambdaJsonSerializer))]

namespace ChatManagementFunction
{
    public class Function
    {
        public async Task<APIGatewayHttpApiV2ProxyResponse> FunctionHandler(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            var path = (request.RawPath ?? "").ToLower();
            var method = (request.RequestContext?.Http?.Method ?? "").ToUpper();

            context.Logger.LogInformation($"Incoming Request: Path={path}, Method={method}");

            var corsHeaders = new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" },
                { "Access-Control-Allow-Headers", "*" },
                { "Access-Control-Allow-Methods", "*" }
            };

            APIGatewayHttpApiV2ProxyResponse response;

            if (path == "/chat/save" && method == "POST")
                response = await new SaveMessageHandler().Handle(request, context);
            else if (path.StartsWith("/chat/history/") && method == "GET")
                response = await new GetChatHistoryHandler().Handle(request, context);
            else if (path.StartsWith("/chat/sessions/") && method == "GET")
                response = await new GetChatSessionsHandler().Handle(request, context);
            else if (path.StartsWith("/chat/delete/") && method == "DELETE")
                response = await new DeleteChatHandler().Handle(request, context);
            else
                response = new APIGatewayHttpApiV2ProxyResponse { StatusCode = 404, Body = "{\"message\": \"Not found\"}" };

            response.Headers = corsHeaders;
            return response;
        }
    }
}
