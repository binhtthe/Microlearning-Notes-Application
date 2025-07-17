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
    public class RestoreNoteFromTrashHandler
    {
        private readonly NoteService _noteService;

        public RestoreNoteFromTrashHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"[RestoreNoteFromTrashHandler] Raw request body: {request.Body}");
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

                var restoreRequest = JsonSerializer.Deserialize<RestoreNoteFromTrashRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });
                Console.WriteLine($"[RestoreNoteFromTrashHandler] Deserialized payload: NoteId={restoreRequest?.NoteId}, UserId={restoreRequest?.UserId}, AtomIds={string.Join(",", restoreRequest?.AtomIds ?? new List<string>())}");

                if (string.IsNullOrEmpty(restoreRequest?.NoteId) || string.IsNullOrEmpty(restoreRequest?.UserId))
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

                Console.WriteLine($"[RestoreNoteFromTrashHandler] Calling RestoreNoteAsync with NoteId={restoreRequest.NoteId}, UserId={restoreRequest.UserId}, AtomIds={string.Join(",", restoreRequest.AtomIds ?? new List<string>())}");
                var result = await _noteService.RestoreNoteAsync(restoreRequest.NoteId, restoreRequest.UserId, restoreRequest.RestoreAtoms, restoreRequest.AtomIds);
                Console.WriteLine($"[RestoreNoteFromTrashHandler] RestoreNoteAsync result: {result}");

                if (result)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = true,
                            Message = "Note restored from trash successfully"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else
                {
                    Console.WriteLine($"[RestoreNoteFromTrashHandler] Restore failed: Note not found in trash or could not be restored");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Message = "Note not found in trash or could not be restored"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[RestoreNoteFromTrashHandler] Exception: {ex.Message}\n{ex.StackTrace}");
                Console.WriteLine($"[ERROR] Failed to restore note from trash: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Message = "Failed to restore note from trash",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }
} 