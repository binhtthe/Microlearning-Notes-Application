using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Newtonsoft.Json;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class CreateNoteHandler
    {
        private readonly NoteService _noteService;

        public CreateNoteHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            var createRequest = JsonConvert.DeserializeObject<CreateNoteRequest>(request.Body);
            
            if (string.IsNullOrWhiteSpace(createRequest.Title) || string.IsNullOrWhiteSpace(createRequest.Content))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonConvert.SerializeObject(new { message = "Title and Content are required" }),
                    Headers = GetCorsHeaders()
                };
            }

            // Use userId from request body if available, otherwise use from JWT/header
            var effectiveUserId = !string.IsNullOrEmpty(createRequest.UserId) ? createRequest.UserId : userId;

            var note = await _noteService.CreateNoteAsync(createRequest, effectiveUserId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 201,
                Body = JsonConvert.SerializeObject(new ApiResponse<NoteResponse>
                {
                    Success = true,
                    Data = note,
                    Message = "Note created successfully"
                }),
                Headers = GetCorsHeaders()
            };
        }

        private static Dictionary<string, string> GetCorsHeaders()
        {
            return new Dictionary<string, string>
            {
                { "Content-Type", "application/json" },
                { "Access-Control-Allow-Origin", "*" }, // In production, replace * with your frontend domain
                { "Access-Control-Allow-Headers", "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token" },
                { "Access-Control-Allow-Methods", "GET,HEAD,OPTIONS,POST,PUT,DELETE" },
                { "Access-Control-Max-Age", "86400" }
            };
        }
    }
}