using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;
using System.Threading.Tasks;
using System;
using System.Collections.Generic;
using System.Text.Json;
using Common.Requests;

namespace NoteManagementFunction.Handlers
{
    public class SoftDeleteNoteHandler
    {
        private readonly NoteService _noteService;

        public SoftDeleteNoteHandler(NoteService noteService)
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

                var softDeleteRequest = JsonSerializer.Deserialize<SoftDeleteNoteRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (string.IsNullOrEmpty(softDeleteRequest?.NoteId) || string.IsNullOrEmpty(softDeleteRequest?.UserId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "NoteId and UserId are required"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var result = await _noteService.SoftDeleteNoteAsync(
                    softDeleteRequest.NoteId,
                    softDeleteRequest.UserId,
                    softDeleteRequest.DeleteAtoms,
                    softDeleteRequest.AtomIds // truyền thêm danh sách atomIds nếu có
                );

                if (result)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = true,
                            Message = "Note moved to trash successfully"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Note not found or could not be moved to trash"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] Failed to soft delete note: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Failed to move note to trash",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 