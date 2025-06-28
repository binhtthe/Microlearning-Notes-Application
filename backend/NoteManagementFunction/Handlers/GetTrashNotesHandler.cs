using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;
using System.Text.Json;

namespace NoteManagementFunction.Handlers
{
    public class GetTrashNotesRequest
    {
        public string UserId { get; set; }
    }

    public class GetTrashNotesHandler
    {
        private readonly NoteService _noteService;

        public GetTrashNotesHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Request body is required"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var getTrashRequest = JsonSerializer.Deserialize<GetTrashNotesRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (string.IsNullOrEmpty(getTrashRequest?.UserId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "UserId is required"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var trashNotes = await _noteService.GetTrashNotesAsync(getTrashRequest.UserId);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<TrashListResponse>
                    {
                        Success = true,
                        Data = trashNotes,
                        Message = "Trash notes retrieved successfully"
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to get trash notes: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Failed to retrieve trash notes",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 