using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;
using System.Text.Json;
using System.Collections.Generic;
using System;
using System.Linq;

namespace AtomManagementFunction.Handlers
{
    /// <summary>
    /// Handler to permanently delete multiple atoms in a single batch operation.
    /// This is used when permanently deleting a note along with selected atoms.
    /// </summary>
    public class BatchPermanentlyDeleteAtomsHandler
    {
        private readonly AtomService _atomService;

        public BatchPermanentlyDeleteAtomsHandler(AtomService atomService)
        {
            _atomService = atomService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine("[DEBUG] BatchPermanentlyDeleteAtomsHandler - Processing request");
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

                var batchRequest = JsonSerializer.Deserialize<BatchPermanentlyDeleteAtomsRequest>(request.Body, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                });

                if (batchRequest == null || batchRequest.AtomIds == null || !batchRequest.AtomIds.Any())
                {
                    Console.WriteLine("[DEBUG] BatchPermanentlyDeleteAtomsHandler - Invalid request: missing AtomIds");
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
                    Console.WriteLine("[DEBUG] BatchPermanentlyDeleteAtomsHandler - Invalid request: missing UserId");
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

                Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsHandler - Deleting {batchRequest.AtomIds.Count} atoms for user {batchRequest.UserId}");
                foreach (var atomId in batchRequest.AtomIds)
                {
                    Console.WriteLine($"[DEBUG] → AtomId: {atomId}");
                }

                // Perform batch permanent deletion
                var result = await _atomService.BatchPermanentlyDeleteAtomsAsync(batchRequest.AtomIds, batchRequest.UserId);

                if (result.Success)
                {
                    Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsHandler - Successfully deleted {result.DeletedCount} atoms");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new { 
                            success = true,
                            message = $"Successfully permanently deleted {result.DeletedCount} atom(s)",
                            data = new {
                                deletedCount = result.DeletedCount,
                                errors = result.Errors
                            }
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
                else
                {
                    Console.WriteLine($"[DEBUG] BatchPermanentlyDeleteAtomsHandler - Partial success: {result.DeletedCount} deleted, {result.Errors.Count} errors");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 207, // Multi-Status for partial success
                        Body = JsonHelper.Serialize(new { 
                            success = false,
                            message = $"Partially completed: {result.DeletedCount} atom(s) deleted, {result.Errors.Count} error(s)",
                            data = new {
                                deletedCount = result.DeletedCount,
                                errors = result.Errors
                            }
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ERROR] BatchPermanentlyDeleteAtomsHandler - Exception: {ex.Message}");
                Console.WriteLine($"[ERROR] BatchPermanentlyDeleteAtomsHandler - Stack trace: {ex.StackTrace}");
                
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { 
                        success = false,
                        message = "Internal server error while permanently deleting atoms",
                        error = ex.Message 
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    /// <summary>
    /// Request model for batch permanent deletion of atoms
    /// </summary>
    public class BatchPermanentlyDeleteAtomsRequest
    {
        public List<string> AtomIds { get; set; } = new List<string>();
        public string UserId { get; set; } = string.Empty;
    }
}
