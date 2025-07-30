using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using System.Text.Json;
using System.Collections.Generic;
using System;
using System.Linq;

namespace AtomManagementFunction.Handlers
{
    /// <summary>
    /// Handler to restore multiple atoms from trash in a single batch operation.
    /// This is used when restoring a note along with selected atoms.
    /// </summary>
    public class BatchRestoreAtomsFromTrashHandler
    {
        private readonly AtomService _atomService;

        public BatchRestoreAtomsFromTrashHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine("[DEBUG] BatchRestoreAtomsFromTrashHandler - Processing request");
                Console.WriteLine($"[DEBUG] Raw request.Body: {request.Body}");

                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { 
                            success = false,
                            message = "Request body is required" 
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var batchRequest = JsonSerializer.Deserialize<BatchRestoreAtomsFromTrashRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (batchRequest == null || batchRequest.AtomIds == null || !batchRequest.AtomIds.Any())
                {
                    Console.WriteLine("[DEBUG] BatchRestoreAtomsFromTrashHandler - Invalid request: missing AtomIds");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { 
                            success = false,
                            message = "AtomIds array is required and cannot be empty" 
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                if (string.IsNullOrEmpty(batchRequest.UserId))
                {
                    Console.WriteLine("[DEBUG] BatchRestoreAtomsFromTrashHandler - Invalid request: missing UserId");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { 
                            success = false,
                            message = "UserId is required" 
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashHandler - Restoring {batchRequest.AtomIds.Count} atoms for user {batchRequest.UserId}");
                foreach (var atomId in batchRequest.AtomIds)
                {
                    Console.WriteLine($"[DEBUG] → AtomId: {atomId}");
                }

                // Perform batch restoration
                var result = await _atomService.BatchRestoreAtomsFromTrashAsync(batchRequest.AtomIds, batchRequest.UserId);

                if (result.Success)
                {
                    Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashHandler - Successfully restored {result.RestoredCount} atoms");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new { 
                            success = true,
                            message = $"Successfully restored {result.RestoredCount} atom(s) from trash",
                            data = new {
                                restoredCount = result.RestoredCount,
                                errors = result.Errors
                            }
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else
                {
                    Console.WriteLine($"[DEBUG] BatchRestoreAtomsFromTrashHandler - Partial success: {result.RestoredCount} restored, {result.Errors.Count} errors");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 207, // Multi-Status for partial success
                        Body = JsonHelper.Serialize(new { 
                            success = false,
                            message = $"Partially completed: {result.RestoredCount} atom(s) restored, {result.Errors.Count} error(s)",
                            data = new {
                                restoredCount = result.RestoredCount,
                                errors = result.Errors
                            }
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] BatchRestoreAtomsFromTrashHandler - Exception: {ex.Message}");
                Console.WriteLine($"[ERROR] BatchRestoreAtomsFromTrashHandler - Stack trace: {ex.StackTrace}");
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { 
                        success = false,
                        message = "Internal server error while restoring atoms from trash",
                        error = ex.Message 
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    /// <summary>
    /// Request model for batch restoration of atoms from trash
    /// </summary>
    public class BatchRestoreAtomsFromTrashRequest
    {
        public List<string> AtomIds { get; set; } = new List<string>();
        public string UserId { get; set; } = string.Empty;
    }
}
